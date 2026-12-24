# Forklift Uncertified key art

The scripts build a self-contained Blender scene from geometry, shaders, and lights. The truck is Old Reliable. A hard-hatted bath duck pilots it through a warehouse with a slipping pallet and a three-tier wedding cake. All models, packaging marks, materials, and flying debris are generated locally. No external models, textures, fonts, or online services are needed for rendering.

## Files

| Output | Dimensions | Framing |
| --- | --- | --- |
| `web/media/hero.webp` | 3000 × 1440 | The left 41% stays dark for site copy. |
| `web/media/hero-mobile.webp` | 1440 × 1440 | Square frame with the full load, forks, driver, and airborne props. |
| `web/media/cover.webp` | 1920 × 1080 | Bright, centered 16:9 frame without the copy treatment. |

## Rebuild

Use Blender 4.5 LTS and a Python 3.12 environment with the packages from `requirements.txt`. The packaged Blender Python handles scene construction. The separate Python environment handles compositing and WebP encoding.

These commands run from the repository root. The examples use PowerShell and a portable Blender archive unpacked under `.local/keyart`. Pass `--blender` with an executable path to use another location.

```powershell
uv venv .local/keyart/py --python 3.12
uv pip install --python .local/keyart/py/Scripts/python.exe -r art/keyart/requirements.txt
$python = '.local/keyart/py/Scripts/python.exe'
& $python art/keyart/render.py
```

The default run writes smaller PNG proofs to the ignored `.local/keyart` directory. Choose a mode for additional output.

```powershell
# Save the complete editable scene and a reference frame under .local/keyart.
& $python art/keyart/render.py --scene

# Render the full plates and replace the three web images.
& $python art/keyart/render.py --deliver

# Regrade an existing pair after editing finish.py.
& $python art/keyart/render.py --deliver --finish-only
```

The build uses Cycles and selects an available GPU, preferring OptiX. Pass `--cpu` to force CPU rendering. The final preset uses two 6000 × 2880, 16-bit PNG plates and up to 256 adaptive samples per pixel. Both plates retain the complete lighting setup, including reflections and cast shadows. The extra image area accommodates the square and 16:9 crops.

## Art direction

- `kit.py` provides parametric solids, curves, material nodes, and lights.
- `vehicle.py` and `mechanics.py` build the chassis, mast, tyres, controls, and lamps.
- `toys.py`, `cargo.py`, and `freight.py` build the driver, ducks, cone, cake, and load.
- `warehouse.py` builds the racks, trusses, loading dock, floor, and volumetric lighting.
- `impact.py` places the animated scraps, shards, and dust in camera space.
- `build.py` controls the camera, lighting layers, shutter, and rendering. Frame 2 is the exposure center for the still.
- `finish.py` grades the two plates, adds light scatter and lens bloom, and frames the three outputs.

The underlying frame uses normalized coordinates relative to the wide hero. If the camera moves, update the lamp bloom positions and crop centers in `finish.py` to match.

