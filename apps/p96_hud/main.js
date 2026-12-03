// SPDX-License-Identifier: GPL-3.0-only
// Copyright (c) 2026 Danijel Markov (Paget96). Paget96 Garage. See NOTICE.
'use strict';
/**
 * HUD: the app's wiring. The car's driving signals (kit car.js: revs, gear, temperatures) make the HUD frame; the
 * pages (pages.js) show it as the driver will see it and glass.js puts it on the head-up display through
 * cluster-render, which steps it aside for calls, messages and the steering wheel's lists. The next turn and the map
 * are the next parts (T42). Reads only, writes nothing to the car.
 *
 * Node 8: no optional chaining, no object spread, no class fields.
 */
const mgu = require('./kit/mgu');
const fs = require('fs');
const path = require('path');
const Car = require('./kit/car');
const { ReadOnlyDiag } = require('./kit/readonly-diag');
const E = require('./garage_engine');
const UI = require('./garage_ui');
const Report = require('./garage_report');
const P = require('./pages');
const D = require('./demo');
const { Glass } = require('./glass');
const Nav = require('./nav');
const Limiter = require('./limiter');
const Cold = require('./cold');

mgu.run({
    async start(ctx) {
        const { ui, settings, log } = ctx;
        UI.attach(ctx);
        const val = (k) => { const v = settings.get(k); return v !== undefined && v !== null ? v : P.DEFAULTS[k]; };
        const now = () => Date.now(), t0 = now();
        const car = new Car(ctx, ['rpm', 'speed', 'temps', 'gear']);
        const usingDemo = () => UI.demoOn(val('demo'));

        /* ---------- the engine, found once (read only), for the rev scale: never a setting (owner 2026-12-02) ---------- */
        const engineStore = E.fileStore(fs, path.join(ctx.dataDir, 'engine.json'));
        let detector = null, finding = false, shown = false;
        // the real rev limit learned from driving (Redline's limiter.js) wins over the engine's figure
        const lim = new Limiter({ dataDir: ctx.dataDir, log });
        const rev = () => {
            const r = E.revScale(detector ? detector.profile() : E.profile(engineStore.get())), l = lim.value();
            return l ? { redline: l, max: Math.ceil((l + 1000) / 1000) * 1000, shift: l - 300 } : r;
        };
        // as Redline feeds it: plateaus from 1000 under the engine's red line to 1500 over it, only with the oil warm
        car.onSample((d, tMs) => {
            if (usingDemo()) return;
            const pr = E.revScale(detector ? detector.profile() : E.profile(engineStore.get())).redline;
            try { lim.feed(tMs, { rpm: d.rpm, gear: d.gear, speed: d.speed, warm: typeof d.oil === 'number' && d.oil >= 70 }, pr - 1000, pr + 1500); } catch (e) { /* learning only */ }
        });
        /* ---------- the next turn: BMW's guidance service, for BMW navigation, CarPlay and Android Auto (Redline's nav.js) ---------- */
        const nav = new Nav.Nav(ctx, log, { wanted: () => val('navTurn') !== false && val('hudOn') !== 'off', mode: 'route' });
        try { nav.start(); } catch (e) { log.warn('nav: ' + e); }
        async function findEngine() {
            if (finding || !shown || usingDemo() || !car.carPresent() || (detector && detector.known())) return;
            finding = true;
            try {
                if (!detector) { const link = new ReadOnlyDiag(ctx.signals, log); await link.init(); detector = new E.Detector(link, engineStore, log); }
                await detector.run();
            } catch (e) { log.warn('engine: ' + (e && e.message ? e.message : e)); }
            finally { finding = false; }
        }
        setInterval(findEngine, 5000);
        ui.onVisible((name, on) => { if (name === 'MAIN') shown = on; });
        if (ui.isVisible('MAIN')) shown = true;

        /** The frame the HUD shows now: the car's values, or the demo drive. */
        function frame(t) {
            const r = rev();
            const demo = D.frameAt(t - t0, usingDemo() ? E.revScale(E.demoCar(val('demoCar'))) : r);
            // no car and no demo: one still example (the page rests, D36); the demo drives it
            if (!usingDemo() && !car.carPresent()) return Object.assign(D.frameAt(3600, r), { example: true });
            if (usingDemo()) return demo;
            const d = car.data();
            // cold oil: the red zone and the cues start at the warm-up model's safe limit (D34, same as Datalog's Warm-up)
            const p = detector ? detector.profile() : E.profile(engineStore.get());
            const g = Cold.guard(r, { oil: d.oil, coolant: d.coolant }, p && p.engine === false ? 'electric' : p && p.diesel ? 'diesel' : 'petrol');
            const redline = g.redline, shift = g.shift;
            const n = (x) => (typeof x === 'number' && isFinite(x) ? x : null);
            const temp = (label, x) => ({ label: label, value: n(x) == null ? null : String(Math.round(x)), unit: '°C', tone: n(x) != null && x < 60 ? 'cold' : null });
            return {
                gear: d.stage && d.stage !== 'D' ? d.stage : d.gear > 0 ? d.gear : d.gear === -1 ? 'R' : d.gear === 0 ? 'N' : null,
                rpm: n(d.rpm), speed: n(d.speed), shift: shift, redline: redline, max: r.max, cold: g.cold, peak: null, blink: Math.floor((t - t0) / 100) % 2 === 0,
                cue: { from: shift - 1500, at: shift, shift: n(d.rpm) != null && d.rpm >= shift, limiter: n(d.rpm) != null && d.rpm >= redline },
                readouts: [temp('Oil', d.oil), temp('Water', d.coolant), { label: 'Speed', value: n(d.speed) == null ? null : String(Math.round(d.speed)), unit: 'km/h' }],
                lap: { name: 'Lap', time: null, delta: null }, turn: nav.view() || { dir: null, dist: null, road: null },
            };
        }

        /* ---------- the glass: 30 times a second whether the app's screen shows or not ---------- */
        const glass = new Glass(log);
        setInterval(() => {
            const t = now(), live = car.carPresent() && !usingDemo();
            const mode = val('hudOn') === 'test' ? 'test' : val('hudOn') === 'on' && (live || usingDemo()) ? 'on' : 'off';
            // nothing on the HUD: no frame made at all (D36)
            if (mode === 'off') { if (glass.mode !== 'off') glass.show('off'); return; }
            // while a route runs and its turn can be read, the Turn layout (setting: the next turn while a route runs)
            const nv = val('navTurn') !== false && live ? nav.view() : null;
            const f = Object.assign(frame(t), { layout: nv ? 'turn' : val('hudLayout') });
            try { glass.show(mode, { size: val('hudSize'), x: val('hudX'), y: val('hudY') }, f, t); } catch (e) { log.warn('hud: ' + e); }
        }, 33);

        const st = { page: 'main', tab: 0, topic: 0, settings: {}, status: 'WAIT', statusColor: 'dim', demo: false };
        st.report = Report.forApp(ctx);
        const go = (i) => { st.page = 'main'; st.tab = (i + P.TABS.length) % P.TABS.length; };
        const LIM = { hudSize: [60, 140], hudX: [-200, 200], hudY: [-160, 160] };
        const act = {
            tab: (i) => go(i), help: () => { st.page = 'help'; }, settings: () => { st.page = 'settings'; }, back: () => { st.page = 'main'; },
            topic: (i) => { st.topic = i; }, set: (k, v) => settings.set(k, v, 'user'),
            nudge: (k, d) => { const l = LIM[k], v = (Number(val(k)) || 0) + d; settings.set(k, Math.max(l[0], Math.min(l[1], v)), 'user'); },
            recentre: () => { settings.set('hudX', 0, 'user'); settings.set('hudY', 0, 'user'); settings.set('hudSize', 100, 'user'); },
            demoOff: () => settings.set('demo', 'off', 'user'),
        };
        ui.onClick('BTN_PAGE', () => go(st.tab + 1));
        ui.onClick('BTN_PREV', () => go(st.tab - 1));
        ui.onClick('BTN_SETTINGS', () => { st.page = st.page === 'settings' ? 'main' : 'settings'; });
        ctx.onTab((i) => {
            const pick = UI.menuPick(P.TABS, i);
            if (pick === 'help' || pick === 'settings') st.page = pick; else if (pick >= 0) go(pick);
        });

        const keys = Object.keys(P.DEFAULTS);
        let last = 0;
        async function render() {
            const t = now(), fps = UI.frameFps(val('fps'), t);
            if (t - last < 1000 / fps - 4) return;
            last = t;
            keys.forEach((k) => { st.settings[k] = val(k); });
            const d = usingDemo(), on = d || car.carPresent();
            st.demo = d; st.status = on ? 'LIVE' : 'WAIT'; st.statusColor = on ? 'ok' : 'dim'; st.glass = glass.state;
            if (!st.tileFrame) st.tileFrame = D.frameAt(3600);
            // draw only what changed (D36): the page's state; the moving preview keeps drawing while it moves
            const sig = UI.frameSig([st.page, st.tab, st.topic, st.settings, st.status, st.demo, st.glass]);
            if (!UI.frameDue(sig, t)) return;
            const cv = UI.zoom(ctx.canvas(UI.RW, UI.RH));
            if (cv.chrome) cv.chrome.tabs = UI.menu(P.TABS, st.tab, st.page);
            P.draw(cv, frame(t), st, (t - t0) / 1000, act);
            UI.frameDrawn(cv, sig, t);
            await ui.image('MAIN_GFX', cv);
        }
        ctx.loop('MAIN', 60, render);   // the most; render() paces itself (UI.frameFps)
        log.info('HUD started');
    },
});
