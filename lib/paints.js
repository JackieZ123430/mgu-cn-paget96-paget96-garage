// SPDX-License-Identifier: GPL-3.0-only
// Copyright (c) 2026 Danijel Markov (Paget96). Paget96 Garage. See NOTICE.
'use strict';
/**
 * The car's paint for the 3D car (owner 2026-12-01 23:51): the BMW paint codes of the iDrive 7 and 8 years, every
 * model, not one car's list. The code is on the sticker in the driver's door pillar or under the bonnet. The colour
 * beside each is what the picture is tinted with (the render's light and shine stay), close to the paint, not a
 * measured match. "Theme colour" paints the car in the theme's accent as before.
 *
 *   PAINTS: [[code, name, [r, g, b]]]    rgbOf(code) -> [r, g, b] | null    ROW: the Settings row (Display)
 */
const PAINTS = [
    ['300', 'Alpine White', [236, 238, 236]],
    ['A96', 'Mineral White', [214, 217, 216]],
    ['A83', 'Glacier Silver', [188, 192, 196]],
    ['C4P', 'Brooklyn Grey', [128, 132, 132]],
    ['C4W', 'Skyscraper Grey', [84, 90, 98]],
    ['C36', 'Dravit Grey', [96, 92, 84]],
    ['C4A', 'Oxide Grey', [74, 78, 82]],
    ['B39', 'Mineral Grey', [86, 90, 94]],
    ['A90', 'Sophisto Grey', [60, 64, 68]],
    ['C3N', 'Storm Bay', [58, 66, 74]],
    ['668', 'Jet Black', [12, 12, 12]],
    ['475', 'Black Sapphire', [20, 22, 26]],
    ['416', 'Carbon Black', [18, 24, 38]],
    ['C31', 'Portimao Blue', [28, 84, 176]],
    ['C1M', 'Phytonic Blue', [26, 52, 100]],
    ['C10', 'Mediterranean Blue', [26, 62, 116]],
    ['B45', 'Estoril Blue', [20, 76, 164]],
    ['C1K', 'Marina Bay Blue', [22, 70, 150]],
    ['B68', 'Yas Marina Blue', [60, 150, 200]],
    ['C4F', 'Arctic Race Blue', [110, 150, 180]],
    ['C3Z', 'Tanzanite Blue II', [22, 30, 64]],
    ['A75', 'Melbourne Red', [132, 18, 24]],
    ['C1X', 'Sunset Orange', [204, 84, 22]],
    ['C4E', 'Sanremo Green', [20, 72, 52]],
    ['C4G', 'Isle of Man Green', [6, 92, 64]],
];
const BY = {};
PAINTS.forEach((p) => { BY[p[0]] = p; });
const rgbOf = (code) => (BY[code] ? BY[code][2].slice() : null);
const ROW = { key: 'carColour', label: 'Car colour', type: 'choice', list: true, default: 'theme',
    options: [['theme', 'Theme colour']].concat(PAINTS.map((p) => [p[0], p[0] + ' ' + p[1]])),
    hint: 'The 3D car in your paint: the code is in the driver\'s door pillar' };

module.exports = { PAINTS, rgbOf, ROW };
