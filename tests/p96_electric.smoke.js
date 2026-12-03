// SPDX-License-Identifier: GPL-3.0-only
// Copyright (c) 2026 Danijel Markov (Paget96). Paget96 Garage. See NOTICE.
'use strict';
process.env.GARAGE_MENU = 'off';
/**
 * Electric run whole, on a pretend plug-in hybrid: main.js started with the kit's own modules and a fake head unit
 * whose battery unit (SME, 0x07) answers the charge, the pack's voltage and current, the cells and the health. The
 * clock runs 20 times faster so the minutes pass in seconds. Checks:
 *
 *   - the car is found to be a plug-in hybrid from the battery unit's answers
 *   - only reads (service 22) ever go out, and only to the battery unit (nothing to the engine unit: a petrol car
 *     with the app installed is asked nothing but the charge, which its missing battery unit never answers)
 *   - a charge while parked is logged when the car drives off, with its power curve
 *   - the car locked and left: nothing is asked
 *   - every page draws, live and in demo
 *
 *   node tests/p96_electric.smoke.js       (about 15 s)
 */
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const RT = path.join(ROOT, 'kit', 'runtime');
const { Recorder } = require(path.join(RT, 'record'));

const realNow = Date.now.bind(Date), T0 = realNow();
Date.now = () => T0 + (realNow() - T0) * 20;

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'p96el-'));
const APP = path.join(ROOT, 'apps', 'p96_electric');
fs.readdirSync(APP).filter((f) => /\.js(on)?$/.test(f)).forEach((f) => fs.writeFileSync(path.join(dir, f), fs.readFileSync(path.join(APP, f))));
const LIB = { 'ui.js': 'garage_ui.js', 'engine.js': 'garage_engine.js', 'render.js': 'garage_render.js', 'qr.js': 'garage_qr.js', 'report.js': 'garage_report.js',
    'cartime.js': 'garage_time.js', 'paints.js': 'garage_paints.js', 'car3d.js': 'garage_car3d.js', 'warmup.js': 'garage_warmup.js' };
Object.keys(LIB).forEach((f) => fs.writeFileSync(path.join(dir, LIB[f]), fs.readFileSync(path.join(ROOT, 'lib', f))));
fs.mkdirSync(path.join(dir, 'kit'));
fs.readdirSync(RT).forEach((f) => { if (f !== 'mgu.js') fs.symlinkSync(path.join(RT, f), path.join(dir, 'kit', f)); });
fs.writeFileSync(path.join(dir, 'kit', 'mgu.js'), 'module.exports = { run: (a) => { global.__p96app = a; } };');
fs.mkdirSync(path.join(dir, 'data'));

