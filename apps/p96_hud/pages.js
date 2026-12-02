// SPDX-License-Identifier: GPL-3.0-only
// Copyright (c) 2026 Danijel Markov (Paget96). Paget96 Garage. See NOTICE.
'use strict';
/**
 * The HUD app's own screen: pure drawing from the state, so the head unit and the screenshots draw the same.
 *
 *   draw(cv, f, st, t, act)
 *     f:   the HUD frame now (hud-draw.js), the demo's or the car's
 *     st:  { page: 'main' | 'help' | 'settings', tab, topic, settings, status, statusColor, demo, report }
 *     act: { tab(i), help(), settings(), back(), topic(i), set(key, v), nudge(key, d), demoOff() }
 *
 * HUD: the glass as the driver sees it (left), the layouts as picture tiles and what goes on the glass (right).
 * Position: the same glass with the picture's frame, and its size and place.
 */
function ui() { try { return require('./garage_ui'); } catch (e) { return require('../../lib/ui'); } }
const UI = ui();
const REC = (function () { try { return require('./kit/record'); } catch (e) { return require('../../kit/runtime/record'); } })();
const { Canvas } = (function () { try { return require('./kit/canvas'); } catch (e) { return require('../../kit/runtime/canvas'); } })();
const H = require('./hud-draw');
const PV = require('./preview');
const C = UI.C, T = UI.CONTENT_TOP, L = UI.MARGIN, R = UI.W - UI.MARGIN;
const lit = { literal: true };
const TITLE = 'HUD';
const TABS = ['HUD', 'Position'];

const LAYOUTS = [['drive', 'Drive', 'Gear, four values, the revs'], ['track', 'Track', 'Shift lights, lap and delta'], ['turn', 'Turn', 'The next turn, gear and revs']];
const APP_ROWS = [
    { key: 'redline', label: 'Redline', hint: 'Where the red zone starts, in rpm', type: 'choice', default: 6500,
        options: [[5000, '5 000'], [5500, '5 500'], [6000, '6 000'], [6500, '6 500'], [7000, '7 000'], [7500, '7 500'], [8000, '8 000']] },
    { key: 'shiftAt', label: 'Shift point', hint: 'The yellow mark and where the shift lights end', type: 'choice', default: 6000,
        options: [[4500, '4 500'], [5000, '5 000'], [5500, '5 500'], [6000, '6 000'], [6500, '6 500'], [7000, '7 000'], [7500, '7 500']] },
];
const DEFAULTS = { hudOn: 'off', hudLayout: 'drive', navTurn: true, hudSize: 100, hudX: 0, hudY: 0 };
UI.DISPLAY_SETTINGS.concat(APP_ROWS).forEach((r) => { DEFAULTS[r.key] = r.default; });

const INFO = {
    glass: { label: 'On the glass', title: 'What the HUD shows', draw: null,
        text: 'This is the HUD as you see it through the windscreen: everything is light, black is clear glass, and it all fades out towards the edge of the HUD\'s window so nothing has a hard frame.\n\n' +
            'Calls, messages and the lists you open with the steering wheel (the media source, playlists, recent calls) come first: the app steps aside while they show and comes back a moment after.' },
    layout: { label: 'Layout', title: 'Three ways to use the glass', draw: null,
        text: 'Drive: the gear big in the middle with up to four values beside it, and the revs as a bar with the 1000 rpm numbers over it, a yellow mark at your shift point and the red zone always shown.\n\n' +
            'Track: twelve shift lights counting you into the shift and all flashing at it, the gear, the lap time and the delta to your best.\n\n' +
            'Turn: while a route runs (BMW\'s navigation, Android Auto or CarPlay), the next turn with its distance and street.' },
    position: { label: 'Position', title: 'Where it sits on the glass', draw: null,
        text: 'Every HUD shows a slightly different part of its picture, and every driver sits a little differently. Move the picture and change its size until all of it is in view and it does not cover BMW\'s own speed and limit sign.' },
};
const TOPICS = [INFO.glass, INFO.layout, INFO.position];
const HELP_TOPICS = TOPICS.concat([UI.REPORT_TOPIC]);

/** A layout's picture on a dark tile: the HUD picture as it is, black being the glass. */
const TILE_ID = { drive: 0x6b0d0011, track: 0x6b0d0012, turn: 0x6b0d0013 };
const tileKey = {};
function layoutTile(cv, x, y, w, h, id, name, sub, on, f, onPress) {
    const key = JSON.stringify(f);
    if (tileKey[id] !== key) {
        const c = new Canvas(H.IW, H.IH);
        H.draw(c, Object.assign({}, f, { layout: id }));
        REC.setImage(TILE_ID[id], H.IW, H.IH, c.d);
        tileKey[id] = key;
    }
    cv.roundRect(x, y, w, h, 10, [3, 10, 24, 235]);
    const ih = Math.round((w - 16) * H.IH / H.IW);
    if (cv.image) cv.image(TILE_ID[id], x + 8, y + 8, w - 16, ih);
    if (on) cv.strokeRoundRect(x, y, w, h, 10, 2, C.accent);
    cv.text(name, x + 14, y + ih + 34, 18, on ? C.accent : C.text, { font: 'bold', literal: true });
    UI.fitText(cv, sub, x + 14, y + ih + 56, 14, C.sub || C.dim, lit, w - 28);
    if (cv.target) cv.target(x, y, w, h, onPress, 'hudlay|' + id, 10);
}

