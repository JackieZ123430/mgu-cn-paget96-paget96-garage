// SPDX-License-Identifier: GPL-3.0-only
// Copyright (c) 2026 Danijel Markov (Paget96). Paget96 Garage. See NOTICE.
'use strict';
/**
 * The HUD picture: light on black (black is clear glass), in the OS X look of the Garage apps.
 *
 *   draw(cv, f)   cv: a canvas of IW x IH (kit canvas.js Canvas); f: the frame (below)
 *
 * The picture fills the part of the HUD scene a driver sees (on a G21 about x 120..680, y 120..360 of the
 * 800 x 480 scene: Redline's test pattern), drawn in a design space of DW x DH and scaled to it. Everything
 * fades out towards the rim (fade()), as OS X's content does; nothing has a hard frame.
 *
 * Layouts (f.layout):
 *   drive  the gear with OS X's glow line, up to four readouts, the rev bar
 *   track  the shift lights as a segment bar, the gear, lap time and delta on glass tiles, the revs
 *   turn   the next turn's card (arrow, distance, street) with the gear and the rev bar under it
 *   minimal  only the gear, the speed and a thin tick scale of the revs (owner's picture h-09)
 *
 * The rev bar follows Redline's drawBar (MIT, cauliflowermossgrape, apps/redline/hud-draw.js): 500 rpm slanted
 * segments, the red zone always tinted, a mark at the shift point and one at the redline, the segments in the
 * low colour below the shift point, mid past it, high in the red zone, a thin line where the revs peaked; here
 * with the 1000 rpm numbers over it so the driver reads where the revs are.
 *
 * f = { layout, gear, rpm, shift, redline, max, peak, readouts: [{ label, value, unit, tone }],
 *       lap: { name, time, delta }, cue: { from, at, shift, limiter }, blink, turn: { dir, dist, unit, road, eta },
 *       mode, cold: null | { rpm, by, redline } (cold.js: redline is then the safe limit, cold.redline the engine's) }
 */
const { ScaledCanvas } = (function () { try { return require('./kit/canvas'); } catch (e) { return require('../../kit/runtime/canvas'); } })();

const IW = 560, IH = 240;              // the picture on the glass
const DW = 800, DH = 343;              // the design space it is drawn in (0.7)
const K = IW / DW;

// OS X: a light cyan accent, mint second lines, white values; the data colours of the dark theme
const P = { acc: '#86e3f4', sub: '#a8f0ea', text: '#f2f8ff', low: '#86e3f4', mid: '#ffdc94', high: '#ff7a6c', good: '#92f0b8',
    off: [120, 170, 220, 46], line: [150, 210, 250, 70], tile: [40, 128, 215, 6] };
const isNum = (x) => typeof x === 'number' && isFinite(x);
const lit = (o) => Object.assign({ literal: true }, o || {});
const T = (cv, s, x, y, size, c, o) => cv.text(String(s), x, y, size, c, lit(o));

/** OS X's tab underline: a cyan line with a soft glow. */
function glowLine(cv, x, y, w) {
    for (let i = 6; i >= 1; i--) cv.roundRect(x - i, y - i / 2, w + 2 * i, 3 + i, (3 + i) / 2, [134, 227, 244, 14]);
    cv.roundRect(x, y, w, 3, 1.5, P.acc);
}
/** OS X glass on the glass: no frame, a soft shade fading out at its rim, its top edge brightest in the middle. */
function tile(cv, x, y, w, h) {
    for (let i = 0; i < 12; i++) cv.roundRect(x + i * 1.5, y + i * 1.5, w - i * 3, h - i * 3, 18 - i, P.tile);
    for (let k = 0; k < 40; k++) {
        const f = k / 39;
        cv.fillRect(x + 18 + f * (w - 36), y + 1, (w - 36) / 39 + 1, 1.5, [190, 235, 255, Math.round(70 * Math.sin(Math.PI * f))]);
    }
}
/** A readout as OS X writes values: the label in mint, the value white, the unit in mint under it. */
function readout(cv, x, y, r) {
    const col = r.tone === 'cold' ? P.acc : r.tone === 'warm' ? P.mid : r.tone === 'hot' ? P.high : P.text;
    T(cv, r.label, x, y, 22, P.sub, { align: 'center' });
    T(cv, r.value == null ? '--' : r.value, x, y + 50, 50, col, { font: 'bold', align: 'center' });
    if (r.unit) T(cv, r.unit, x, y + 78, 20, P.sub, { align: 'center' });
}

