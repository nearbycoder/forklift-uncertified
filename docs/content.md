# Add cargo, trucks and warehouses

Content lives in [`content/`](../content/) as plain data. A script checks it and turns it into Blood tables. After an edit:

```sh
npm run generate     # check the data and write the Blood tables
npm run compile      # rebuild web/shift.wasm
npm test
npm run dev
```

Saves and shared layouts refer to content by its place in the list. **Add new entries at the end, and never reorder.**

## Cargo: `content/cargo.json`

```json
{
  "name": "Four-Ever Wedding Cake",
  "description": "The couple met in the claims queue. Please let this be their last visit.",
  "family": "Wedding cakes",
  "kind": 2, "material": 6,
  "mass": 168, "width": 1.12, "height": 1.65, "depth": 1.12,
  "friction": 0.46, "fragility": 1.54, "offset": 0.05,
  "cost": 6800, "color": 16616622
}
```

| Field | Meaning | Range |
| --- | --- | --- |
| `kind` | Which 3D design to use. See [merchandise.md](merchandise.md). | 0–47 |
| `material` | What it's made of, for sound and breakage | 0–7 |
| `mass` | Kilograms | 12–2400 |
| `width`, `height`, `depth` | Meters | 0.55–2.35, 0.38–2.4, 0.55–1.6 |
| `friction` | Grip on the pallet | 0–10.23 |
| `fragility` | Impact speed that breaks it, in m/s. Lower is worse. | 1.3–6 |
| `offset` | How far the weight sits from the middle, in meters | up to a fifth of the width |
| `cost` | Dollars | 0 and up |
| `color` | RGB as one number | |

Names and descriptions must be unique. A new design needs a model in [`game/goods/`](../game/goods/).

## Trucks: `content/fleet.json`

Speeds are in m/s, masses in kilograms and heights in meters. `reach` is how far the forks extend, and 0 means they don't. `rank` and `price` decide when the garage sells it. The handling comes from this file. The bodywork and any special ability are Blood code in [`game/fleet/`](../game/fleet/) and [`game/haul/`](../game/haul/).

## Warehouses, shift types, staff and events: `content/dispatch.mjs`

A warehouse names its cargo, where to collect and drop it, what makes it awkward, and what stands in the way:

- `pickup` and `drop` are `[x, deck height, z]` in meters, measured from the middle of the floor. X stays within 13 and Z within 19.
- `mechanic` is one of `floor`, `load`, `unload`, `rack`, `store`, `final`, `orbit`, `barge`, `elevator`, `belt`, `ice`, `machines`, `move`, `gate`, `wet`, `bowling` or `slalom`.
- `aisles` are racks, as `[x, z, degrees]`.
- `fixtures` are `[type, x, z, width, travel, phase, degrees]`. The types are listed at the top of [`tools/plans.mjs`](../tools/plans.mjs).

A rack contract needs headroom for the cargo, and the generator says so if there isn't enough. Every new warehouse also needs a scripted run in [`tests/routes.mjs`](../tests/routes.mjs), which proves somebody can finish it.

## No code at all

Sandbox has a builder. Place racks, ramps and cargo, then share the layout as a code.
