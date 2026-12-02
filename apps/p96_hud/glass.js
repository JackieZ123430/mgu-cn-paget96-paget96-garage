// SPDX-License-Identifier: GPL-3.0-only
// Copyright (c) 2026 Danijel Markov (Paget96). Paget96 Garage. See NOTICE.
'use strict';
/**
 * The HUD itself: the picture (hud-draw.js) as an image layer on cluster-render's 'hud' target, the scene of the
 * head-up display (800 x 480 on iDrive 7; on a G21 about x 120..680, y 120..360 of it is seen, Redline's test
 * pattern). cluster_render_client.js is cluster-render's own client (MPL-2.0, Robert Nisipeanu), copied as its
 * header asks.
 *
 * Frames: 30 a second at most, only when the frame changed, only the boxes of pixels that changed.
 *
 * Giving way: cluster-render steps the 'hud' target aside by itself while the stock HMI shows its lists on the HUD
 * (the media source list, playlists, recent calls) and for calls and other pop-ups (hud_yield_slots), and brings it
 * back a moment after. The layer keeps yield on (the default) for that (owner 2026-12-02 01:01).
 *
 *   const g = new Glass(log); g.show(mode, place, canvas)   mode 'off' | 'on' | 'test'; place { size, x, y }
 *   g.close()
 */
const { ClusterRender } = require('./cluster_render_client.js');
const { Canvas } = (function () { try { return require('./kit/canvas'); } catch (e) { return require('../../kit/runtime/canvas'); } })();
const H = require('./hud-draw');

const SCENE = { w: 800, h: 480 };
const WIN = { x: 120, y: 120, w: H.IW, h: H.IH };     // what a G21 shows of the scene
// 30 a second, as Redline's top rate: only the part that changed goes over, so a frame is a few kB, not the whole
// 560 x 240 picture (owner 2026-12-02 02:05: "sto samo 15 slika")
const FPS = 30;
const asBuffer = (u8) => Buffer.from(u8.buffer, u8.byteOffset, u8.length);

/** The box of pixels that differ between a and b (w wide), or null; in three bands so a change at the top and one at
 * the bottom go as two small boxes (Redline's changedBoxes). */
function changedBoxes(a, b, w, h) {
    const out = [], bands = [[0, Math.round(h * 0.3)], [Math.round(h * 0.3), Math.round(h * 0.7)], [Math.round(h * 0.7), h]];
    bands.forEach((bd) => {
        let x0 = w, x1 = -1, y0 = -1, y1 = -1;
        for (let y = bd[0]; y < bd[1]; y++) {
            let i = y * w * 4, row = false;
            for (let x = 0; x < w; x++, i += 4) {
                if (a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 2] !== b[i + 2] || a[i + 3] !== b[i + 3]) {
                    row = true; if (x < x0) x0 = x; if (x > x1) x1 = x;
                }
            }
            if (row) { if (y0 < 0) y0 = y; y1 = y; }
        }
        if (y0 >= 0) out.push({ x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 });
    });
    return out;
}
/** The rows of rects rs of a w-wide RGBA picture packed one after another, as cr.pixels takes them. */
function packRects(d, w, rs) {
    let n = 0;
    rs.forEach((r) => { n += r.w * r.h * 4; });
    const out = Buffer.alloc(n), src = asBuffer(d);
    let off = 0;
    rs.forEach((r) => { for (let y = 0; y < r.h; y++) { src.copy(out, off, ((r.y + y) * w + r.x) * 4, ((r.y + y) * w + r.x + r.w) * 4); off += r.w * 4; } });
    return out;
}

/** The picture's rectangle on the scene: the window at 100 %, scaled about its middle and moved. */
function rectOf(place) {
    const k = Math.max(0.5, Math.min(1.4, (Number(place && place.size) || 100) / 100));
    const w = Math.round(WIN.w * k), h = Math.round(WIN.h * k);
    const x = Math.round(WIN.x + (WIN.w - w) / 2 + (Number(place && place.x) || 0));
    const y = Math.round(WIN.y + (WIN.h - h) / 2 + (Number(place && place.y) || 0));
    return { x: Math.max(0, Math.min(SCENE.w - w, x)), y: Math.max(0, Math.min(SCENE.h - h, y)), w: w, h: h };
}

