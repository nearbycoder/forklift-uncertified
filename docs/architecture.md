# Architecture

One Blood program is the game. It owns physics, rules, cameras, hands and the 3D scene. The page gives it a frame of input and draws the frame it returns. They share fixed regions of WebAssembly memory, with no serialization.

```
input.mjs, xr/input.js  ->  shared memory  ->  game/shift  ->  shared memory  ->  gl/renderer.js
                                                   |
                       haul, jobs, fleet, depot, goods, crew, and the engine
```

## The Blood side

| Package | Job |
| --- | --- |
| `game/haul` | Loads, racks, breakage, trucks and replay tape. No graphics. |
| `game/jobs` | Contracts, scoring, events and shift types. No graphics. |
| `game/fleet`, `depot`, `goods`, `crew` | Models for trucks, warehouses, cargo and people |
| `game/shift` | Puts it together, once per frame |
| `engine/` | Blood XR: math, physics, fluid, geometry, tracked hands and locomotion |

Inside `game/shift`:

| File | Job |
| --- | --- |
| `operator.blood` | Turns two tracked hands into wheel, lever, key and button movements |
| `hands.blood`, `cabin.blood` | The gloves, and the fixtures they grab |
| `tray.blood` | Job tickets, the notice board and the time clock |
| `lesson.blood` | Orientation's steps, in order, and what completes each one |
| `boots.blood` | Climbing out, walking, carrying, throwing and fitting the seat |
| `sense.blood` | What the controllers make you feel, where your ears are, and the things that swing in the cab |
| `staff.blood` | The colleague at the desk: where they look, waves, high fives and the bell |
| `nerve.blood` | How close the load is to leaving, and what the driver, the controllers and the colleague do about it |
| `wreck.blood` | What breakage looks like: parts, shards, dust, sparks, confetti and price tags |
| `tempo.blood` | Slow motion |
| `bridge.blood` | Telemetry for the page |

## The page

| File | Job |
| --- | --- |
| `web/game/app.mjs` | Starts, settles and saves shifts |
| `web/game/simulation.mjs` | Names for the shared memory and commands |
| `web/game/cabin.mjs` | Draws the tickets, boards and plates, and acts on the ticket that was punched |
| `web/game/coach.mjs` | Orientation's words, for each kind of input |
| `web/game/desk.mjs`, `hud.mjs` | The desktop and phone interface |
| `web/host/` | WebGL 2 renderer and WebXR session |

## Things to know before a change

- **There is no headset menu.** A new choice in VR is a ticket, a control or a place to walk to.
- **Sunlight through the roof is arithmetic,** not a shadow map. `daylight()` in `web/host/gl/shaders.js` finds where the sun's ray to a point crossed the roof and whether there was a pane there. The panes come from `env.glass` in `hall.blood` and have to match the ones that are modeled.
- **Haptics go through `Game.buzz`,** never straight to the controller, so a knock isn't cut short by the engine's hum.
- **What `wreck.blood` draws never pushes on anything.** The physics has its own fragments. That's why a replay can throw the parts again.
- **A physics step is always 1/90 of a second.** Slow motion spaces the steps out, and `Game.state` draws the truck between them. Ask `Game.truth` for where it really is.
- **Units** are meters, kilograms and seconds. Forward is −Z. The cab's origin is on the floor.
- **The replay is a recording of poses,** so it shows what happened, not a second simulation of it.
- **The same seed and the same input play out the same way.** The route tests depend on it.
- **The compiled `web/shift.wasm` is committed,** so nobody needs Blood to work on the page.
