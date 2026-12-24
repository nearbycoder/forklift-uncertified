# Liability Logistics warehouse art

The [depot package](../game/depot/) draws the building, its lights, the scenes behind the windows, the racks and the trailers. The game places the movable models, creates their colliders, loads the shelves and runs the machinery on the playable floor.

## Building a shift

Create one kit per `bxr.World`. Its handles remain valid across `World.clear()`. The following example puts a single rack near the right wall and a trailer in front of door 02.

```blood
let kit = depot.Kit.new(mut w)
let site = 0u32
let hall = depot.build(mut w,kit,site,false)
let shelf = depot.rack(mut w,kit,site)
let truck = depot.trailer(mut w,kit,site)
w.set_pos(shelf,math.Vec3.new(12.1,0.0,-10.2))
w.set_rot(shelf,math.Quat.from_rotation_y(-std.f32.PI*0.5))
w.set_pos(truck,math.Vec3.new(0.0,0.0,-14.4))
```

Call `hall.animate(mut w,seconds,blackout)` before `World.finish`. Use the absolute simulation or replay clock in seconds. Holding the clock still pauses the motion. A backwards seek resets the accumulated outage time.

- `hall.root` starts at the identity transform. Hiding it with `w.set_shown(hall.root,false)` hides the entire building, including text. Despawning it removes every hall entity. The racks and trailers have separate roots, so remove them separately or clear the world between shifts.
- Each rack is one rigid assembly. Rotate its root for a collapse. Cargo belongs to the game and can fall independently.
- A stale hall ignores animation calls after teardown. Keep one active hall per world because lighting is global. Hiding a hall leaves the environment in place.
- Pass the same site ID to all three builders. Unknown IDs use the distribution center. Set the last argument of `build` to `true` for a night shift.

## Dimensions and clearance

All distances are in metres. The axes are right-handed, with +Y up and −Z toward the loading doors.

| Part | Placement and clearances |
| --- | --- |
| Hall | Floor at y = 0. Walls at x = ±14 and z = ±20. Roof at y = 10. |
| Docks | Shutters 01, 02 and 03 are centered at x = −8, 0 and +8 on z = −20. The upper numbers stay visible over trailers. |
| Play area | Solid trim extends at most 0.20 m inside each wall below y = 7.8. Guide paint is 5 mm above the floor. Dust, snow, sparks and light shafts are visual effects. |
| Side views | Four recessed displays sit behind the side walls at z = −16 and 0. The stairwell and dispatch office extend behind the +Z wall. These views have no walkable entrances. |
| Rack | Origin at ground center. Width 3.00, depth 1.45, height 6.45. Corner posts occupy 0.11 square at x = ±1.445 and z = ±0.670. The clear span between end frames is 2.78. |
| Rack decks | Tops at y = 2.10, 4.20 and 6.30. Each deck and its orange beam fit within the 0.13 m immediately below the top. Both loading faces remain open. |
| Trailer | Origin on the ground at the center of the rear edge. Open toward +Z. The deck spans x = ±1.55, z = −4 to 0 at y = 0.76. The ceiling starts at y = 4.00. |

## Lighting and movement

The daylight floor has warm oblique skylight patches, cooler overhead pools, worn concrete and darker edges. Night shifts and the aquarium, orbital deck, theatre, bowling alley, volcano lab and vault use a separate floor mesh lit by the indoor fixtures. Both meshes pass baked irradiance and wear to `SHADE_WORN`. Wall panels use vertex shading to darken corners and structural joints. Static soft contact patches sit beneath trailers and display cases. Moving shadows and any shadow-map pass belong to the game renderer. The floor requires that pass to cover `SHADE_WORN`.

The hall sets `w.env` on construction and power changes. It resets the single `w.env.lamp` each animation tick, so apply vehicle headlights **after** animating the hall. With headlights off, the lamp is normally inactive. During an outage it supplies a red emergency light near dock 02.

Power cuts dim the main fixtures, reduce the floor light and hold driven equipment at its current position. Restoring power resumes the fans, lifts and conveyors without jumping ahead. Fish, swaying leaves, loose pendants, suspended specimens, weather and battery signals keep moving during an outage. The orbital star fields remain visible.

## Site reference

