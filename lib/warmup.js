// SPDX-License-Identifier: GPL-3.0-only
// Copyright (c) 2026 Danijel Markov (Paget96). Paget96 Garage. See NOTICE.
'use strict';
/**
 * warmup.js - the one warm-up model of every Paget96 Garage app (Garage D34, owner 2026-12-01 21:07: "sve app moraju
 * biti umrezene ... one source of truth"): how warm the engine oil, the coolant and the gearbox are, the revs that
 * are safe now, how many minutes each part still needs, and what to do meanwhile. The HUD, Datalog, Health and Exhaust
 * all ask this file; none keeps numbers of its own, so no two apps ever show a different limit.
 *
 *   const W = require('./garage_warmup');
 *   W.state({ oil, coolant, gearbox, redline, fuel })      // -> { rpm, cold, by, parts: { oil: { f, warm }, ... } }
 *   W.tracker()                                            // feed(t, values) each second, eta() -> minutes per part
 *   W.ADVICE                                               // what to do while it warms (only safe things)
 *
 * The safe rev limit (after Redline's cold guard, idrive7-apps apps/redline): cold, the limit for the fuel (petrol
 * 4500, diesel 3000 rpm); it climbs with the oil from 30 °C to warm, and with the gearbox oil from 20 °C to warm; the
 * colder of the two holds it down. Warm: the redline. Temperatures in °C, revs in rpm.
 */

const WARM = { oil: 90, coolant: 80, gearbox: 60 };          // warm enough for full revs
const FROM = { oil: 30, coolant: 20, gearbox: 20 };          // where the climb to warm starts
const COLD_LIMIT = { petrol: 4500, diesel: 3000 };
const isNum = (x) => typeof x === 'number' && isFinite(x);
const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);

/** How far part `k` has come from cold (0) to warm (1) at temperature c, or null without a value. */
function warmth(k, c) { return isNum(c) ? clamp01((c - FROM[k]) / (WARM[k] - FROM[k])) : null; }

/**
 * The state now. v = { oil, coolant, gearbox (°C), redline (rpm, the engine's), fuel: 'petrol' | 'diesel' }.
 * Returns { rpm: the safe limit now (rounded to 50), cold: below the redline, by: 'oil' | 'gearbox' | null (what holds
 * it), known: false while no temperature is read (rpm is then the cold limit), parts: { oil | coolant | gearbox: { c, f (0..1), warm (bool) } }, warm: everything warm }.
 */
function state(v) {
    v = v || {};
    const redline = isNum(v.redline) ? v.redline : v.fuel === 'diesel' ? 4800 : 6500;
    const cold = Math.min(COLD_LIMIT[v.fuel === 'diesel' ? 'diesel' : 'petrol'], redline);
    const parts = {};
    ['oil', 'coolant', 'gearbox'].forEach((k) => {
        const f = warmth(k, v[k]);
        if (f != null) parts[k] = { c: v[k], f: f, warm: f >= 1 };
    });
    // the revs follow the oils (the engine's and the gearbox's); the coolant warms first and says nothing of the oil
    let f = 1, by = null;
    ['oil', 'gearbox'].forEach((k) => { if (parts[k] && parts[k].f < f) { f = parts[k].f; by = k; } });
    // no oil value at all: hold the cold limit until the coolant is warm, as the safe side
    if (!parts.oil && parts.coolant && parts.coolant.f < 1) { f = 0; by = 'coolant'; }
    // no temperature at all (the car not answering yet, or before the first reading): the cold limit, never the redline
    const known = Object.keys(parts).length > 0;
    if (!known) f = 0;
    const rpm = Math.round((cold + (redline - cold) * f) / 50) * 50;
    return { rpm: rpm, cold: rpm < redline, by: by, known: known, redline: redline, parts: parts,
        warm: Object.keys(parts).every((k) => parts[k].warm) && Object.keys(parts).length > 0 };
}

/**
 * Minutes until each part is warm, from how fast it warmed over the last two minutes. feed(t ms, { oil, coolant,
 * gearbox }) about once a second; eta() -> { oil: minutes or 0 (warm) or null (not warming yet), ... }.
 */
function tracker() {
    const hist = [];
    return {
        feed(t, v) {
            hist.push({ t: t, oil: v.oil, coolant: v.coolant, gearbox: v.gearbox });
            while (hist.length > 2 && t - hist[0].t > 120000) hist.shift();
        },
        eta() {
            const out = {};
            ['oil', 'coolant', 'gearbox'].forEach((k) => {
                const pts = hist.filter((h) => isNum(h[k]));
                if (!pts.length) return;
                const now = pts[pts.length - 1][k];
                if (now >= WARM[k]) { out[k] = 0; return; }
                const a = pts[0], b = pts[pts.length - 1], mins = (b.t - a.t) / 60000;
                const rate = mins > 0.5 ? (b[k] - a[k]) / mins : 0;          // °C a minute
                out[k] = rate > 0.2 ? Math.max(1, Math.round((WARM[k] - now) / rate)) : null;
            });
            return out;
        },
        reset() { hist.length = 0; },
    };
}

/** What to do while it warms: only what is safe for the engine, the gearbox and the people around. */
const ADVICE = [
    'Drive off gently once the engine runs smoothly: an engine warms faster and more evenly driven than idling.',
    'Stay under the limit shown until the oils are warm: the coolant warms first, the oil only later.',
    'No full throttle, no kick-down and no launch until everything is warm.',
    'Let the gearbox shift early and smoothly while its oil is cold.',
    'In the cold, clear the windows fully before you drive.',
];

module.exports = { state, tracker, warmth, ADVICE, WARM, FROM, COLD_LIMIT };
