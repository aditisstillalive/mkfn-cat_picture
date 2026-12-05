# mkfn-cat_picture

[![bounty](https://make.fun/badge/u-mfnakmal-cutest-cat-photo-contest-a8f65d39.svg)](https://make.fun/bounty/u-mfnakmal-cutest-cat-photo-contest-a8f65d39)
[![rank](https://make.fun/badge/u-mfnakmal-cutest-cat-photo-contest-a8f65d39/aditisstillalive/mkfn-cat_picture/rank.svg)](https://make.fun/bounty/u-mfnakmal-cutest-cat-photo-contest-a8f65d39)
[![reward](https://make.fun/badge/u-mfnakmal-cutest-cat-photo-contest-a8f65d39/aditisstillalive/mkfn-cat_picture/reward.svg)](https://make.fun/bounty/u-mfnakmal-cutest-cat-photo-contest-a8f65d39)

Entry for the make.fun bounty **Cutest Cat Photo Contest**: an original illustration of a ginger kitten, drawn entirely in code.

A kitten peeks over the rim of a wicker basket, holding a pink ball of yarn on the rim while its loose strand trails down the basket, the tip of its tongue out. Warm window light from the upper left.

- `main.ts` composes the picture and writes `/output/entry.png` (1024×1024 PNG, under 1 MiB).
- `art/raster.ts` is a small signed-distance-field rasterizer (anti-aliased shapes, smooth unions, feathered glows) written for this entry.
- `art/png.ts` encodes the PNG with `node:zlib`. No other dependencies, no network, no image assets.

```sh
node main.ts                     # writes /output/entry.png
OUTPUT_DIR=./out node main.ts    # writes ./out/entry.png for a local look
```

License: MIT.
