// SPDX-License-Identifier: GPL-3.0-only
// Copyright (c) 2026 Danijel Markov (Paget96). Paget96 Garage. See NOTICE.
'use strict';
/**
 * car3d.js - the car as a shaded 3D model, as BMW Operating System X shows its cars (the owner's reference photos,
 * 2026-12-01: a real blue car on a glowing floor, never a line drawing, and every model turns with a finger).
 *
 * A G20 saloon built from the same plan, side profile and sections as Lights' see-through view (carview.js):
 * body panels, glass, wheels, lamps and kidneys as faces, lit from above and the front, drawn back to front.
 *
 *   drawCar(cv, box, view, opts)     view = { yaw, pitch, roll } in degrees; opts:
 *       colour   the paint, rgb (default BMW blue)
 *       lamps    { fn: rgb or rgba } lamps lit (high, fog, parkL/R, cornL/R, indL/R, brake, reverse, rearFog)
 *       floor    the floor's glow, rgb (default the theme's accent, or cyan); false: none
 *       tyres    { FL, FR, RL, RR: rgb } colour each tyre (Health, Datalog)
 *       open     { boot: 0..1 } the boot lid up
 *       mark     [[x, y, z, rgb]] small glowing points on the car (a sensor, the flap)
 *       oneRearFog  only the left rear fog lit (the European rule)
 *   Turner()                         a finger turns it, it carries on and settles (see Turner)
 *
 * Units are metres: x forward (nose +2.3), y to the left, z up from the ground.
 */

const L = 2.3, W = 0.92;
const plan = (x) => {
    const v = x / L, p = v > 0 ? 3.2 : 5;
    const base = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(v), p)), 1 / p);
    return W * base * (0.95 + 0.03 * Math.exp(-Math.pow((x + 1.25) / 0.45, 2)) - 0.015 * Math.exp(-Math.pow((x - 0.1) / 0.6, 2)) + 0.02 * (v > 0.6 ? 0 : 1));
};
const top = (x) => {
    if (x > 2.2) return 0.74 - (x - 2.2) * 2.2;
    if (x > 1.25) return 0.74 + 0.2 * (2.2 - x) / 0.95;
    if (x > 0.5) return 0.94 + 0.46 * Math.sin((1.25 - x) / 0.75 * Math.PI / 2);
    if (x > -0.75) return 1.4 - 0.02 * (0.5 - x) / 1.25;
    if (x > -1.65) return 1.38 - 0.4 * Math.sin((-0.75 - x) / 0.9 * Math.PI / 2);
    if (x > -2.2) return 0.98 - 0.02 * (-1.65 - x) / 0.55;
    return 0.96 - (-2.2 - x) * 2.4;
};
const belt = (x) => Math.min(top(x) - 0.01, 0.9 + 0.04 * (L - x) / (2 * L));
const inCabin = (x) => x < 1.25 && x > -1.65;
const roofW = (x) => plan(x) * (0.7 + 0.06 * Math.cos(((x + 0.2) / 1.45) * Math.PI / 2));
function section(x) {
    const hw = plan(x), b = belt(x), t = top(x), tw = inCabin(x) ? Math.min(hw * 0.9, roofW(x)) : hw * 0.86;
    const mid = (b + t) / 2;
    return [[hw * 0.94, 0.22], [hw, 0.5], [hw * 0.995, b], [(hw + tw) / 2 * 1.03, mid], [tw, t], [tw * 0.4, t + 0.02], [0, t + 0.025],
        [-tw * 0.4, t + 0.02], [-tw, t], [-(hw + tw) / 2 * 1.03, mid], [-hw * 0.995, b], [-hw, 0.5], [-hw * 0.94, 0.22]];
}