The [contract list](../content/dispatch.mjs) and [warehouse signs](../game/depot/sites.blood) share the order below. Each location has an overhead marker visible above a full rack, a safety notice near the starting end and a view of its neighboring department.

| ID | Division | Visual cues |
| --- | --- | --- |
| 0 | Intake & Distribution | Roller conveyor, taped cartons and a traveling scan head |
| 1 | Cathode & Sons | Server towers, status lights and circuit traces |
| 2 | Pike Fine China | Turned cobalt porcelain, gilt rims and rotating plate motifs |
| 3 | Flatpack Annex | Drawer chest, upholstered chair and swinging lamp chain |
| 4 | Apex Motor Salon | Two sports coupe finishes, spinning wheel spokes and checkered flags |
| 5 | Till Debt Do Us Part | Three-tier cake, candle flames, flower arch and paired rings |
| 6 | Last Chance Groceries | Fruit crates, striped awning and swinging price cards |
| 7 | Museum of Near Misses | Two original framed works and a moving ring sculpture |
| 8 | Water Features Unlimited | Planted tanks, bubbles and fish passing over the skylights |
| 9 | Gate Delay International | Taxiing aircraft, tower beacon and sequenced runway lights |
| 10 | Tiptop Toy Works | Wind-up robot with a waving arm and alphabet blocks |
| 11 | Transparent Accounting | Glass furnace, blowpipe and hanging glass drops |
| 12 | Orbital Freight Deck | Solar satellite, ringed planet and stars beyond the roof and windows |
| 13 | Sublevel Zero | Floating specimens in lit containment columns and a moving scan line |
| 14 | The Floating Floor | Hydraulic lift demonstrators with alternating hazard plates |
| 15 | Mostly Automatic | Jointed picker, moving cartons and a wall of storage bins |
| 16 | Minus Twenty Logistics | Fish in ice, chiller fans, icicles and drifting snow |
| 17 | Growing Concerns | Palms, flowering pots and ten swaying overhead baskets |
| 18 | Standing Ovation Props | Draped stage, hanging crescent moon and illuminated stars |
| 19 | Dry Dock Thirteen | Container crane, tire fenders, harbor sunset and life rings |
| 20 | Split Decision Lanes | Turned pins, bowling ball, neon chevrons and lane boards |
| 21 | Lava Lamp Research | Caldera, glowing lava streams, temperature display and rising sparks |
| 22 | Top Floor Benefits | City view, executive desk, rotating globe and brass pendants |
| 23 | Liability Reserve | Vault wheel, locking bolts, safe-deposit boxes and bullion |

## Verification and budgets

Run these commands in the Linux workspace with Blood 0.0.19. Under WSL use a Linux filesystem for the workspace and fetched dependencies.

```sh
blood pkg fetch
blood check game/depot
blood lint game/depot
blood test game/depot --show-output
blood test game/depot --release
```

The kit registers 34 meshes, including an empty pivot, and 12 materials. All sites share these handles. The 24 halls together use 47 distinct mesh and material pairs, including signs and the empty pivot. The table shows peak counts reported by `World.finish` with a zero clip matrix, which includes geometry behind the camera. Counts in each column are independent maxima.

| Scene | Entities | Draws | Triangles |
| --- | ---: | ---: | ---: |
| Hall, all sites and both lighting modes | 1,938 | 28 | 66,666 |
| One rack | 54 | 4 | 916 |
| One trailer | 131 | 9 | 2,594 |
| Hall with 20 racks and three trailers | 3,411 | 30 | 92,768 |

The combined scene peaked at 3,326 drawable instances. The stereo test sampled 12 directions per site at two aisle positions, with a 64 mm eye separation and a 100° vertical field of view. Those 288 views peaked at 30 draws and 78,064 triangles with no dropped instances. The tests check heap allocations around animation and warmed frame submission, geometry clearance at five times in both lighting modes, mesh winding, shelf heights, the loading pocket, power transitions and cleanup.

A separate WebAssembly build was rendered with the project's WebGL shader sources through Mesa llvmpipe on Linux. The review covered the 24 display windows and driving views, plus close views of the racks, trailers, ceiling, dispatch end and power cuts. These measurements exclude gameplay cargo, vehicles, characters and interface panels. Quest 3 frame rate and headset comfort still require device testing.