/** Where the picture sits in the preview (0..1), from the size and position settings. */
function placeOf(s) {
    return { cx: 0.5 + (Number(s.hudX) || 0) / 600, cy: 0.62 + (Number(s.hudY) || 0) / 500, s: 0.62 * (Number(s.hudSize) || 100) / 100 };
}

function pageHud(cv, f, st, act) {
    const s = st.settings, lw = UI.pw(760), hh = UI.hh();
    UI.card(cv, L, T, lw, hh, 'On the glass', { info: INFO.glass });
    PV.draw(cv, L + 20, T + 56, lw - 40, hh - 106, Object.assign({}, f, { layout: s.hudOn === 'test' ? f.layout : s.hudLayout }), placeOf(s));
    // sending to the glass is the next part (T42): until then On and Test say so rather than pretend
    const on = s.hudOn === 'off' ? ['Off: shown here only', C.dim] : ['Shown here only: sending to the HUD comes in the next version', C.amber];
    cv.text(on[0], L + 20, T + hh - 20, 14, on[1], lit);
    const x = L + lw + 14, w = R - x;
    UI.card(cv, x, T, w, hh, 'Layout', { info: INFO.layout });
    const n = LAYOUTS.length, tw = (w - 40 - 12 * (n - 1)) / n, th = Math.round((tw - 16) * H.IH / H.IW) + 72;
    LAYOUTS.forEach((l, i) => layoutTile(cv, x + 20 + i * (tw + 12), T + 52, tw, th, l[0], l[1], l[2], s.hudLayout === l[0], f, () => act.set('hudLayout', l[0])));
    let ry = T + 52 + th + 42;
    cv.text('Show on the HUD', x + 20, ry + 6, 16, C.dim, lit);
    UI.segmented(cv, x + w - 20, ry, [['off', 'Off'], ['on', 'On'], ['test', 'Test']], s.hudOn, (v) => act.set('hudOn', v), 'hudon');
    ry += 56;
    cv.text('The next turn while a route runs', x + 20, ry + 6, 16, C.dim, lit);
    UI.toggle(cv, x + w - 20, ry, s.navTurn !== false, (v) => act.set('navTurn', v), 'hudnav');
}

function pagePosition(cv, f, st, act) {
    const s = st.settings, lw = UI.pw(760), hh = UI.hh();
    UI.card(cv, L, T, lw, hh, 'On the glass', { info: INFO.position });
    const bx = L + 20, by = T + 56, bw = lw - 40, bh = hh - 106, p = placeOf(s);
    PV.draw(cv, bx, by, bw, bh, Object.assign({}, f, { layout: s.hudLayout }), p);
    // the picture's frame, so its edge shows while it is moved
    const fw = bw * p.s, fh = fw * H.IH / H.IW;
    cv.strokeRoundRect(bx + bw * p.cx - fw / 2, by + bh * p.cy - fh / 2, fw, fh, 8, 1.5, UI.withAlpha(C.accent, 0.7));
    const x = L + lw + 14, w = R - x;
    UI.card(cv, x, T, w, hh, 'Position', { info: INFO.position });
    const rows = [['hudSize', 'Size', '%', 10], ['hudX', 'Left and right', 'px', 20], ['hudY', 'Up and down', 'px', 20]];
    rows.forEach((r, i) => {
        const ry = T + 92 + i * 64;
        cv.text(r[1], x + 20, ry + 6, 16, C.dim, lit);
        UI.stepper(cv, x + w - 20, ry, Number(s[r[0]]) || 0, { unit: r[2], decimals: 0, key: 'hud' + r[0], onMinus: () => act.nudge(r[0], -r[3]), onPlus: () => act.nudge(r[0], r[3]) });
    });
    UI.fitText(cv, 'Set Show on the HUD to Test to see the frame on the glass while you move it.', x + 20, T + 92 + 3 * 64 + 6, 14, C.sub || C.dim, lit, w - 40);
    UI.button(cv, x + 20, T + hh - 64, 'Back to the middle', act.recentre, { key: 'hudcentre' });
}

function head(cv, st, act) {
    UI.background(cv);
    UI.tabs(cv, TABS, st.tab, { onSelect: act.tab });
    UI.title(cv, TITLE, null, null, { clock: false });
    UI.header(cv, { status: st.status, statusColor: st.statusColor, demo: !!st.demo, onDemo: act.demoOff, onHelp: act.help, onSettings: act.settings });
}

const PAGES = [pageHud, pagePosition];
function draw(cv, f, st, t, act) {
    if (st.page === 'help') {
        UI.howToUse(cv, HELP_TOPICS, st.topic || 0, t, { title: TITLE, onSelect: act.topic, onBack: act.back, onSettings: act.settings });
    } else if (st.page === 'settings' && st.report && st.report.active()) {
        UI.reportPage(cv, st.report, t, { title: TITLE, onHelp: () => { st.report.close(); act.help(); } });
    } else if (st.page === 'settings') {
        UI.settingsPage(cv, APP_ROWS, st.settings, act.set, { title: TITLE, appLabel: 'HUD', onBack: act.back, onHelp: act.help,
            onReport: st.report ? () => st.report.open() : null, onLog: st.report ? () => st.report.openLog() : null });
    } else {
        head(cv, st, act);
        PAGES[st.tab || 0](cv, f, st, act);
    }
    UI.overlay(cv, t);
}

module.exports = { draw, TABS, TOPICS, APP_ROWS, INFO, DEFAULTS, LAYOUTS, TITLE, placeOf };