/* the faces once: [points, kind] */
const MESH = (() => {
    const out = [], N = 44, xs = [];
    for (let i = 0; i <= N; i++) xs.push(L * 0.985 - 2 * L * 0.985 * i / N);
    const secs = xs.map((x) => section(x).map(([y, z]) => [x, y, z]));
    for (let i = 0; i < N; i++) {
        const xm = (xs[i] + xs[i + 1]) / 2;
        for (let k = 0; k < 12; k++) {
            let kind = 'body';
            const side = k === 2 || k === 3 || k === 8 || k === 9, roof = k >= 4 && k <= 7;
            if (inCabin(xm) && side && xm < 1.15 && xm > -1.5) kind = 'glass';
            if (roof && ((xm < 1.2 && xm > 0.52) || (xm < -0.8 && xm > -1.62))) kind = 'glass';
            if (k === 0 || k === 11) kind = 'sill';
            out.push([[secs[i][k], secs[i][k + 1], secs[i + 1][k + 1], secs[i + 1][k]], kind]);
        }
    }
    out.push([secs[0], 'body'], [secs[N].slice().reverse(), 'body']);
    // the underside, dark
    const under = []; secs.forEach((s) => under.push(s[0])); secs.slice().reverse().forEach((s) => under.push(s[12]));
    out.push([under, 'under']);
    const P = (x, f, z, s) => [x, s * plan(x) * f, z];
    [1, -1].forEach((s) => {
        out.push([[P(2.2, 0.42, 0.7, s), P(2.14, 0.66, 0.72, s), P(2.04, 0.9, 0.7, s), P(1.98, 0.97, 0.66, s), P(2.06, 0.82, 0.63, s),
            P(2.12, 0.66, 0.66, s), P(2.16, 0.54, 0.62, s)], 'hl']);
        out.push([[[2.262, s * 0.06, 0.64], [2.257, s * 0.3, 0.65], [2.257, s * 0.32, 0.5], [2.262, s * 0.07, 0.48]], 'grille']);
        out.push([[P(2.21, 0.55, 0.38, s), P(2.13, 0.82, 0.4, s), P(2.13, 0.82, 0.3, s), P(2.21, 0.55, 0.3, s)], 'intake']);
        out.push([[P(-2.2, 0.5, 0.92, s), P(-2.13, 0.86, 0.92, s), P(-1.99, 0.995, 0.9, s), P(-1.99, 0.995, 0.82, s), P(-2.13, 0.88, 0.8, s),
            P(-2.17, 0.66, 0.85, s), P(-2.2, 0.5, 0.86, s)], 'tl']);
        // the mirrors
        out.push([[P(1.15, 1.0, 0.96, s), [1.02, s * (plan(1.02) + 0.2), 0.98], [0.9, s * (plan(0.9) + 0.16), 0.98], P(0.95, 1.0, 0.96, s)], 'body']);
        // the exhaust tips under the rear apron (the flap sits behind them)
        out.push([[[-2.26, s * 0.62, 0.26], [-2.26, s * 0.42, 0.26], [-2.26, s * 0.42, 0.18], [-2.26, s * 0.62, 0.18]], 'tip']);
    });
    out.push([[[-2.25, 0.26, 0.74], [-2.25, -0.26, 0.74], [-2.25, -0.26, 0.62], [-2.25, 0.26, 0.62]], 'plate']);
    out.push([[[2.27, 0.22, 0.34], [2.27, -0.22, 0.34], [2.27, -0.22, 0.24], [2.27, 0.22, 0.24]], 'plate']);
    return out;
})();
const WHEELS = { FL: [1.42, 1], FR: [1.42, -1], RL: [-1.38, 1], RR: [-1.38, -1] };

