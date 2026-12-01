# Lights

Lights plays with the car's own lights. Ambient: any colour on the ambient light, solid, breathing, a
rainbow or a colour wave, and how bright, on a see-through cabin you turn with a finger. Shows: light
shows over the outside lamps (high beam, cornering, fog, indicators, parking lights, brake, reverse,
rear fog) and the cabin's colour, on a turning 3D car: ready made ones in Flash, Party, Rear and
Strobe, and your own, edited beat by beat, each at the speed you set. Only while the car stands
still, for a show on private ground.

Out of the box everything is simulated: the drawing shows what would happen and nothing is sent.
Settings, Light control, Armed: from then on the app switches the car's lights through the body
controller the way a workshop tester does, and the car takes them back by itself when the app
stops.

The ambient light, the sequences and the flashes come from idrive7-apps' Ambient config (MIT; the
sequences from Paget96's Exterior Lights, PR #254). Not tried on a car as Lights yet.

![Lights working](../../docs/media/p96_lights/lights.gif)

| Page | Screenshot |
|---|---|
| Ambient | ![](../../docs/media/p96_lights/ambient.png) |
| Ambient, the car turned, door pockets red | ![](../../docs/media/p96_lights/ambient-turned.png) |
| Shows | ![](../../docs/media/p96_lights/party.png) |
| Edit a show | ![](../../docs/media/p96_lights/party-edit.png) |
| Outside | ![](../../docs/media/p96_lights/outside.png) |
| Read coding: reads only, every read kept in the app as a backup | ![](../../docs/media/p96_lights/coding.png) |
| The read as QR codes, to photograph and send | ![](../../docs/media/p96_lights/coding-qr.png) |
| How to use | ![](../../docs/media/p96_lights/help.png) |
| Settings | ![](../../docs/media/p96_lights/settings.png) |

## Reading the coding

Outside, **Read coding** reads the coding of the body controller and both headlight units with UDS
ReadDataByIdentifier only (their SVK, F101, and every record from 3000 to 3FFF that answers): nothing in the car
changes. Every read is kept in the app's folder (`coding/<time>.json`) and never overwritten or deleted: it is the
backup a change to the coding starts from, and an undo goes back to it. **Show as QR codes** puts the newest read on
the screen as codes to photograph; `python tools/coding_decode.py <photos> --out read.txt` joins them again.

