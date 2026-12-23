# What's left

| Task | Why |
|---|---|
| Try it on more real phones: an iPhone, and Safari | It has run on a Pixel 5. Every other check was on a computer without a graphics card |
| A real screen reader | The accessibility rules find nothing, but nobody has listened to it yet |
| Measure on a phone what the round trees, martins, trailer and outhouse cost | Without a graphics card, leaving them out altogether saved nothing ([measurements.md](measurements.md)), so they were left as they are |

## Known

- `tools/slim.mjs` has not been tried on a farm baked after `card_hay.py`: it knows a bale by having over 300 triangles, and the newer
  ones have about 170.
- `naji.glb` carries his straps and the hat's fur from `tools/clothes.mjs`, which the Blender file doesn't have.

## Ideas

- A short message for each person, on their own link.
- `make_card.sh` in Blender's folder could run `tools/slim.mjs` itself, so a new bake can't skip it.