const LAMP3D = {
    high: [[2.12, 0.5, 0.68]], parkL: [[2.1, 0.66, 0.67], [-2.18, 0.66, 0.88]], parkR: [[2.1, -0.66, 0.67], [-2.18, -0.66, 0.88]],
    cornL: [[2.02, 0.76, 0.6]], cornR: [[2.02, -0.76, 0.6]], fog: [[2.22, 0.62, 0.36]],
    indL: [[2.0, 0.8, 0.68], [-2.12, 0.8, 0.86]], indR: [[2.0, -0.8, 0.68], [-2.12, -0.8, 0.86]],
    brake: [[-2.2, 0.56, 0.9], [-1.68, 0, 1.02]], reverse: [[-2.24, 0.36, 0.76]], rearFog: [[-2.26, 0.22, 0.42]],
};
const SIDED = { parkL: 1, parkR: 1, cornL: 1, cornR: 1, indL: 1, indR: 1 };
function lampPoints(fn) {
    const out = [];
    (LAMP3D[fn] || []).forEach((p) => { out.push(p); if (!SIDED[fn] && p[1]) out.push([p[0], -p[1], p[2]]); });
    return out;
}

const BLUE = [46, 92, 214];
const COL = { glass: [16, 26, 44], sill: [26, 32, 44], under: [8, 10, 14], hl: [214, 226, 240], grille: [20, 22, 28], intake: [18, 20, 26],
    tl: [120, 18, 26], plate: [226, 230, 236], tip: [150, 156, 166], tyre: [16, 17, 20], rim: [170, 178, 190], hub: [90, 96, 108] };

function rot(view) {
    const p = (view.pitch || 0) * Math.PI / 180, r = (view.roll || 0) * Math.PI / 180, w = (view.yaw || 0) * Math.PI / 180;
    const cp = Math.cos(p), sp = Math.sin(p), cr = Math.cos(r), sr = Math.sin(r), cw = Math.cos(w), sw = Math.sin(w);
    // spun about the upright, rolled about its length, leaned back: [screen x, screen y (down), depth (larger: nearer)]
    return ([x0, y0, z]) => {
        const x = x0 * cw - y0 * sw, y = x0 * sw + y0 * cw;
        const y1 = y * cr - z * sr, z1 = y * sr + z * cr;
        return [-y1, -(x * cp + z1 * sp), z1 * cp - x * sp];
    };
}
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const shade = (c, f, a) => [Math.round(Math.min(255, c[0] * f)), Math.round(Math.min(255, c[1] * f)), Math.round(Math.min(255, c[2] * f)), a == null ? 255 : a];
const LIGHT = norm([0.6, 0.5, 0.75]);

/** Where the car fits in box at this view: its scale and middle, steady while it turns (its length fits either way). */
function fit(box, extra) {
    const k = Math.min(box.w / (2 * L * 1.2), box.h / (2 * L * 0.78)) * (extra || 1);
    return { k: k, cx: box.x + box.w / 2, cy: box.y + box.h * 0.55 };
}

