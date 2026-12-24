# Cargo authoring

[The manifest](../content/cargo.json) has 288 shipments across 48 designs. The array index is the ID used by jobs and saved games. **Append rows and leave the existing order intact.** The first 24 IDs are the opening selections. ID 0 is the blue and gold antique amphora, insured for $2,700,000.

## Add a shipment

1. Copy a row with the right shape to the end of the array. Keep the manifest flat and give the new shipment its own name, description, color, price and handling values. The example below shows the existing first row.
2. Choose the shape with `kind` and the impact response with `material`. One can change without changing the other. For instance, a tank of water uses the liquid response.
3. Run `node tools/cargo.mjs` from the repository root with Node 22. Include the updated [inventory](../game/goods/inventory.blood) with the manifest. The script has no dependencies outside Node.
4. Run the checks below. Inspect both views before shipping, especially the silhouette from the cab, the top of any open container and the clearance between decals and the surface underneath.

```json
{
  "name": "Antique Glassware",
  "description": "The museum waived the deposit when it heard we had a forklift.",
  "family": "Antique glassware",
  "kind": 0,
  "mass": 86,
  "width": 1.02,
  "height": 1.1,
  "depth": 0.83,
  "friction": 0.42,
  "fragility": 1.48,
  "cost": 2700000,
  "offset": 0.04,
  "color": 1335011,
  "material": 1
}
```

| Field | Meaning |
| --- | --- |
| `name` | Unique display name. Keep it short enough for the cab screen. |
| `description` | Unique one-line delivery note. |
| `family` | Human-readable category for browsing and filtering. |
| `kind` | Integer design number from the table below. |
| `mass` | 12 to 2,400 kg in tenths of a kg. |
| `width`, `height`, `depth` | Full X, Y and Z dimensions in metres to two decimal places. Width accepts 0.55–2.35, height 0.38–2.40 and depth 0.55–1.60. Exclude the pallet. |
| `friction` | Coefficient in hundredths from 0 to 10.23. Higher values give more grip. |
| `fragility` | Approximate break speed in m/s from 1.30 to 6.00 in hundredths. Lower values break sooner. |
| `cost` | Insurance value in whole dollars, unsigned 32-bit. |
| `offset` | Signed lateral centre of mass in metres to two decimal places. Positive moves toward local +X. Its magnitude may reach 20% of the width. |
| `color` | Integer RGB swatch. Convert a six-digit hex code to decimal for JSON. For example, `0x145EE3` is `1335011`. |
| `material` | 0 cardboard, 1 glass, 2 china, 3 liquid, 4 rubber, 5 metal, 6 gel, 7 loose parts. |

### Designs

| Kind | Shape | Kind | Shape | Kind | Shape | Kind | Shape |
| ---: | --- | ---: | --- | ---: | --- | ---: | --- |
| 0 | Amphora | 12 | Gelatin | 24 | Vending machine | 36 | Ice cream cone |
| 1 | Television | 13 | Rubber ducks | 25 | Washing machine | 37 | Archery target |
| 2 | Wedding cake | 14 | Eggs | 26 | Bath | 38 | Longcase clock |
| 3 | Aquarium | 15 | Dominoes | 27 | Traffic signal | 39 | Robot arm |
| 4 | Porcelain | 16 | Experimental gauge | 28 | Trophy | 40 | Doughnuts |
| 5 | Chandelier | 17 | Inflatable mascot | 29 | Burger | 41 | Espresso machine |
| 6 | Glass sculpture | 18 | Dinosaur skeleton | 30 | Rocket | 42 | Snow globe |
| 7 | Mirror | 19 | Lab apparatus | 31 | Cactus | 43 | Drums |
| 8 | Sports car | 20 | Crated vase | 32 | Telescope | 44 | Tool chest |
| 9 | Champagne tower | 21 | Bowling balls | 33 | Arcade cabinet | 45 | Mushrooms |
| 10 | Stacking blocks | 22 | Cardboard box | 34 | Cable reel | 46 | Pressure tanks |
| 11 | Museum idol | 23 | Safety cone | 35 | Pencil | 47 | Wrapped gift |