/** The colour of a 500 rpm segment starting at r (Redline's rule). */
function segCol(r, f) {
    if (f.cue && f.cue.limiter) return f.blink ? P.high : [255, 122, 108, 90];
    return r >= f.redline ? P.high : r + 250 >= f.shift ? P.mid : P.low;
}
/** The rev bar in (x, y, w, h) with its 1000 rpm numbers over it. */
function tach(cv, x, y, w, h, f) {
    const max = f.max || 8000, rpm = isNum(f.rpm) ? f.rpm : 0;
    const slant = Math.round(h * 0.4), X = (r) => x + Math.min(1, Math.max(0, r / max)) * (w - slant);
    const seg = (a, b, c) => { const xa = X(a) + 2, xb = X(b) - 2; if (xb > xa) cv.quad([[xa + slant, y], [xb + slant, y], [xb, y + h], [xa, y + h]], c); };
    for (let r = 0; r < max; r += 500) {
        seg(r, r + 500, r >= f.redline ? [255, 122, 108, 70] : P.off);
        if (rpm > 50 && r + 250 <= rpm) seg(r, Math.min(r + 500, rpm), segCol(r, f));
    }
    if (isNum(f.shift) && f.shift < f.redline) cv.roundRect(X(f.shift) + slant - 1.5, y - 10, 3, 8, 1.5, P.mid);
    cv.roundRect(X(f.redline) + slant - 1.5, y - 10, 3, 8, 1.5, P.high);
    // cold oil (cold.js): the red zone starts at the safe limit; the engine's own redline keeps a dim mark
    if (f.cold && isNum(f.cold.redline) && f.cold.redline > f.redline) cv.roundRect(X(f.cold.redline) + slant - 1.5, y - 10, 3, 8, 1.5, P.sub);
    for (let k = 0; k * 1000 <= max; k++) {
        const r = k * 1000, on = r <= rpm;
        T(cv, k, X(r) + slant, y - 16, 20, r >= f.redline ? P.high : on ? P.text : P.sub, { align: 'center', font: on ? 'bold' : 'label' });
    }
    if (isNum(f.peak) && f.peak > rpm + 50) { const px = X(Math.min(f.peak, max)); cv.line(px + slant, y, px, y + h, 2, P.text); }
}
/** The revs as a number: big digits with "rpm" under them. */
function rpmText(cv, x, y, f, align) {
    const v = isNum(f.rpm) ? Math.round(f.rpm / 10) * 10 : null;
    T(cv, v == null ? '--' : v.toLocaleString('en-US').replace(/,/g, ' '), x, y, 30, f.cue && f.cue.limiter && f.blink ? P.high : P.text, { font: 'bold', align: align || 'left' });
    T(cv, 'rpm', x, y + 20, 18, P.sub, { align: align || 'left' });
}
/** The shift lights as OS X's segment bar: they count in from f.cue.from to f.cue.at, all flash at the shift. */
function lights(cv, x, y, w, h, f) {
    const n = 12, gap = 6, sw = (w - gap * (n - 1)) / n, cue = f.cue || {};
    const flash = cue.shift || cue.limiter, rpm = isNum(f.rpm) ? f.rpm : 0;
    const k = cue.at > cue.from ? Math.max(0, Math.min(1, (rpm - cue.from) / (cue.at - cue.from))) : 0;
    const on = Math.ceil(k * (n - 1));
    for (let i = 0; i < n; i++) {
        const q = i / (n - 1), c = q < 0.5 ? P.low : q < 0.84 ? P.mid : P.high;
        const col = flash ? (f.blink ? P.high : P.off) : i < on ? c : P.off;
        cv.roundRect(x + i * (sw + gap), y, sw, h, 3, col);
    }
}
/** A turn arrow (right; mir -1 for left) in a box at (x, y) of 48 px. */
function arrow(cv, x, y, dir, c) {
    const d = String(dir || '');
    const m = /LEFT/.test(d) ? -1 : 1, cx = x + 24;
    if (!/LEFT|RIGHT/.test(d)) {
        cv.line(cx, y + 46, cx, y + 12, 7, c); cv.triangle([[cx - 14, y + 16], [cx, y], [cx + 14, y + 16]], c);
        return;
    }
    cv.line(cx - m * 10, y + 46, cx - m * 10, y + 18, 7, c); cv.line(cx - m * 10 - m * 0.5, y + 18, cx + m * 10, y + 18, 7, c);
    cv.triangle([[cx + m * 8, y + 4], [cx + m * 24, y + 18], [cx + m * 8, y + 32]], c);
}