function drawCar(cv, box, view, opts) {
    const o = opts || {}, R = rot(view || {}), f = fit(box, o.scale);
    const pitch = (view && view.pitch) || 0, lift = 0.6 * Math.sin(pitch * Math.PI / 180);
    const S = (p) => { const q = R([p[0], p[1], p[2] - 0.62]); return [f.cx + q[0] * f.k, f.cy + (q[1] + lift * 0.2) * f.k, q[2]]; };
    const paint = o.colour || BLUE;
    // the floor: a glowing ellipse under the car (OS X stands its cars on light)
    if (o.floor !== false) {
        const fc = o.floor || [70, 210, 230];
        for (let i = 14; i >= 1; i--) {
            const rr = 1 + i * 0.07, pts = [];
            for (let a = 0; a < 48; a++) { const q = a / 48 * Math.PI * 2; pts.push(S([Math.cos(q) * L * rr * 0.92, Math.sin(q) * W * rr * 1.45, 0])); }
            cv.fill(pts.map((p) => [p[0], p[1]]), fc.concat([Math.round(5 + 2.2 * (14 - i))]));
        }
        const sh = []; for (let a = 0; a < 40; a++) { const q = a / 40 * Math.PI * 2; sh.push(S([Math.cos(q) * L * 1.0, Math.sin(q) * W * 1.08, 0.01])); }
        cv.fill(sh.map((p) => [p[0], p[1]]), [0, 0, 0, 110]);
    }
    const faces = [];
    const add = (pts3, base, kind) => {
        const q = pts3.map(S);
        let n = norm(cross(sub(pts3[1], pts3[0]), sub(pts3[pts3.length - 1], pts3[0])));
        const c = pts3.reduce((a, p) => [a[0] + p[0] / pts3.length, a[1] + p[1] / pts3.length, a[2] + p[2] / pts3.length], [0, 0, 0]);
        if (dot(n, sub(c, [c[0] * 0.2, 0, 0.6])) < 0) n = [-n[0], -n[1], -n[2]];
        const d = q.reduce((a, p) => a + p[2], 0) / q.length;
        faces.push({ q: q, n: n, base: base, kind: kind, d: d });
    };
    MESH.forEach(([pts, kind]) => {
        let p3 = pts;
        if (o.open && o.open.boot && kind !== 'under') {
            // the boot lid: the part behind the rear window turns up about the window's foot
            const a = o.open.boot * 1.15, hx = -1.66, hz = top(-1.66);
            p3 = pts.map((p) => (p[0] < hx - 0.01 && p[2] > 0.78 ? [hx + (p[0] - hx) * Math.cos(a) - (p[2] - hz) * Math.sin(a), p[1], hz + (p[0] - hx) * Math.sin(a) + (p[2] - hz) * Math.cos(a)] : p));
        }
        const tailOn = kind === 'tl' && (o.lamps || {}).parkL;
        add(p3, kind === 'body' ? paint : tailOn ? [235, 40, 50] : COL[kind] || paint, tailOn ? 'lit' : kind);
    });
    // the wheels: a dark tyre, a silver rim with spokes, each a little in from the body's side
    Object.keys(WHEELS).forEach((id) => {
        const [x, s] = WHEELS[id], y = s * plan(x) * 0.985, ring = (r, yy) => { const pts = []; for (let a = 0; a < 22; a++) { const q = a / 22 * Math.PI * 2; pts.push([x + r * Math.cos(q), yy, 0.34 + r * Math.sin(q)]); } return pts; };
        const tc = o.tyres && o.tyres[id];
        add(ring(0.34, y), tc || COL.tyre, 'tyre');
        add(ring(0.235, y + s * 0.004), COL.rim, 'rim');
        add(ring(0.07, y + s * 0.008), COL.hub, 'hub');
    });
    faces.sort((a, b) => a.d - b.d);
    // lit from above and the front; the paint gets a highlight where the light glances off it
    const half = norm([LIGHT[0], LIGHT[1], LIGHT[2] + 1]);
    faces.forEach((fc) => {
        const diff = Math.max(0, dot(fc.n, LIGHT));
        let col;
        if (fc.kind === 'glass') col = shade(fc.base, 0.8 + 0.9 * diff, 240);
        else if (fc.kind === 'lit') col = shade(fc.base, 1);
        else if (fc.kind === 'hl' || fc.kind === 'plate' || fc.kind === 'rim') col = shade(fc.base, 0.7 + 0.35 * diff);
        else if (fc.kind === 'body') {
            const spec = Math.pow(Math.max(0, dot(fc.n, half)), 40), rim = Math.pow(1 - Math.abs(fc.n[2]), 3);
            const c = shade(fc.base, 0.55 + 0.55 * diff + 0.25 * rim);
            col = [Math.min(255, c[0] + 90 * spec), Math.min(255, c[1] + 100 * spec), Math.min(255, c[2] + 110 * spec), 255].map(Math.round);
        } else col = shade(fc.base, 0.6 + 0.5 * diff);
        const pts2 = fc.q.map((p) => [p[0], p[1]]);
        cv.fill(pts2, col);
        // the same colour round its edge closes the hairline gaps between neighbouring faces
        if (fc.kind !== 'glass') cv.stroke(pts2.concat([pts2[0]]), 1.2, col);
    });
    // what glows: lamps lit, marks
    const mid = S([0, 0, 0.6])[2], glowAt = (p, c, a) => {
        const q = S(p), far = q[2] < mid - 0.3 ? 0.45 : 1, f = far * (a == null ? 1 : a);
        if (f < 0.02) return;
        [[22, 0.12], [13, 0.28], [7, 0.55]].forEach(([r, al]) => cv.circle(q[0], q[1], r, [c[0], c[1], c[2], Math.round(255 * al * f)]));
        cv.circle(q[0], q[1], 3.5, [255, 255, 255, Math.round(240 * f)]);
    };
    const lit = o.lamps || {};
    Object.keys(lit).forEach((fn) => {
        const c = lit[fn];
        lampPoints(fn).forEach((p) => {
            if (fn === 'rearFog' && o.oneRearFog && p[1] < 0) return;
            // the rear lamp of a front / rear pair (the parking light) is red, whatever colour the front one is
            const rc = (fn === 'parkL' || fn === 'parkR') && p[0] < 0 ? [255, 36, 40, c[3]] : c;
            glowAt(p, rc, rc[3]);
        });
    });
    (o.mark || []).forEach((m) => glowAt([m[0], m[1], m[2]], m[3] || [80, 220, 255], m[4]));
    return { S: S, k: f.k };
}

