# Forklift Uncertified vehicle art

The [fleet package](../game/fleet/fleet.blood) builds the trucks from procedural Blood XR meshes. It takes an absolute pose from the game. The game owns physics, input, the camera feed and lights that illuminate the environment. All graphics, including the FU monogram, Liability Logistics lettering and instrument markings, are generated in the package.

## Attach a truck

From a sibling game package, add this entry to its dependency list.

```blood
Dep { name: "fleet", source: .Path { path: "../fleet" } }
```

Create one kit per `bxr.World`. Keep each returned `Truck` in game state and animate that instance before `World.finish`.

```blood
let kit = fleet.Kit.new(mut w)
let truck = fleet.build(mut w, kit, fleet.Style {})
truck.animate(mut w, fleet.Pose {
    pos: math.Vec3.new(2.0, 0.0, -3.0)
    rot: math.Quat.IDENTITY
    lift: 0.24, tilt: 0.035, steer: 0.25, roll: 1.8
    speed: 1.12, time: 1.5, lights: true
})
```

`w.set_shown(truck.root, false)` hides the entire assembly. Set a uniform root scale with `w.set_scale(truck.root, math.Vec3.splat(factor))` for a miniature or enlarged display model. Animation preserves that scale. For a different build, call `w.despawn(truck.root)` and reuse the kit. Despawning recursively releases the components and invalidates the old handles. A new world needs its own kit.

## Style

`fleet.Style` is copyable. Its defaults select model 0, amber paint `0xffb719`, trim 0 in every category and right-hand levers. `paint` takes sRGB `0xRRGGBB` without an alpha byte. The kit shares the same finishes across every paint colour.

| ID | Vehicle | Identifying equipment |
| --- | --- | --- |
| 0 | Old Reliable | Strapped propane tank, repaired uprights, chipped paint, permanently lit left indicator |
| 1 | Pocket Current | Low roof, battery level bars, graphite fenders and mint light strips |
| 2 | Union Local 9T | Bolted mast armour, cooling grille, twin exhaust stacks and work lights |
| 3 | Upper Management | High mast, stabiliser rollers, roof truss and red clearance lamps |
| 4 | Lateral Hire | Side bed with nine transverse rollers, captive end stops and crab steering |
| 5 | Long Distance | Telescoping boom and pinned mast coupling opposite the display |
| 6 | Jack of One Trade | Short open mast, folded tiller and low-mounted headlamps |
| 7 | Micro Manager | Narrow track, wire aerial, exposed battery cells and retaining clips |
| 8 | Big Accountability | Wide running boards, access ladders, radiator cage and oversize stacks |
| 9 | Grievance Crusher | Wide tread, working trailing arms, roll cage and five spotlights |
| 10 | Exit Interview | Twin rocket pods, swept fins and two-stage exhaust plumes |
| 11 | Attractive Offer | Pulsing field coils, luminous blade edges and silver mast covers |
| 12 | Chairman’s Reserve | Leather seat, gold trim, whitewalls, two cupholders and a takeaway coffee |

| Field | 0 | 1 | 2 | 3 |
| --- | --- | --- | --- | --- |
| `wheels` | Body colour | Chrome spokes | Dark rims and traction trim | Gold swept spokes |
| `dash` | Charcoal and amber | Cream dials | Cyan instruments | Red and amber |
| `seat` | Graphite | Red | Blue | Saddle tan |
| `decal` | FU racing bars | Lightning bolt | Hazard stripes | Gold FU and pinstripes |

The executive edition uses leather, a wood-coloured fascia and gold accents with the selected trim. Set `left: true` to move both levers to the left, the monitor and lamp switch to the right, and the armrest or coffee console to the right. Speed stays on the left dial, lift on the right.

## Geometry and interaction

Dimensions are metres in the truck frame. The origin is the centre of the footprint at ground level. Forward is −Z, right is +X and up is +Y. Allow a nominal 1.38 × 2.12 m for the cab, with the rear at approximately +1.06 m. Wheels, equipment and the extended mast can overhang the cab.

