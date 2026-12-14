# Merry QR

A Christmas tree with a hidden QR code. From the side it's a decorated fir standing in the snow
with presents underneath. Tap it and the camera rises overhead, and the tree turns out to be a
real, scannable QR code. Built with [three.js](https://threejs.org) on Next.js.

Try it at [bubbbly.com/tree-qr](https://www.bubbbly.com/tree-qr).

## Run it

```bash
npm install && npm run dev
```

Then open http://localhost:9283.

| Do this | And this happens |
| --- | --- |
| Tap the tree | Fly up to the QR code, or back down to the tree |
| **Enter** in the link field | Fly up to the QR code |
| Drag the tree, or the **arrow keys** | Look around it |
| **Home** | Reset the view |
| **Copy link** | A link to this exact tree: message, ornaments, theme and light or dark mode |
| **Download QR** | A PNG of the code from straight above |

## How it works

**The symbol.** [`src/utils/qr.js`](src/utils/qr.js) drives the `qrcode` package's core encoder
directly and returns a plain matrix, a mask of the modules a scanner needs for geometry (finders,
timing lines, alignment and format info) and the finder squares on their own. Error correction is
fixed at `H`, and the version is never below 4, so even a one-word greeting has enough cells for a
full tree.

**The tree.** [`src/components/tree-qr/diorama.js`](src/components/tree-qr/diorama.js) uses one
world unit per QR module. Every dark module becomes a column of pine: sprays at several tier
heights, all rooted in that cell, so from above they land on the same module whatever tier they
belong to. Dark modules outside the fir's reach become low shrubs on the snow. The camera is
orthographic, so straight overhead there is no perspective to smear the grid. A seeded random
keeps the same arrangement when you switch theme.

**The needles.** [`src/components/tree-qr/evergreen.js`](src/components/tree-qr/evergreen.js)
builds every spray into a single mesh of vertex-coloured triangles, darker at the stem and bright
at the tips.

**The presents.** [`src/components/tree-qr/gifts.js`](src/components/tree-qr/gifts.js) puts a
wrapped gift on each of the three finder patterns, with a dark lid for the finder's centre. The
rest are fitted into open patches of snow, scored so they cover as few dark cells as possible and
never a reserved one.

**The trimmings.** Fairy lights only hang over light modules, and the gold foil that strings them
together stands on edge, so from above it can't draw a line across the code.
[`src/components/tree-qr/ornaments.js`](src/components/tree-qr/ornaments.js) hangs balls, stars or
candy canes from the tips of the tiers. They share the same hooks, so switching only swaps which
instances are shown, even mid-flight.

**The camera.** [`src/components/tree-qr/TreeScene.js`](src/components/tree-qr/TreeScene.js)
eases the camera from your viewing angle to straight down while it keeps the whole tree in frame,
then settles on the code with a white quiet zone around it. The download renders the same model
from the same overhead camera at a whole number of pixels per module, on white, whatever your
screen size.

Everything is drawn in the browser. A shared link keeps the message in the URL hash, which
browsers don't send to the server.

## Credit

Vibe-coded by **Ann Nguyen** ([@ann_nnng](https://x.com/ann_nnng)) with
[TypingMind](https://typingmind.com). If you use, remix, or learn from this, a link back
is enough. See the [collection README](../README.md).
