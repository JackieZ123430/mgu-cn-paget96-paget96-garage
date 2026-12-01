// SPDX-License-Identifier: GPL-3.0-only
// Copyright (c) 2026 Danijel Markov (Paget96). Paget96 Garage. See NOTICE.
'use strict';
/** The car's own limits (lib/engine.js limits, Company D27): Auto from the engine, a setting wins. */
const assert = require('assert');
const path = require('path');
const E = require(path.join(__dirname, '..', 'lib', 'engine'));
let failed = 0;
function test(name, fn) { try { fn(); console.log('ok   ' + name); } catch (e) { failed++; console.log('FAIL ' + name + '\n     ' + e.message); } }

test('Auto: each engine its own rail scale, redline and boost scale', () => {
    assert.deepStrictEqual(E.limits(E.demoCar('b48')), { rail: 350, redline: 6500, boostMax: 2 });
    assert.strictEqual(E.limits(E.demoCar('b57')).rail, 2700);
    assert.strictEqual(E.limits(E.demoCar('b57')).redline, 4800);
    assert.strictEqual(E.limits(E.demoCar('s58')).boostMax, 2.5);
});
test('a number set in Settings wins; auto, empty or odd values keep the engine figure', () => {
    const set = { railMax: 500, redline: '7500', boostMax: 'auto' };
    assert.deepStrictEqual(E.limits(E.demoCar('b48'), (k) => set[k]), { rail: 500, redline: 7500, boostMax: 2 });
    assert.strictEqual(E.limits(E.demoCar('b48'), () => 'x').rail, 350);
    assert.strictEqual(E.limits(E.demoCar('b48'), () => -1).redline, 6500);
});
test('an unknown car: petrol figures, a diesel its own', () => {
    assert.strictEqual(E.limits({}).rail, 350);
    assert.strictEqual(E.limits({ diesel: true }).rail, 2700);
});
test('the Settings rows default to Auto', () => {
    Object.keys(E.LIMIT_ROWS).forEach((k) => {
        const r = E.LIMIT_ROWS[k];
        if (r.type === 'number') { assert.strictEqual(r.default, 0, k); assert.strictEqual(r.zero, 'Auto', k); return; }    // a stepper: 0 is Auto
        assert.strictEqual(r.default, 'auto', k); assert.strictEqual(r.options[0][0], 'auto', k);
    });
    // the boost stepper at 0 and an old saved 'auto' both follow the engine
    assert.strictEqual(E.limits({ boost: 1.3 }, () => 0).boostMax, E.limits({ boost: 1.3 }, () => 'auto').boostMax);
    assert.strictEqual(E.limits({ boost: 1.3 }, (k) => (k === 'boostMax' ? 2.25 : null)).boostMax, 2.25);
});
test('F65: an Auto boost scale grows to hold the car\'s own target and the boost it showed; a setting still wins', () => {
    const real = E.profile({ fuel: 'petrol', cylinders: 6 });          // a real car: no boost figure of its own
    assert.strictEqual(E.limits(real).boostMax, 2);
    assert.strictEqual(E.limits(real, null, { boostTarget: 2.3 }).boostMax, 3);
    assert.strictEqual(E.limits(real, null, { boost: 2.6 }).boostMax, 3);
    assert.strictEqual(E.limits(real, (k) => (k === 'boostMax' ? 2.25 : null), { boostTarget: 2.3 }).boostMax, 2.25);
});
test('F66: before the fuel is known a pressure above the petrol range is a diesel\'s rail', () => {
    const unknown = E.profile({});
    assert.deepStrictEqual(E.railRange(unknown, 1500), E.RAIL.diesel);
    assert.deepStrictEqual(E.railRange(unknown, 200), E.RAIL.petrol);
    assert.strictEqual(E.limits(unknown, null, { rail: 1500 }).rail, E.RAIL.diesel[1]);
    assert.deepStrictEqual(E.railRange(E.demoCar('b48'), 1500), E.RAIL.petrol);    // a known petrol keeps its range
});
test('F67, F69: one gearbox limit and one 12 V rule for every app', () => {
    assert.strictEqual(E.TEMPS.gearbox.limit, 125);
    assert.strictEqual(E.batteryLevel(12.5), 'ok');
    assert.strictEqual(E.batteryLevel(12.2), 'warm');
    assert.strictEqual(E.batteryLevel(11.8), 'bad');
    assert.strictEqual(E.batteryLevel(12.5, 12.6), 'warm');
    assert.strictEqual(E.batteryLevel(null), null);
});
test('F68: a DPF\'s regeneration ends at its own 450 °C, an OPF\'s at 480 °C', () => {
    const M = require(path.join(__dirname, '..', 'apps', 'p96_exhaust', 'model'));
    const run = (fig) => {
        const reg = new M.Regen([], fig), t0 = Date.UTC(2026, 10, 20, 8);
        for (let s = 0; s <= 600; s += 10) reg.feed(t0 + s * 1000, { pfTemp: 600, soot: 30 - s / 60, load: 60 });
        reg.feed(t0 + 610000, { pfTemp: 470, soot: 19.8, load: 50 });
        return reg.cur;
    };
    assert.ok(run(E.filterFigures({ filter: 'dpf' })), 'a DPF at 470 °C still regenerates');
    assert.ok(!run(E.filterFigures({ filter: 'opf' })), 'an OPF at 470 °C has ended');
    const R = require(path.join(__dirname, '..', 'apps', 'p96_exhaust', 'rules'));
    assert.ok(R.KINDS.rpm.max >= 7200, 'an rpm rule reaches the S58 and S63 redline');
});
console.log(failed ? failed + ' failed' : 'all passed');
process.exit(failed ? 1 : 0);