/* ---------- the pretend car ---------- */
const sent = [], watchers = {}, tasu = [];
let soc = 40, amps = -40;
const hx = (n) => (n < 16 ? '0' : '') + n.toString(16).toUpperCase();
const u16 = (v) => { const r = Math.round(v) & 0xFFFF; return [r >> 8, r & 0xFF]; };
const s32 = (v) => { const r = Math.round(v) >>> 0; return [r >>> 24, (r >> 16) & 255, (r >> 8) & 255, r & 255]; };
const SME = {
    0xDDBC: () => u16(soc / 0.1), 0xDDB4: () => u16(355 / 0.01), 0xDD69: () => s32(amps / 0.01), 0xDD7B: () => [92],
    0xDFA5: () => { const o = []; for (let i = 0; i < 96; i++) o.push.apply(o, u16((3.72 + (i === 7 ? -0.012 : 0)) / 0.001)); return o; },
    0xDDC0: () => u16(17 / 0.01).concat(u16(20 / 0.01), u16(18 / 0.01)),
};
function reply(target, sid, data) {
    if (target !== 0x07) return null;        // nothing else answers: no engine unit was ever asked for anything
    if (sid !== 0x22) return [0x7F, sid, 0x11];
    const did = (data[0] << 8) | data[1], f = SME[did];
    return f ? [0x62, data[0], data[1]].concat(f()) : [0x7F, 0x22, 0x31];
}
const signals = {
    // every watch keeps its own handlers, as on the head unit (the app and lib/ui.js both watch VehicleCondition)
    watch(iface, inst, handlers) {
        const w = watchers[iface] = watchers[iface] || {};
        Object.keys(handlers).forEach((f) => { (w[f] = w[f] || []).push(handlers[f]); });
        return Promise.resolve({ iface: iface, available: true });
    },
    proxy() { return Promise.resolve({ fake: true }); },
    on(p, name, fn) { tasu.push(fn); return Promise.resolve(); },
    onAvailable(p, fn) { setTimeout(() => fn(true), 10); return Promise.resolve(); },
    call(p, method, req) {
        const data = Array.prototype.slice.call(req.udsData);
        sent.push(hx(req.targetAddress) + ' ' + hx(req.serviceID) + ' ' + data.map(hx).join(' '));
        const r = reply(req.targetAddress, req.serviceID, data);
        if (r) setTimeout(() => tasu.forEach((h) => h({ udsResponse: Buffer.from([0, 0, 0, 0, 0, 0, req.targetAddress, 0, 0].concat(r)) })), 5);
        return Promise.resolve('NO_ERROR');
    },
};
const store = {}, changes = [];
const settings = { get: (k) => store[k], set: (k, v) => { store[k] = v; changes.forEach((f) => f(k)); }, onChange: (f) => changes.push(f) };
let lastCv = null, visible = null, renderFn = null;
const ctx = {
    log: { info() {}, warn() {}, error() {} }, settings: settings, signals: signals, dataDir: path.join(dir, 'data'),
    spec: JSON.parse(fs.readFileSync(path.join(APP, 'app.json'), 'utf8')),
    ui: { image: (n, cv) => { lastCv = cv; return Promise.resolve(); }, onClick() {}, onVisible: (f) => { visible = f; }, isVisible: () => false },
    canvas: (w, h) => new Recorder(w, h),
    loop: (name, fps, fn) => { renderFn = fn; return { kick() {} }; },
    onTab() {}, hideButton() {},
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const send = (iface, field, v) => { const w = watchers[iface]; if (w && w[field]) w[field].forEach((f) => f(v)); };
const car = (speed, rpm) => {
    send('de.bmw.infotainment.vehicle.CDS', 'statusEngineSpeed2', { actualValueRPMEngineCrankshaft: rpm * 4 });
    send('de.bmw.infotainment.vehicle.Vehicle2', 'statusCarSpeed2', { speedVehicleCentreOfGravity: speed / 0.015625 });
    send('de.bmw.infrastructure.EnvironmentalInformation', 'ExteriorTemperature', { temperatureExterior: (8 + 40) * 2 });
};
async function frame() { lastCv = null; await sleep(20); await renderFn(); return lastCv; }
async function tap(key) {
    const cv = await frame(), t = cv && cv.targets.filter((q) => q.key === key)[0];
    assert.ok(t, 'no target ' + key + ' (' + (cv ? cv.targets.map((q) => q.key).join(',') : 'no frame') + ')');
    t.run();
}

(async function () {
    require(path.join(dir, 'main.js'));
    await global.__p96app.start(ctx);
    visible('MAIN', true);
    for (let i = 0; i < 20; i++) { car(50, 0); await sleep(100); }
    assert.ok(sent.some((s) => /^07 22 DD BC/.test(s)), 'the charge was not asked');
    let data = JSON.parse(fs.readFileSync(path.join(dir, 'data', 'electric.json'), 'utf8') || '{}');
    // parked and charging: the charge rises 2 % a reading, the pack takes 3.7 kW
    amps = 10.4;
    for (let i = 0; i < 40; i++) { car(0, 0); if (i % 4 === 0) soc += 2; await sleep(100); }
    for (let i = 0; i < 20; i++) { car(30, 0); await sleep(100); }
    process.emit('exit');
    data = JSON.parse(fs.readFileSync(path.join(dir, 'data', 'electric.json'), 'utf8'));
    assert.strictEqual(data.facts.hybrid, true, 'not found as a hybrid');
    const log = data.charges.log;
    assert.ok(log.length >= 1, 'no charge logged: ' + JSON.stringify(data.charges).slice(0, 300));
    assert.ok(log[log.length - 1].to - log[log.length - 1].from >= 3);
    assert.ok(log[log.length - 1].curve && log[log.length - 1].peakKw > 3, 'no power curve: ' + JSON.stringify(log[log.length - 1]).slice(0, 200));
    // every page draws, live
    for (let p = 0; p < 6; p++) { await tap('p96tab' + p); await frame(); }
    // only reads, only to the battery unit
    // (and the car's paint code, once, by lib/ui.js for every app: the vehicle order, read only)
    sent.forEach((s) => assert.ok(/^07 22 /.test(s) || /^(40|10|60) 22 3F 1[CD]$/.test(s), 'unexpected request ' + s));
    // the car locked and left: nothing more is asked
    send('de.bmw.infrastructure.VehicleCondition', 'VehicleCondition', { statusConditionVehicle: 2 });
    await sleep(300);
    // (nothing at all: the paint code read of lib/ui.js stops there too, F82)
    const n = sent.length;
    await sleep(1500);
    assert.strictEqual(sent.length, n, 'asked the car while it was locked and left: ' + sent.slice(n).join(' | '));
    // demo: every page draws
    settings.set('demo', 'on');
    for (let p = 0; p < 6; p++) { await tap('p96tab' + p); await frame(); }
    console.log('ok   smoke: ' + sent.length + ' requests, ' + log.length + ' charge(s) logged');
    process.exit(0);
})().catch((e) => { console.log('FAIL smoke\n     ' + (e && e.stack || e)); process.exit(1); });