function gear(cv, x, y, f) {
    T(cv, f.gear == null ? '-' : f.gear, x, y, 120, P.text, { font: 'bold', align: 'center' });
    glowLine(cv, x - 34, y + 16, 68);
}
function drive(cv, f) {
    const cx = 400;
    gear(cv, cx, 160, f);
    const rs = (f.readouts || []).slice(0, 4), at = [cx - 330, cx - 170, cx + 170, cx + 330];
    rs.forEach((r, i) => readout(cv, at[i], 82, r));
    [cx - 250, cx - 90, cx + 90, cx + 250].forEach((x, i) => { if (rs.length > (i < 2 ? i + 1 : i)) cv.fillRect(x, 76, 1.5, 84, P.line); });
    tach(cv, cx - 320, 234, 560, 16, f);
    rpmText(cv, cx + 262, 252, f);
}
function track(cv, f) {
    const cx = 400, lap = f.lap || {};
    lights(cv, cx - 330, 36, 660, 22, f);
    T(cv, f.gear == null ? '-' : f.gear, cx, 186, 128, P.text, { font: 'bold', align: 'center' });
    glowLine(cv, cx - 34, 202, 68);
    tile(cv, cx - 330, 82, 230, 120);
    T(cv, lap.name || 'Lap', cx - 306, 120, 22, P.sub);
    T(cv, lap.time || '--', cx - 306, 174, 48, P.text, { font: 'bold' });
    tile(cv, cx + 100, 82, 230, 120);
    T(cv, 'Delta', cx + 124, 120, 22, P.sub);
    const dl = lap.delta, dcol = !isNum(dl) ? P.text : dl <= 0 ? P.good : P.high;
    T(cv, isNum(dl) ? (dl > 0 ? '+' : '') + dl.toFixed(2) : '--', cx + 124, 174, 48, dcol, { font: 'bold' });
    tach(cv, cx - 320, 262, 560, 12, f);
    rpmText(cv, cx + 262, 278, f);
}
function turn(cv, f) {
    const cx = 400, t = f.turn || {};
    tile(cv, cx - 230, 60, 460, 132);
    arrow(cv, cx - 200, 94, t.dir, P.acc);
    T(cv, (t.dist == null ? '--' : t.dist) + (t.unit ? ' ' + t.unit : ''), cx - 130, 124, 44, P.text, { font: 'bold' });
    if (t.road) T(cv, t.road, cx - 130, 160, 24, P.sub);
    if (t.eta) T(cv, t.eta, cx + 210, 124, 20, P.sub, { align: 'right' });
    T(cv, f.gear == null ? '-' : f.gear, cx - 270, 266, 64, P.text, { font: 'bold', align: 'center' });
    tach(cv, cx - 220, 252, 470, 14, f);
    rpmText(cv, cx + 262, 264, f);
}

/** The rim fade: every pixel's light times an ellipse that is 1 in the middle and 0 at the picture's edge. */
let MASK = null, EDGE = null;
function fade(cv) {
    const w = cv.w, h = cv.h, d = cv.d;
    if (!MASK || MASK.length !== w * h) {
        MASK = new Uint8Array(w * h);
        const edge = [];
        for (let y = 0; y < h; y++) {
            for (let x = 0; x < w; x++) {
                const dx = (x + 0.5 - w / 2) / (w / 2), dy = (y + 0.5 - h / 2) / (h / 2);
                const r = Math.sqrt(dx * dx * 0.88 + dy * dy * 0.45);
                const a = r < 0.82 ? 1 : r > 1.0 ? 0 : 1 - (r - 0.82) / 0.18;
                MASK[y * w + x] = Math.round(255 * a * a * (3 - 2 * a));
                if (MASK[y * w + x] !== 255) edge.push(y * w + x);
            }
        }
        // only the rim is touched each frame (D36): the middle stays as drawn
        EDGE = Int32Array.from(edge);
    }
    for (let k = 0; k < EDGE.length; k++) {
        const i = EDGE[k], m = MASK[i], p = i * 4;
        d[p] = d[p] * m / 255; d[p + 1] = d[p + 1] * m / 255; d[p + 2] = d[p + 2] * m / 255; d[p + 3] = d[p + 3] * m / 255;
    }
}

/** A thin tick scale for the minimal layout (owner's picture h-09): a tick each 250 rpm, taller each 1000, lit up to
 * the revs in the low / mid / high colours, the numbers under the thousands. */
function ticks(cv, x, y, w, f) {
    const max = f.max || 8000, rpm = isNum(f.rpm) ? f.rpm : 0, n = max / 250;
    for (let i = 0; i <= n; i++) {
        const r = i * 250, tx = x + w * r / max, big = r % 1000 === 0, h = big ? 22 : 12;
        const c = r <= rpm ? segCol(r, f) : r >= f.redline ? [255, 122, 108, 110] : P.off;
        cv.fillRect(tx - 1.5, y + 22 - h, 3, h, c);
        if (big) T(cv, r / 1000, tx, y + 48, 20, r >= f.redline ? P.high : r <= rpm ? P.text : P.sub, { align: 'center' });
    }
}
function minimal(cv, f) {
    const cx = 400;
    T(cv, f.gear == null ? '-' : f.gear, cx - 130, 170, 110, P.text, { font: 'bold', align: 'center' });
    glowLine(cv, cx - 160, 186, 60);
    T(cv, isNum(f.speed) ? Math.round(f.speed) : '--', cx + 150, 170, 110, P.text, { font: 'bold', align: 'right' });
    T(cv, f.speedUnit || 'km/h', cx + 162, 170, 24, P.sub);
    ticks(cv, cx - 280, 214, 560, f);
}

const LAYOUTS = { drive, track, turn, minimal };
function draw(canvas, f) {
    canvas.clear([0, 0, 0, 255]);
    if (!canvas._p96s) { canvas._p96s = new ScaledCanvas(1, 1, K); canvas._p96s.w = DW; canvas._p96s.h = DH; canvas._p96s.canvas = canvas; }
    const cv = canvas._p96s;
    (LAYOUTS[f.layout] || drive)(cv, f);
    fade(canvas);
    return canvas;
}

module.exports = { draw, IW, IH, DW, DH, LAYOUTS: Object.keys(LAYOUTS), segCol, P };
