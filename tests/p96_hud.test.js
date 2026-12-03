// SPDX-License-Identifier: GPL-3.0-only
// Copyright (c) 2026 Danijel Markov (Paget96). Paget96 Garage. See NOTICE.
'use strict';
// The HUD picture: every layout draws, black stays black at the rim (clear glass), Redline's colour rule holds.
const assert = require('assert');
const { Canvas } = require('../kit/runtime/canvas');
const H = require('../apps/p96_hud/hud-draw');
const f = { gear: 4, rpm: 6800, shift: 6000, redline: 6500, max: 7500, peak: 7000, blink: true, cue: { from: 4500, at: 6000, shift: true },
    readouts: [{ label: 'Oil', value: '104', unit: '°C' }], lap: { time: '1:42.3', delta: 0.31 }, turn: { dir: 'LEFT', dist: '1.2', unit: 'km', road: 'A1' } };
H.LAYOUTS.forEach((layout) => {
    const cv = new Canvas(H.IW, H.IH);
    H.draw(cv, Object.assign({ layout }, f));
    let lit = 0;
    for (let i = 0; i < cv.d.length; i += 4) if (cv.d[i] + cv.d[i + 1] + cv.d[i + 2] > 60) lit++;
    assert.ok(lit > 2000, layout + ': draws something');
    const corner = (x, y) => { const p = (y * H.IW + x) * 4; return cv.d[p] + cv.d[p + 1] + cv.d[p + 2]; };
    assert.strictEqual(corner(0, 0) + corner(H.IW - 1, 0) + corner(0, H.IH - 1) + corner(H.IW - 1, H.IH - 1), 0, layout + ': the rim is clear glass');
});
const s = { shift: 6000, redline: 6500, cue: {} };
assert.strictEqual(H.segCol(1000, s), H.P.low);
assert.strictEqual(H.segCol(5800, s), H.P.mid);
assert.strictEqual(H.segCol(6500, s), H.P.high);
console.log('ok   p96_hud: ' + H.LAYOUTS.length + ' layouts, rim clear, segment colours');
// the app's own pages draw on the recorder (the head unit's path) with every layout and both tabs
const { Recorder } = require('../kit/runtime/record');
const UI = require('../lib/ui');
const P = require('../apps/p96_hud/pages');
const D = require('../apps/p96_hud/demo');
const act = { tab() {}, help() {}, settings() {}, back() {}, topic() {}, set() {}, nudge() {}, recentre() {}, demoOff() {} };
P.LAYOUTS.forEach((l) => [0, 1].forEach((tab) => {
    const rec = UI.shotRec(Recorder);
    P.draw(rec, D.frameAt(2000, {}), { page: 'main', tab, settings: Object.assign({}, P.DEFAULTS, { hudLayout: l[0] }), status: 'LIVE', statusColor: 'ok' }, 1, act);
    assert.ok(rec.targets.length > 3, l[0] + ' tab ' + tab + ': has targets');
}));
console.log('ok   p96_hud pages');
// the glass: the picture's place on the 800 x 480 scene, kept inside it; the test pattern draws the whole scene
const G = require('../apps/p96_hud/glass');
assert.deepStrictEqual(G.rectOf({ size: 100, x: 0, y: 0 }), { x: 120, y: 120, w: 560, h: 240 });
const big = G.rectOf({ size: 140, x: 300, y: 300 });
assert.ok(big.x + big.w <= 800 && big.y + big.h <= 480 && big.x >= 0 && big.y >= 0, 'the picture stays on the scene');
assert.strictEqual(G.testPattern(G.rectOf({})).w, 800);
console.log('ok   p96_hud glass');
// only what changed goes to the HUD: two frames a few hundred rpm apart differ in small boxes
{
    const D2 = require('../apps/p96_hud/demo');
    const a = new Canvas(H.IW, H.IH), b = new Canvas(H.IW, H.IH);
    H.draw(a, Object.assign(D2.frameAt(1000), { layout: 'drive' })); H.draw(b, Object.assign(D2.frameAt(1033), { layout: 'drive' }));
    const rs = G.changedBoxes(a.d, b.d, H.IW, H.IH), px = rs.reduce((n, r) => n + r.w * r.h, 0);
    assert.ok(px < H.IW * H.IH / 2, 'a small change sends a small part (' + px + ' of ' + H.IW * H.IH + ')');
    assert.strictEqual(G.packRects(b.d, H.IW, rs).length, px * 4);
    assert.strictEqual(G.changedBoxes(a.d, a.d, H.IW, H.IH).length, 0);
    console.log('ok   p96_hud changed boxes: ' + px + ' px of ' + H.IW * H.IH);
}
// cold oil: the red zone and the cues start at the one warm-up model's safe limit (D34), warm the scale is untouched
{
    const C = require('../apps/p96_hud/cold');
    const Wm = require('../lib/warmup');
    const rev = { redline: 6500, shift: 6200, max: 7000 };
    const warm = C.guard(rev, { oil: 95, coolant: 88 }, 'petrol');
    assert.deepStrictEqual(warm, { redline: 6500, shift: 6200, max: 7000, cold: null });
    const cold = C.guard(rev, { oil: 20, coolant: 15 }, 'petrol');
    assert.strictEqual(cold.redline, 4500, 'cold petrol: 4500');
    assert.strictEqual(cold.shift, 4500 - C.SHIFT_GAP);
    assert.strictEqual(cold.cold.redline, 6500, 'the engine redline kept for its mark');
    const mid = C.guard(rev, { oil: 60, coolant: 80 }, 'petrol');
    assert.strictEqual(mid.redline, Wm.state({ oil: 60, coolant: 80, redline: 6500, fuel: 'petrol' }).rpm, 'the same number as Datalog');
    assert.ok(mid.redline > 4500 && mid.redline < 6500);
    assert.strictEqual(C.guard({ redline: 4800, shift: 4500, max: 5000 }, { oil: 20 }, 'diesel').redline, 3000, 'cold diesel: 3000');
    assert.strictEqual(C.guard(rev, {}, 'petrol').redline, 4500, 'no temperature yet: the cold limit, never the redline');
    assert.strictEqual(C.guard(rev, {}, 'electric').cold, null, 'an electric car: no oil, no guard');
    // the picture draws with a cold frame in every layout
    H.LAYOUTS.forEach((layout) => {
        const cv = new Canvas(H.IW, H.IH);
        H.draw(cv, Object.assign({ layout }, f, { redline: cold.redline, shift: cold.shift, cold: cold.cold, rpm: 3000 }));
    });
    console.log('ok   p96_hud cold guard');
}