/**
 * A finger turns the car (OS X: every model turns): down(x, y), move(x, y), up() from the app's touch handler, and
 * view(t) each frame. Let go, it carries on and slows; after `rest` ms untouched it drifts back to `home` slowly.
 */
function Turner(home, opts) {
    const o = opts || {}, h = Object.assign({ yaw: 30, pitch: 18, roll: 0 }, home || {});
    const st = { yaw: h.yaw, pitch: h.pitch, vy: 0, drag: null, held: 0, last: 0 };
    const maxP = o.maxPitch == null ? 75 : o.maxPitch, minP = o.minPitch == null ? 0 : o.minPitch, rest = o.rest == null ? 8000 : o.rest;
    return {
        down(x, y, t) { st.drag = { x: x, y: y, t: t || Date.now() }; st.vy = 0; },
        move(x, y, t) {
            const d = st.drag; if (!d) return;
            t = t || Date.now();
            const dt = Math.max(1, t - d.t), dx = x - d.x, dy = y - d.y;
            st.yaw = (st.yaw + dx * 0.45) % 360;
            st.pitch = Math.max(minP, Math.min(maxP, st.pitch - dy * 0.3));
            st.vy = st.vy * 0.5 + (dx * 0.45 / dt * 1000) * 0.5;
            st.drag = { x: x, y: y, t: t };
        },
        up(t) { const d = st.drag; if (!d) return; t = t || Date.now(); if (t - d.t > 120) st.vy = 0; st.vy = Math.max(-720, Math.min(720, st.vy)); st.drag = null; st.held = t; },
        dragging() { return !!st.drag; },
        view(t) {
            t = t || Date.now();
            const dt = st.last ? Math.min(0.1, (t - st.last) / 1000) : 0;
            st.last = t;
            if (!st.drag) {
                st.yaw = (st.yaw + st.vy * dt) % 360;
                st.vy *= Math.pow(0.08, dt);
                if (Math.abs(st.vy) < 2 && t - st.held > rest) {
                    const dy = ((h.yaw - st.yaw + 540) % 360) - 180;
                    st.yaw += dy * Math.min(1, dt * 0.8); st.pitch += (h.pitch - st.pitch) * Math.min(1, dt * 0.8);
                }
            }
            return { yaw: st.yaw, pitch: st.pitch, roll: 0 };
        },
        set(v) { if (v.yaw != null) st.yaw = v.yaw; if (v.pitch != null) st.pitch = v.pitch; },
    };
}

module.exports = { drawCar, Turner, LAMP3D, lampPoints, WHEELS, BLUE, L, W };
