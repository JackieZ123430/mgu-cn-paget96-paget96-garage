// SPDX-License-Identifier: GPL-3.0-only
// Copyright (c) 2026 Danijel Markov (Paget96). Paget96 Garage. See NOTICE.
'use strict';
/** iDrive 8 (2880 x 960, the app in 0,76 2880 x 764): the side menu layout fills the area, the text keeps its letters. */
const assert = require('assert');
const path = require('path');
const RT = path.join(__dirname, '..', 'kit', 'runtime');
const { HMI7, HMI8, barePlace, PAGE } = require(path.join(RT, 'display'));
const fonts = require(path.join(RT, 'fonts'));
let failed = 0;
function test(name, fn) { try { fn(); console.log('ok   ' + name); } catch (e) { failed++; console.log('FAIL ' + name + '\n     ' + (e && e.stack || e)); } }

// the rail at zoom 1, 1.2 and 1.5 (lib/ui.js look.bare: (rail + back column) x zoom), and slid in
const RAILS = [207, 261, 348, 435];

test('iDrive 8: the page and the rail fill the width, all 520 px of the page fit, the room below never under 0', () => {
    for (const rail of RAILS) {
        const p = barePlace(HMI8.area.w, HMI8.area.h, HMI8, { column: true, rail, top: 100 });
        assert.ok(p.scale > 1, rail + ': scale ' + p.scale);
        assert.ok(p.ox + PAGE.w * p.scale <= HMI8.area.w + 1, rail + ': wider than the area');
        assert.ok(HMI8.area.w - (p.ox + PAGE.w * p.scale) < 4, rail + ': not the whole width');
        assert.ok(p.extra >= 0, rail + ': extra ' + p.extra);
        assert.ok(p.oy + 100 * p.scale >= 0, rail + ': the top of the page above the area');
        assert.ok(p.oy + (PAGE.h + p.extra) * p.scale <= HMI8.area.h, rail + ': the page below the area');
    }
});
test('iDrive 7: as before (under the 76 px strip, from the screen edge, the room below for the rail of zoom 1.5)', () => {
    const rail = 435, p = barePlace(HMI7.screen.w, HMI7.screen.h, HMI7, { column: true, rail, top: 100 });
    const s = Math.floor(1920 / (1600 + rail) * 1000) / 1000, oy = Math.round(76 + 6 - 100 * s);
    assert.deepStrictEqual(p, { scale: s, ox: Math.round(rail * s), oy, extra: Math.max(0, Math.floor((720 - 6 - oy) / s - 520)) });
});
test('a word at a size only numbers are baked at takes a size that has its letters', () => {
    for (const k of [1, 1.5, 2.2]) {
        const f = fonts.get('light', 42 * k, 'Open');
        for (const ch of 'Open') assert.ok(f.glyphs[ch.codePointAt(0)], k + ': no ' + ch + ' at ' + f.size);
    }
});
test('numbers keep the big size', () => {
    const big = fonts.get('light', 42 * 2.2, '3227'), word = fonts.get('light', 42 * 2.2, 'Open');
    assert.ok(big.size >= 42 * 2.2 && big.size > word.size);
});

if (failed) { console.log(failed + ' failed'); process.exit(1); }
console.log('all passed');
