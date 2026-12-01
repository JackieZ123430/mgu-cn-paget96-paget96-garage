# Icons

Every Paget96 Garage icon uses one template, so the apps read as one family. Since 2026-12-01 it is the look of
BMW Operating System X, like the apps (owner, 2026-12-01 14:51: "moras i ikonice u stilu OS X bmw"; D31 in the
company's Garage decisions; before that, set "T1" of 2026-11-26: orange, deep orange and graphite on the diagonal).
The car in the garage is the brand mark. No other style, and always the iDrive 7 rounded square, never round
(owner, 2026-11-26 19:27). BMW's M colours are never used.

![Sample](icons/sample.png)

## The template

| Part | Value |
|---|---|
| Size | 140 x 140 px tile, drawn at 4x (560 px) and scaled down with Lanczos; the icon fills 84 % of it, centred, so the HMI focus frame shows round it (owner, 20:59); at most 128 KiB |
| Shape | the iDrive 7 rounded square, corner radius 23.5 % of the side |
| Background | the apps' page: deep blue from the top (23,66,124) to the bottom (5,12,28), with a wide soft light (90,150,230) from above the top edge, as every page is lit |
| Glyph | white lines (250,250,252), line weight 5 % of the side in every icon |
| Details | the apps' light blue accent (111,179,255): the needle, the beat, the flap, the star, the car, with a soft glow of the same blue under them, like the glow under a chosen tab |
| Size of the glyph | the same in every icon: its box has the area of a square 58 % of the side, no side over 68 % (owner, 19:29: "sve ikonice moraju da budu srazmerne") |
| Shadow | the glyph's shape blurred by 2 %, black, 45 %, moved 0.8 % right and 2 % down |
| Light | white from the top edge at alpha 20, fading out by the middle; a thin white edge at 25 % |

The numbers live in `tools/make_icon.py` (constants at the top); this table only describes them.

## Making one

```
python tools/make_icon.py <glyph> apps/<id>/icon.png
python tools/make_icon.py --mask glyph.png apps/<id>/icon.png    # a white-on-transparent glyph drawing
python tools/make_icon.py --sheet docs/icons/sample.png          # the sample sheet
```

A new app adds its glyph to `GLYPHS` in `tools/make_icon.py`: white line art with one or two details in the
detail colour, nothing from BMW. The README banner (`tools/make_banner.py`) and the social preview
(`tools/make_social_preview.py`) use the same look. Icons are committed PNGs, so Pillow is needed only on the developer's PC.
