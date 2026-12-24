# Dispatch staff

The zero-based index in the [staff array](../content/dispatch.mjs) is the employee ID for both the portrait filename and the model. The [eight square SVGs](../web/staff/) have solid backgrounds and no external assets, fonts, scripts or lettering. Use the staff name as alt text when the portrait identifies a speaker. If the same name is already next to it, use an empty alt attribute.

| ID | Portrait | Role and signature gesture | Height at rest | Entities | Triangle ceiling |
| --- | --- | --- | ---: | ---: | ---: |
| 0 | [Mara Bell](../web/staff/0.svg) | The supervisor touches her headset while keeping her mug upright. | 1.755 m | 139 | 9,024 |
| 1 | [Len Parks](../web/staff/1.svg) | The safety inspector marks his report and raises the red pen. | 1.817 m | 140 | 8,208 |
| 2 | [Edna Pike](../web/staff/2.svg) | The veteran winks and gives a gloved thumbs-up, wrench in hand. | 1.716 m | 130 | 8,344 |
| 3 | [Cal Pivot](../web/staff/3.svg) | The productivity manager points out the rising bars on his tablet. | 1.826 m | 131 | 7,332 |
| 4 | [Drew Lane](../web/staff/4.svg) | The driver checks a watch and blows a bubble that shrinks in alarm. | 1.742 m | 132 | 8,140 |
| 5 | [Nico Quill](../web/staff/5.svg) | The intern raises a fragile parcel with both hands. | 1.747 m | 129 | 7,928 |
| 6 | [June Ledger](../web/staff/6.svg) | The accountant raises one finger as the receipt curls out of her calculator. | 1.738 m | 130 | 8,156 |
| 7 | [Lyle Profit](../web/staff/7.svg) | The chief executive gives a thumbs-up, straightens his tie and flashes a tooth. | 1.821 m | 109 | 6,692 |

## Put someone on the floor

Add `Dep { name: "crew", source: .Path { path: "../crew" } }` to the calling game package. Create one [kit](../game/crew/kit.blood) per world and reuse it for everyone, including after `World.clear()`.

```blood
let kit = crew.Kit.new(mut w)
let person = crew.build(mut w,kit,employee)
w.set_parent(person.root,.Some(desk))
w.set_pos(person.root,math.Vec3.new(0.0,-1.115,-0.20))
```

The example uses the local floor of the [dispatch booth](../game/shift/props.blood). For a free-standing person, leave out the parent call and set a world position. The root starts at the origin, midway between the shoes, with +Y up and the face toward +Z. A yaw of π turns the employee toward −Z. Unknown IDs select Mara.

Retain the returned `crew.Person` and call `person.animate(mut w,seconds,alarm,talking)` before `World.finish`. Pass absolute simulation or replay time in seconds. Repeating a time and inputs repeats the pose. The caller controls the rise and decay of `alarm`, which the rig clamps to 0–1. The `talking` flag drives the jaw and emphasizes gestures visually.

The feet stay planted while the spine breathes and recoils. Each arm bends at the elbow to reach a hand target. Nico's targets move together to keep both hands on the carton. Set visibility on the root to hide the entire employee. Despawning the root or its parent removes every part. Animation ignores a stale root. The crew adds no colliders and leaves pointer picking to the game.

## Clearances and cost

In the 150-pose sweep for each employee, the cast reached 0.49 m forward and 0.38 m behind the root. Edna's wrench swung farthest sideways, reaching 0.66 m. Allowing a 0.75 m radius gives the cast room to turn. The tallest sampled pose reached 1.872 m.

The [package tests](../game/crew/crew_tests.blood) measure the geometry uploaded to the renderer. The table includes every joint and hidden feature. The triangle ceilings count both open and closed expressions and use the larger circular eye meshes wherever a lowered lid can open. The complete kit uses three materials and 22 mesh/material combinations, including the empty pivot. Instance tint carries the palette.

Run these commands in sequence in a Blood 0.0.19 workspace with the vendored engine.

```sh
blood pkg fetch
blood check game/crew
blood test game/crew --show-output
```

The tests check surface winding, resource sharing, height, floor contact, both hand grips on the parcel, deterministic animation and teardown. A separate full-cast test passes all eight workers through the engine's frame writer and checks draw limits, dropped instances, pointer picking and warm-frame heap allocations.