/** The test pattern: the whole scene with frames every 40 px and the picture's rectangle, so it can be placed. */
function testPattern(r) {
    const cv = new Canvas(SCENE.w, SCENE.h);
    cv.clear([0, 0, 0, 255]);
    for (let i = 0; i * 40 < SCENE.h / 2; i++) {
        const c = i === 3 ? [255, 220, 120, 255] : [134, 227, 244, 120];
        cv.strokeRoundRect(i * 40 + 1, i * 40 + 1, SCENE.w - i * 80 - 2, SCENE.h - i * 80 - 2, 2, 2, c);
    }
    cv.strokeRoundRect(r.x, r.y, r.w, r.h, 8, 3, [146, 240, 184, 255]);
    cv.text('HUD', r.x + r.w / 2, r.y + r.h / 2 + 12, 40, [242, 248, 255, 255], { align: 'center', font: 'bold', literal: true });
    return cv;
}

class Glass {
    constructor(log) {
        this.log = log;
        this.cr = null; this.layer = 0; this.mode = 'off'; this.rect = null; this.sentKey = ''; this.lastAt = 0;
        this.state = 'off';            // what the target says: shown, waiting, yielded (giving way), ...
        this.cv = new Canvas(H.IW, H.IH); this.prev = new Canvas(H.IW, H.IH); this.whole = true;
    }
    _connect() {
        if (this.cr) return;
        this.cr = new ClusterRender('p96_hud');
        this.cr.on('ready', () => { this.layer = 0; this.sentKey = ''; this.whole = true; this.log.info('hud: connected to cluster-render (' + this.cr.targets + ')'); });
        this.cr.on('disconnected', () => { this.layer = 0; this.log.warn('hud: cluster-render went away, reconnecting'); });
        this.cr.on('target', (name, state, holder, reason) => {
            if (name !== 'hud') return;
            const s = state + (holder ? ' behind ' + holder : '') + (reason ? ' (' + reason + ')' : '');
            if (s !== this.state) { this.state = s; this.log.info('hud: ' + s); }
        });
        this.cr.on('refused', (op, ref, reason) => this.log.warn('hud: refused ' + op + ': ' + reason));
        this.cr.connect();
    }
    _drop() { if (this.cr && this.layer) this.cr.drop(this.layer); this.layer = 0; this.sentKey = ''; this.whole = true; }
    close() { this._drop(); if (this.cr) { this.cr.removeAllListeners(); this.cr.close(); this.cr = null; } this.state = 'off'; }

    /** Each frame: mode, where it sits, and the frame f to draw (hud-draw.js). Sends only what changed, at most FPS. */
    show(mode, place, f, now) {
        if (mode !== 'on' && mode !== 'test') { if (this.cr) this.close(); this.mode = mode; return; }
        this._connect();
        const r = rectOf(place), rk = r.x + ',' + r.y + ',' + r.w + ',' + r.h;
        if (mode !== this.mode || (this.rect && this.rect !== rk && mode === 'test')) this._drop();
        this.mode = mode;
        if (!this.cr || !this.cr.connected) return;
        if (mode === 'test') {
            if (this.layer) return;
            this.layer = this.cr.image({ target: 'hud', klass: 'overlay', x: 0, y: 0, w: SCENE.w, h: SCENE.h, fps: 1 });
            if (this.layer) this.cr.pixels(this.layer, null, asBuffer(testPattern(r).d));
            this.rect = rk;
            return;
        }
        if (!this.layer) {
            this.layer = this.cr.image({ target: 'hud', klass: 'overlay', x: r.x, y: r.y, w: r.w, h: r.h, iw: H.IW, ih: H.IH, fps: FPS, sampling: 'bilinear' });
            this.rect = rk;
        } else if (this.rect !== rk) { this.cr.set(this.layer, r); this.rect = rk; }
        if (!this.layer || now - this.lastAt < 1000 / FPS - 2) return;
        const key = JSON.stringify(f);
        if (key === this.sentKey) return;
        H.draw(this.cv, f);
        let ok;
        if (this.whole) ok = this.cr.pixels(this.layer, null, asBuffer(this.cv.d));
        else {
            const rs = changedBoxes(this.prev.d, this.cv.d, H.IW, H.IH);
            ok = !rs.length || this.cr.pixels(this.layer, rs, packRects(this.cv.d, H.IW, rs));
        }
        if (ok) { this.sentKey = key; this.lastAt = now; this.whole = false; this.prev.d.set(this.cv.d); }
    }
}

module.exports = { Glass, rectOf, testPattern, changedBoxes, packRects, WIN, SCENE };