| Part | Location or function |
| --- | --- |
| Nominal eye | `(0, 1.53, 0.20)`. The front of the guard is open. |
| Handwheel | `truck.wheel` is centred at `(0, 1.13, -0.32)`. Grip radius 0.205, tube radius 0.016. |
| Horn | The FU button faces local +Y on the wheel. Its face starts 0.049 above the hub and depresses 0.009. |
| Lift lever | `fleet.lever_position(left, 0, pose.raise)`. Neutral centre `(±0.395, 1.01, -0.17)`. |
| Tilt lever | `fleet.lever_position(left, 1, pose.pitch)`. Neutral centre `(±0.510, 1.01, -0.17)`. |
| Lamp switch | `fleet.light_position(left)` gives the centre of the illuminated pushbutton. |
| Mast | Pivot `(0, 0, -1 - reach)`, then local X rotation by `tilt` radians. Positive tilt leans back. |
| Forks | `truck.carriage` is the heel centre on the support plane. In that frame the blades are centred at X = ±0.335, span Z = 0 to −1.36, and measure 0.130 wide by 0.055 thick with a tapered underside. |
| Road wheels | Radius approximately 0.32, centres at Z = −0.72 and +0.70. Half track is 0.60, 0.44 on models 6–7 and 0.765 on models 8–9. |

`fleet.wheel_rotation()` returns the neutral wheel orientation, an X rotation of 0.65 radians. Its local XZ plane holds the rim. Steering adds a local Y rotation of `-2.20 * steer`. Positive lever X coordinates apply to the default hand layout. Each 0.236 m lever pivots about X by `0.36 * input` radians from a base at Y = 0.774. Use the helpers with the current smoothed inputs for hand targeting.

A point `(x, 0, z)` on the fork tops maps to the truck frame as `(0, 0, -1 - reach) + Rx(tilt) * (x, lift, z)`. The blades and their flush amber tip markers share this plane. Apply the truck scale, rotation and translation to obtain world coordinates. `w.world_pos(truck.carriage)` and `w.world_rot(truck.carriage)` give the moving frame directly.

## Pose inputs

`fleet.Pose` is copyable. The default is an upright truck at the origin with the forks at 0.093 m. All other channels start at zero or false.

- `pos` and `rot` place the root. `lift` is fork-top height in the tilted mast frame, `reach` is forward extension in metres, and `tilt` is in radians. These three channels follow the solver directly.
- `steer`, `raise` and `pitch` take −1 to +1. Positive steering turns the nose right and the rear tires left. `raise` and `pitch` move only the control levers.
- `roll` is accumulated wheel rotation in radians, positive for forward travel. `compression` moves the wheels up in metres, limited to ±0.08 or ±0.16 on model 9.
- `speed` is signed metres per second. The dash displays magnitude to 0.1 m/s and lift to 0.01 m. The direction telltales and white reversing lamps use a 0.05 m/s dead band.
- `time` is absolute seconds for the beacon, aerial, field coils and plumes. Supply replay time during a seek. `lights` controls emissive headlamps and the switch. `horn` depresses the button and brightens the beacon.
- Optional `crab` turns all four wheels together on model 4. Optional `firing` reveals the animated exhaust on model 10. The other models ignore these switches.

## Rear camera

The visible area of `truck.screen` is **0.256 × 0.144 m**. It is a 16∶9 quad with its normal along local +Z. In the monitor frame it covers X = ±0.128 and Y = ±0.072 at Z = 0. The bottom-left UV is `(0, 0)`. With `hand = left ? -1 : 1`, the centre in truck coordinates is `(-0.420 * hand, 1.320, -0.535)` and the orientation is `Ry(0.510 * hand) * Rx(-0.225)`.

The screen starts dark. Assign the host material once and remove the dark instance tint.

```blood
w.set_material(truck.screen, feed)
w.set_color(truck.screen, 0xffffffff)
```

Animation preserves the assigned material, tint and visibility. Hiding just the screen leaves its bezel and backing in place. The current web host uses a textured `SHADE_UNLIT` material with white colour and `params = (1, 1, 0, 0)` for its display-encoded rear framebuffer. The host shader mirrors U. The rear lens looks along +Z. Start the rear view just behind it at `(0, 1.85, 1.08)`, with heading reversed and pitch −0.27 radians.

## Verification and cost

Run from the workspace root with Blood 0.0.19.

```sh
blood pkg fetch
blood check game/fleet
blood test game/fleet --show-output
```

One kit registers **36 meshes** including the empty transform node and **6 materials**. The native test constructs each model with four coordinated trim sets, animates 32 frames per build, replays a pose and despawns the truck. It checks for zero warm-frame heap allocations, resource reuse, recursive cleanup and no dropped draws. Independent maxima across those builds are **592 entities, 43 draws and 47,446 triangles**. A single wide view of all 13 models with one additional host screen material used 50 draws for 6,351 visible instances. These are renderer submission counts for the test scene. Headset frame time depends on the full scene, rendering passes and hardware.

The geometry tests check triangle winding, normals, blade dimensions, moving surfaces, grip alignment, suspension and boom endpoints. The visibility test traces the actual mesh triangles from the nominal eye and both stereo offsets for every model and both hand layouts. It checks the screen and controls at neutral and full rear tilt, and both tip markers at the ground pose.
