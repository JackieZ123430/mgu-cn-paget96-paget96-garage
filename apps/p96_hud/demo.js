// SPDX-License-Identifier: GPL-3.0-only
// Copyright (c) 2026 Danijel Markov (Paget96). Paget96 Garage. See NOTICE.
'use strict';
/** A demo drive for the HUD: pulls through the gears, a lap with its delta, a turn coming closer. Never from a car. */
function frameAt(tMs, rev) {
    const r = rev && rev.redline ? rev : { redline: 6500, max: 8000, shift: 6200 }, redline = r.redline, shift = r.shift, max = r.max;
    const pull = (tMs % 4200) / 4200, gear = 2 + Math.floor(tMs / 4200) % 4;
    const rpm = Math.round(2600 + (shift + 250 - 2600) * pull * pull * (3 - 2 * pull));
    const near = pull > 0.86;
    const left = 600 - Math.floor((tMs / 1000 * 14) % 560);
    return {
        gear: gear, rpm: rpm, speed: Math.round(rpm / 1000 * [0, 0, 14, 22, 30, 37, 44, 52][gear]), shift: shift, redline: redline, max: max, peak: Math.round(Math.max(rpm, shift - 200)),
        blink: Math.floor(tMs / 100) % 2 === 0,
        cue: { from: shift - 1500, at: shift, shift: near, limiter: false },
        readouts: [{ label: 'Oil', value: '104', unit: '°C' }, { label: 'Boost', value: (0.4 + 0.8 * pull).toFixed(1), unit: 'bar' },
            { label: 'Water', value: '92', unit: '°C' }, { label: 'Intake', value: '28', unit: '°C' }],
        lap: { name: 'Lap 4', time: '1:' + (40 + (tMs / 1000) % 20).toFixed(1).padStart(4, '0'), delta: Math.round((Math.sin(tMs / 3000) * 0.6) * 100) / 100 },
        turn: { dir: 'RIGHT', dist: String(left - left % 10), unit: 'm', road: 'Kralja Petra I', eta: '17:42' },
    };
}
module.exports = { frameAt };
