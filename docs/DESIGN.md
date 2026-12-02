# Design: the Paget96 Garage look

Every Paget96 Garage app looks like this (owner, 2026-11-26 16:54 to 16:56: layout B, top tabs; later the same
day: scrolling tabs, the two buttons top right, round ends everywhere). The rule: "Every app interface
must be modern, never as plain as the upstream iDrive apps."

Reference, drawn as the target: ![Reference](design/ui-B-final.png)
(the first version without scrolling tabs and buttons: [ui-B-toptabs.png](design/ui-B-toptabs.png))

The same page drawn by `lib/ui.js` (`node tools/ui_demo.js`, the head unit's software path):
![lib/ui.js](design/ui-demo.png)

The other standard pieces, drawn the same way:

| Chart axes and card charts | Info popup |
|---|---|
| ![Charts](design/ui-demo-chart.png) | ![Info popup](design/ui-demo-popup.png) |
| **How to use** | **Settings** |
| ![How to use](design/ui-demo-help.png) | ![Settings](design/ui-demo-settings.png) |

## OS X look (D30)

Since 2026-12-01 every app follows BMW Operating System X as on the iX3 (the owner's mockup, made from frames of
the car's own screens). The look lives in `lib/ui.js`, so every app gets it; the rules:

- **Flat on the background.** `background()` is a deep blue gradient lit softly from above, darker at the edges.
  `card()`, `stat()`, `chart()`, `dualChart()` and `cylinders()` draw no framed tile any more: their label and (i)
  sit on the page, and a thin line (`C.line`) in the gap parts a card from the one left of it or above it
  (`edges()`). `setFlat(false)` gives the faint tile back for a page that needs it. `glass()` is a tile a little
  lighter than the page with small corners and no frame.
- **The side menu.** Every entry has an icon and a name (`drawIcon()`, the name picks the icon for apps that pass
  only names); the chosen one is light blue (`C.accent`, `#6fb3ff`) on a faint band that fades to the right
  (`listBand()`), with a thin line between the menu and the page.
- **Tabs.** `tabs()` and `textTabs()` draw plain words; the chosen one is light blue with `glowLine()` under it:
  a short accent line and a soft ellipse of light, which slides to a new tab.
- **Choices.** `optionField(cv, x, cy, options, value, onChange, o)` is the car's choice: a dark field
  (`C.field`, corners 3 px) of words, each with a thin line under it, the chosen one white with the glowing line.
  `segmented()` (Settings rows) draws the same, right aligned.
- **Sliders.** `slider(cv, x, cy, w, value, o)`: a thin "-", a thin line with ticks, a white knob with a glow, a
  "+" in a small square with a thin edge, the value in the accent. `stepper()` has the same "-" and square "+".
- **Lists.** `rowTile(cv, x, y, w, h, o)`: a slightly lighter tile (corners 4 px), an icon square on the left,
  the title and a grey line under it, a switch and a square button with a chevron on the right; `outline` for
  an "Add" tile. `squareButton()` is that button alone (also up and down for paging).
- **Values.** `valueBlock()` and `values()`: the name in grey with an icon, the number large in the thin font, the
  unit small and grey, thin lines between the values. `thin()` picks the thin font only where its atlas has
  every letter at that size.
- **The word behind.** `watermark(cv, word, x, y, size)`: the page's state in large faint capitals behind it.
- **Type and corners.** Labels in the regular font, numbers thin, corners 3 to 6 px; buttons have a thin edge.
- **Settings.** A list of sections on the left (`sectionList()`): the app's own rows (one section, or one per
  `row.group`), Display, Demo, Time and About (the maker, Send a report, the app's log); the chosen section's
  rows on the right, flat, paged with up and down when they do not fit. `settingsShow(name)` opens a section.
- **Popups and dialogs** fit what the screen shows (a zoomed app is narrower), in the page's blue with a thin
  edge and small corners.
- **Sport.** `setSport(true)` tints the page red and the chrome's accent light red, as the car does in Sport.
  Data colours never change (D14).
- **No climate bar.** The bottom of the screen is the app's. The car's status strip at the top stays as it is
  for now (T41).

## OS X, identical (owner, 2026-12-01 19:51: "sve identicno, boje, glow, animacije, koncept ceo")

From 52 photos of the car's own screens (kept privately in Paget96/Company, projects/garage/design/osx-reference,
with a table of what each shows). Where this section and the one above differ, this one wins.

- **Page.** A saturated blue: lighter top left (about #0c5596), deep at the bottom (#052244), a soft light band
  from the top right, and a fine perforated texture (a dot grid at low alpha) over all of it.
- **Text.** Titles and values white; every second line, explanation and value word in mint cyan (`C.sub`,
  about #4fd8d0), never grey. The chosen item (list row, tab, segment, tile) is light cyan (`C.accent`).
- **Tiles.** Bright translucent blue (`C.row`), corners 4 px, no frame, a little lighter at the top. Icon plain
  white on the left, title white, second line mint, and on the right a plain `>` (opens a page), an outward
  arrow (opens elsewhere) or an `i`. A tile that is on (a toggle tile, the active function) is lighter with cyan
  text. Two columns of wide tiles, section headings in mint above groups.
- **Side list.** Icon + name rows parted by thin lines; the chosen row cyan with a short cyan bar at its left;
  a thin scroll line at the list's right edge. The app's `<` and name above it.
- **Tabs.** Words across the top; the chosen one cyan with a glowing underline that slides.
- **Segment rows.** Joined boxes on one dark strip (ECO / COMFORT / SPORT; OFF / AUTO / lamp), each word with a
  thin line under it, the chosen one white with the glowing line. Icon segments the same.
- **Controls.** Pill toggles (cyan track and white knob when on, an outline when off); radio circles (a filled
  dot when chosen); sliders as a thin line with a white knob between boxed `-` and `+`, the value right in mint;
  dropdown rows (title white, value mint below, a small triangle right).
- **Popups.** The page behind blurred and dimmed; a flat lighter blue panel (`C.panel`), title top left, rows
  parted by thin lines, the close `x` outside the panel at its top left, a book icon for help at the top right.
  A smaller dialog (time picker, confirm) sits over a popup; its main button filled cyan, the other plain.
- **Buttons.** Main action filled light cyan with white text; others a tile blue box with white text.
- **Big words.** A page state in huge white bold (READY) with a mint line under it; a mode word as a huge faint
  watermark behind the page (COMFORT).
- **3D models.** Real shaded models, never line drawings: the car (front, rear, side, top view, cabin), seats,
  the cockpit. They stand on a glowing floor ellipse, lit cyan from below, and every one turns with a finger.
- **Status.** Good states in green icons (Check-Control OK), warnings amber, the lamp icons in the left strip
  green when on.
- **Motion.** Selections slide (bands, underlines), popups grow from 96 % with a fade, the car slides in over
  half the page with a slanted edge for a warning, values count to their new number.

## Layout (1600 x 520)

| Part | Where | Look |
|---|---|---|
| Background | whole page | vertical gradient (16,18,22) to (6,7,9) |
| App name | top left, x 28, caps centred at y 42 | bold 24, orange, soft orange glow |
| Clock | under the name, x 28, centred at y 70 (owner, 18:26) | bold 17, dim, HH:MM 24 h; each digit in a fixed slot, so a new minute moves nothing (`title()` draws it, `clock()` alone) |
| Tabs | glass bar x 270 to 1170, y 12, 56 high | pills; the selected one filled orange with a glow and dark text, the others dim. Many tabs scroll sideways: the ends fade out, round-ended arrows (left, right) show where there is more, position dots sit under the bar, the selected tab glides into view, and the iDrive knob goes through all tabs |
| Status pill | glass pill 130 x 44, left of the two buttons (x 1250) | a dot and LIVE (green), WAIT (grey) or, while Demo data is On, DEMO (amber, an amber ring; tapping it turns the demo off and the pill glides back to LIVE) |
| How to use, Settings | round glass buttons, r 30, flush right at the title's margin (28 px): Settings centred at x 1542, How to use at 1462; the Settings button's right edge is the content cards' right edge | "?" and a gear in the accent colour, no labels under them; on its own page a button is lit (filled, dark glyph). Both pages are mandatory in every app |
| Hero ring | left column, centre (200, 300), r 150 | dark track, orange arc with glow over 270 degrees, the number large in the middle, a unit line, an uppercase label below. Only where an app has one main number |
| Cards | right of the ring, 3 x 2, 386 x 200, 14 px apart | glass: white 6 % fill, 10 % outline, radius 22; uppercase dim label, big condensed number, small unit, a coloured one-line status, a sparkline on the right |

Status colours: green (70,210,130) ok, amber (255,186,70) warming, orange (255,128,40) accent, dim
(140,148,160) neutral, red bad, blue info. Text (236,240,245).

## lib/ui.js

Built on upstream's kit only (`canvas.js`, `record.js`, `gauges.js`), so it draws through the same
frame surface as every kit widget: the GPU renderer at 60 fps, or the software canvas.

| Call | Draws |
|---|---|
| `background(cv)` | the gradient |
| `title(cv, name)` | the app name with its glow, the clock under it (`{ clock: false }` leaves it out) |
| `tabs(cv, items, sel, { onSelect })` | the tab bar, scrolling when needed; returns the tab rects and adds a touch and knob target per tab. Draw it right after `background()` |
| `nextTab(sel, n, step)` | the next or previous tab, round the end (for an app that turns the knob itself) |
| `header(cv, { status, statusColor, onHelp, onSettings })` | status pill and the How to use and Settings buttons |
| `status(cv, label, note, color)` | LIVE / demo as plain text (a page without the header) |
| `demoBadge(cv, x, cy, on, onOff)` | the DEMO pill on a page without our header (a faded menu, the car's standard layout); tapping it turns the demo off |
| `demoOn(v)`, `demoValue(v)` | the Demo data setting read as on or off: only 'on' is on, never by itself |
| `bar(cv, x, y, w, h, frac, color, key)` | a progress bar with round ends; with a key the fill glides |
| `curve(cv, pts, width, color)` | a smoothed line with round caps and joins |
| `card(cv, x, y, w, h, label, { info, infoIcon })` | a glass card; with `info` a small (i) top right and the whole card opens the info popup (`infoIcon: true`: only the (i), for a card with rows or buttons of its own) |
| `stat(cv, x, y, w, h, { label, value, decimals, unit, sub, color, history, info, minSpan, seq, slots, every })` | a stat card: the number glides, the small chart is a strip under it with its range and time span |
| `ring(cv, cx, cy, r, { value, min, max, text, unit, label, color, scale, target, info })` | the hero ring: the arc and number glide; optional scale and target mark |
| `pill(cv, x, y, text, color, filled)` | a status pill |
| `chart(cv, x, y, w, h, series, { label, info, min, max, yTicks, yUnit, xLabels, legend, note, seq, slots, every, minSpan })` | a chart card with axes: round y numbers with the unit on the top one, x labels, a legend |
| `dualChart(cv, x, y, w, h, xs, left, right, { label, info, xTicks, xUnit, marks })` | a chart card with two y axes (a dyno sheet: power left, torque right), each axis in its series' colour, peak marks with labels |
| `button(cv, x, y, label, onPress, { filled })` | a pill button (glass, or filled for the main action); returns its width |
| `segmented(cv, right, cy, options, value, onChange)` | a segmented choice; the selected pill slides |
| `toggle(cv, right, cy, on, onChange)` | a switch; the knob slides |
| `stepper(cv, right, cy, value, { decimals, unit, onMinus, onPlus })` | minus, the value, plus |
| `infoPopup(cv, info, t)`, `openInfo(info)`, `closeInfo()`, `overlay(cv, t)` | the info popup (below) |
| `dialog(cv, d, t, { a })`, `dialogButton(cv, right, y, label, kind)` | a dialog over the page (confirm, pick, a result): a coloured label, heading, text, note, chips and buttons (`kind` `bad` red for what cannot be undone, `primary` accent); while it is open only its own buttons can be pressed. It fades and scales like the info popup |
| `howToUse(cv, topics, sel, t, opts)` | the whole How to use page (below) |
| `settingsPage(cv, appRows, values, onChange, opts)` | the whole Settings page (below); `DISPLAY_SETTINGS`, `DISPLAY_DEFAULTS` |
| `niceRange(lo, hi, n)`, `fmtTick(v, step)`, `wrap(cv, text, size, width)`, `anim(key, target, ms)`, `glide(key, v)` | helpers for new widgets |
| `spark`, `glass`, `glowRoundRect`, `glowArc`, `glowText` | the parts, for new widgets |

## Smooth motion at 60 fps

Owner, 2026-11-26 17:48: every chart, progress bar, ring, number change, popup, tab change and animation
is smooth at 60 fps. Nothing jumps.

- Numbers, rings and bars glide to a new value (the kit's spring, `gauges.smooth`). Pass `smooth: false`
  for a value that must show the exact sample.
- Live charts hold still while they fill (owner, 2026-11-26 20:16): give `seq`, the number of the newest
  sample, and `slots`, how many samples the width holds (a stat strip with `seq` holds 60). The time axis is
  fixed from the first frame: now at the right, 5 s of data sit at the right end, never stretched over the
  width. The line moves left continuously with the clock (`every`: ms per sample, measured when not given).
  The value axis starts round around the first values, never narrower than `minSpan` (per unit: about 6 C,
  10 hPa, 0.5 bar), only widens within the minute, and glides over 300 ms when it changes; its numbers are the
  range it goes to, so they change once, not every frame. A chart without `seq` glides its range the same way.
- Moving parts whose speed follows a value (gas dots, a turbo wheel) run on `UI.phase(key, rate)`: speed x time
  is added each frame and a new speed eases in over 300 ms, so a new value never makes them jump. Never draw a
  position as time x speed. `UI.flowRate(rpm)` and `UI.turboRate(rpm, boost)` give the speeds for engine speed
  (owner, 2026-11-26 20:17).
- The selected tab pill slides to the new tab; a segmented choice slides its pill; a switch slides its knob
  and fades its track.
- The info popup fades and scales in and out over about 200 ms.
- Motion is time based, so it looks the same at 15, 30 or 60 fps.

To keep 60 fps on the head unit, everything static is a cached layer, a frame records only what moves,
and the line drawing reuses its point buffers instead of making new arrays every frame. A new widget
follows the same rules.

## Every chart shows its values

Owner, 2026-11-26 17:33: axes with numbers and units on every chart.

- `chart()`: the y axis is rounded out to whole steps of 1, 2, 2.5 or 5 (`yTicks` is about how many), the
  numbers sit left of the grid and the top one carries the unit (`yUnit`, "3 bar"). `xLabels` are spread
  under the plot ("0 s" .. "12 s", "-10 min" .. "now"). Named series get a legend at the bottom or, with
  `legend: 'right'`, in a column on the right with an optional `note` under it.
- `stat()`: the small chart is a strip across the card under the value, with its top and bottom value on
  the left and "-60 s" and "now" under it (`spanLabel`, `nowLabel`). It never zooms in past `minSpan`
  (default 2) or 1 % of the value, so a tiny wobble does not look like a big swing.
- `ring()`: `scale: { step, decimals }` (or a list of values) draws ticks and numbers outside the arc;
  `target` marks a value across the track with a round-ended line.

## The (i) and the info popup

Owner, 2026-11-26 17:35: every card has a small (i) top right. Give a card, stat, chart or ring an `info`:

```js
const info = {
    label: 'Charge air', title: 'The air that goes into the engine',
    text: 'Where it is measured and how it works.\n\nWhy it matters.',   // paragraphs split by a blank line
    note: 'Normal: 10 to 25 °C above the outside air under load.',
    draw: (cv, x, y, w, h, t) => { /* the illustration; t in seconds, so it can animate */ },
};
UI.stat(cv, x, y, w, h, { label: 'Charge air', value: 38, unit: '°C', info: info });
// ... the rest of the page, then, last in the frame:
UI.overlay(cv, t);
```

The whole card is then a touch and knob target. Tapping it opens the popup: the page dimmed, a panel with
the illustration on the left and the label, heading, text and note on the right, a round X and a "Got it"
button, both of which close it. While it is open only those two can be pressed. `infoPopup(cv, info, t)`
draws it directly (fully open), for a preview or an app that keeps its own state. An app that keeps the
popup in its own state passes `onInfo` (a function) instead of `info`; `info.sections` (`[{ head, text }]`)
works in place of `text` and `info.art` in place of `draw`.

Every card in every app gets an `info`: the rule is an (i) on every card, and an (i) that opens nothing
would be a dead control, so the (i) is drawn exactly when there is something to open.

## How to use

`howToUse(cv, topics, sel, t, { title, onSelect, onBack, onSettings })` draws the whole page: a back pill
"How to use" in place of the tabs, the ? button lit, the topics on the left (numbered, the selected one
slides), the topic's illustration in the middle (`topic.draw(cv, x, y, w, h, t)`, animated) and its text
on the right, with a note in amber and, at the bottom, the credit line "Paget96 Garage by Danijel Markov
(Paget96)" that every copy keeps (NOTICE). `topics = [{ title, text, note, draw }]`.

## Settings

`settingsPage(cv, appRows, values, onChange, { title, appLabel, appIcon, sections, onBack, onHelp, onReport, onLog })`
draws the whole page as a list of sections and the chosen section's rows ("OS X look" above). With `onReport` a
"Send a report" button sits in About; it opens
`reportPage(cv, flow, t, opts)` (a `lib/report.js` Flow): what will be sent, line by line, then the QR code
(`lib/qr.js`, dark on white, whole pixels, quiet zone of 4 modules). Every app adds `UI.REPORT_TOPIC` to its
How to use topics.

**Standard layout** (Full screen off): the car's own title strip shows the app name and the car's clock above our
picture, so `title()` draws nothing and the tabs and back pill start at the page margin. Every app calls
`UI.attach(ctx)` in `start()`: it follows the setting, hands the kit each target of a Standard frame as a tab so
taps reach our buttons there, lets a finger swipe the tab bar where the kit runs the screen, and orders the
targets so a button on a card is pressed before the card (the kit presses the first target under a finger).

The Display card is the same in every app (owner, 2026-11-26 17:39), from `UI.DISPLAY_SETTINGS`. Demo data is Off or On, Off by
default, and nothing turns it on by itself (owner, 2026-11-26 20:20): while it is on, `UI.header({ demo: true, onDemo })` draws the
amber DEMO pill where LIVE sits and every card drawn after it carries a small amber DEMO top right; every app ends its How to use
with `UI.DEMO_TOPIC`.

| Key | Setting | Choices | Default |
|---|---|---|---|
| `renderer` | Renderer | GPU (`auto`) / Software | GPU |
| `fps` | Frame rate | Auto (60 touched or moving, else 30) / 15 / 30 / 60 fps | Auto |
| `layout` | Full screen | On (`full`) / Off (`standard`), the kit's own setting; not offered with Software | On |
| `followAmbient` | Follow ambient lighting | switch | on |
| `demo` | Demo data | Off / On (an old saved Auto reads as Off) | Off |
| `timeZone` | Time zone | Auto, a zone, or a UTC offset (a stepper through the list) | Auto |

**Times shown to the user go through `lib/cartime.js`** (`UI.T`, shipped as `garage_time.js`), never a raw
`new Date()`: the head unit keeps its system time in UTC, so a raw Date is an hour or more off the car's clock
(seen on the owner's car, 2026-11-26 20:12). `T.carTime(ms)` is a Date whose getters give the car's wall clock,
`T.fromCar()` turns such a value back into UTC ms, `T.hhmm(ms)` gives "20:12". Auto is the head unit's own zone
when it keeps one, else Central Europe with summer time; the EU and UK and the US summer time rules are worked
out in code. Each app calls `T.source(() => settings.get('timeZone'))` once. Stored timestamps stay UTC ms.

The entries have the shape upstream apps use for `"settings"` in `app.json` (`key`, `label`, `type`,
`default`, `options`), so an app copies them there, first, and adds its own after them. `hint` is the
line under the name on this page. App rows use the same shape: `type` `choice` (a segmented choice),
`bool` (a switch) or `number` (a stepper through `steps`, or `min`, `max`, `step`, with `unit` and
`decimals`). A missing value shows the default; every control calls `onChange(key, value)`.
`UI.DISPLAY_DEFAULTS` holds the defaults by key.

## Round ends everywhere

Owner, 2026-11-26: every progress bar, arc or ring end and every chart line has fully round ends.
Arcs use the kit's `{ round: true }`, bars are pills (radius h / 2), lines go through `curve()`:
Catmull-Rom smoothing, then `stroke()`, whose segments have round caps, so joins are round too. No
square ends anywhere.

`color` takes a status name (`ok`, `warm`, `accent`, `dim`, `bad`, `info`) or a `#hex`.

**Speed.** The renderer has no blur, so a glow is a halo of 8 stacked shapes with falling alpha.
Everything static (background, title, tab bar per selection, card glass and label, ring track and
label, chart grid) is a cached layer (`gauges.layer`), drawn into a texture once; a frame records only
numbers, sparklines and the ring's arc. `tools/ui_demo.js` reports the recording time of a frame
(about 0.3 ms on a PC for the reference page).

**In an app** the file ships as `garage_ui.js` beside `main.js` (`tools/build.py` copies it):
`const UI = require('./garage_ui');`. Node 8 only syntax.

A widget an app needs goes into `lib/ui.js` and this table, never into one app.

## Follow the ambient light (owner, D11)

The UI accent (the orange of tabs, ring, buttons, title) follows the colour of the car's FRONT
ambient light (the area around the dashboard), so the screen matches the cabin. Only `C.orange` /
`C.amber` change at run time. **The icons keep their own colours** (the OS X look of docs/ICONS.md).

Where the colour comes from, in order:

1. The front colour the Ambient config app saved (its `look` setting), if our apps can read it. (unsure:
   not checked yet whether one app can read another app's settings on the head unit)
2. The car's own colour: `ComfortFunctionIuK.statusAmbientLightInteriorColour` gives the slot (1 to 12)
   of BMW's menu; a table maps the slot to a colour. Which colour a slot is depends on the car, so the
   table is checked on a real car before it ships.
3. Orange.

Never read the light modules over LIN for this: the read holds the gateway for seconds, fights the
Ambient config app's writes, and hangs some body modules (upstream #197).

**Live, with the driving modes (owner, 17:18, D13).** The accent changes when the front colour
changes, also when the Ambient config app changes it for a driving mode: the car's own colour slot
signal changes with it, and for its own per-mode looks the app's saved `mode_<mode>` look is read for
the mode the car reports (`FES statusFESVehicleDynamicSwitchHMI`), if readable. The accent glides
to the new colour (about 0.5 s). Short overlays (turn glow, open door red, strobe, welcome) are
ignored so the UI does not blink.

**Only the chrome follows (owner, 17:19, D14).** `C.accent` is the chrome: title, selected tab, tab
arrows and dots, the button glyphs. Every chart, sparkline, ring, gauge, bar, pill and status text
keeps its fixed colour (`C.orange`, the status colours), because red means the limit or bad, amber
warm, green ok, and that must never change with the cabin light. When the accent becomes live, the
cached chrome layers must carry the accent in their cache key.

A colour too dark, too pale or too close to the status colours (green ok, amber warming) is adjusted
in lightness so text and charts stay readable. On by default, with a setting "Follow ambient lighting" to turn it off
(owner, 17:13). Every app has it on its Settings page.