## Use the Blood API

Add `Dep { name: "goods", source: .Path { path: "../goods" } }` to a sibling game package. Keep one kit for the lifetime of each world. The kit holds handles into that world and survives `w.clear()`.

```blood
let kit = goods.Kit.new(mut w)
let id = 0u32
let load = goods.spec(id)
let title = goods.name(id)
let root = goods.build(mut w, kit, id, true)
w.set_pos(root, math.Vec3.new(x, deck_y + load.height * 0.5, z))
```

- `goods.COUNT: u32` gives the number of entries. Both lookups and the builder use ID 0 for an out-of-range ID.
- `goods.spec(id: u32) -> goods.Spec` returns a copyable value. `kind`, `cost`, `color` and `material` are `u32`. `mass`, `width`, `height`, `depth`, `friction`, `fragility` and `offset` are `f32`.
- `goods.name(id: u32) -> str` returns the display name. The longer copy and category live in the JSON manifest. The Blood table uses five 32-bit words per row plus its display name.
- `goods.Kit.new(mut w: bxr.World) -> goods.Kit` creates the meshes and seven shared finishes once.
- `goods.build(mut w: bxr.World, kit: goods.Kit, id: u32, detail: bool) -> bxr.Entity` borrows the kit. Use `true` for handled goods and `false` for distant storage racks.

The empty root is at the exact centre of the item's volume, starts at the origin with unit scale and identity rotation, and faces +Z with +Y up. Each visible part is a direct child. Apply movement, tilt and squash to the root. Keep `offset` in the physics calculation. To hide or discard a load, call `w.set_shown(root, false)` or `w.despawn(root)`. The game owns the pallet, body and break effects.

## Add a shape

Implement a `Model` method in [the goods package](../game/goods/) and add its arm to the [kind dispatch](../game/goods/build.blood). Update the `kinds` bound in [the compiler](../tools/cargo.mjs), the coverage array in [catalog_tests.blood](../game/goods/catalog_tests.blood) and the design table above. Existing IDs keep their original style selection. Each block of 48 rows uses one of six accessory treatments, cycling after 288 rows.

In a recipe, X and Z span −0.5 to +0.5, and Y spans 0 at the support to 1 at the top. `put` takes a shared part, an RGB swatch, its centre and its full dimensions. `face` turns a round part toward +Z. `bar` stretches a part between two endpoints after scaling them to metres. Rotations happen in real space, so check both shallow and tall manifests. The renderer applies parent scale along each child's axes. It cannot represent shear.

Reuse [kit parts](../game/goods/kit.blood) and vary the per-instance tint. Each distinct mesh and material pair consumes a group. Transparent windows and globes have separate layers to keep each group together when sorted. The kit currently occupies 49 groups including the empty pivot. An all-cargo frame submits 48 draws. The limits are 50 groups and 20 materials per kit.

## Verify changes

```sh
node tools/cargo.mjs --check
blood pkg fetch
blood check game/goods
blood lint game/goods
blood test game/goods --show-output
```

Use the pinned Blood 0.0.19 toolchain. On Windows, run Blood on a Linux filesystem in WSL. For an isolated check, copy `engine/`, `workspace.blood`, `package.lock` and `game/goods/` with their relative paths intact into a fresh Linux directory. Let `blood pkg fetch` create its own cache there.

The compiler rejects invalid rows and stale output. The [geometry tests](../game/goods/geometry_tests.blood) inspect the actual vertex and index buffers for every shipment at both detail levels. They check normals, outward winding, centred bounds, parenting, visibility, recursive cleanup and draw counts. They also verify that the kit survives a world reset and that rendering and shipment changes allocate nothing once the world has enough capacity. The entity totals include the pivot.

| View | Entity limit | Triangle limit | Maximum measured entities | Maximum measured triangles |
| --- | ---: | ---: | ---: | ---: |
| Handled | <70 | <7,000 | 68 | 6,328 |
| Rack | <12 | <1,200 | 11 | 1,172 |

These are structural checks. Frame timing still depends on the hardware, the surrounding scene and the number of visible items.
