# Sound

There are 19 effects and no music. Seventeen were generated from a written prompt with OpenAI's audio generator, then trimmed, looped and levelled by [tools/sound.mjs](../tools/sound.mjs). None came from a sample library or a field recording.

The full-length takes are in [art/sound](../art/sound/) as lossless FLAC. Rebuild the game files with ffmpeg on your PATH:

```sh
node tools/sound.mjs
```

The script crossfades the end of each loop into its start, so the engine, pump and room tones repeat without a click. The same ffmpeg version gives identical MP3 files.

The trailer uses only these effects.

The other two are the sound of a load about to leave. [tools/rattle.mjs](../tools/rattle.mjs) cuts them from effects that were already here: `clink` from the tail of the breaking glass, `creak` from the pallet knock.

## How they are played

Every sound has a place in the warehouse and is heard from where the head is, so the engine is behind you, the pump is at the mast and a dropped crate is wherever it landed. Distance takes away level and treble. In a headset the room carries on when the engine is off.

The echo is a filter that `echo()` in [web/game/sound.mjs](../web/game/sound.mjs) works out from the size of the hall: one reflection for each wall, the floor and the roof, then a tail that loses its treble first. It's silent by itself and only colours the effects above.

## Prompts

Every prompt except the engine's began with: "Dry, convincing, original video game sound effect, isolated on an otherwise silent background with no music, no speech, no crowd."

| File | Used for | Prompt |
| --- | --- | --- |
| `motor` | Propane engine, looped | Isolated forklift sound for a game. Continuous close dry recording of a medium-sized warehouse forklift's slightly rough propane engine idling at a constant 950 RPM, with a soft mechanical rattle and rich low chug. Sound under the driver's seat. Keep timbre, loudness, RPM and noise floor constant from the first sample to the last for a seamless loop. No people, voices, music, beeps, horn or other sounds. |
| `motor2` | Electric trucks, idle and working, looped | Continuous whir of a battery-powered electric warehouse lift motor, a low smooth mechanical whir with subtle metallic whine under moderate load. Inside cabin perspective. Uniform pitch and loudness with same sound at both ends, seamless loop. |
| `electric` | Electric trucks under load, looped | Sustained quiet electric industrial forklift motor, high smooth inverter whir with a soft constant mechanical rotating hum, no pitch or volume changes, steady throughout for a loop. |
| `pump` | Hydraulics, looped | The close mechanical sound of a forklift moving a heavy hydraulic lift. A steady high hydraulic pump whine mixed with a hiss of pressurized fluid and a fine metal chain rattle. Even volume, no start or end action, suitable for a seamless loop. |
| `room` | Warehouse air, looped | Warehouse ambience in a very large empty bright distribution center, distant ventilation, subtle metallic rattles, a soft steady industrial air hum with the quiet sense of a cavernous space. Unobtrusive and even, seamless loop. |
| `reverse` | Reversing alarm, looped | A forklift's sharp electronic reversing caution beeper up close. Exactly four identical distinct crisp high beeps one per second with a brief decay into silence after each, no underlying engine. |
| `glass` | Glass and china breaking | One spectacular glassware disaster at 0.1s. A crate of crystal stemware falls on a hard concrete floor in a large warehouse. Sudden loud bright shattering smash then countless small glass fragments tinkling and skittering to a stop, tail decays to silence. |
| `rack` | Rack collapse | A massive steel storage rack of goods collapses. Violent heavy metallic crash immediately, then chaotic metal poles clanging, shelves clattering and heavy boxes thumping, rattles to rest, natural spacious indoor tail. |
| `wood` | Pallet knocks | Close isolated sharp thunk of a heavy wooden pallet hitting concrete at 0.05 seconds, small hollow secondary rattle of wood splintering, decay to quiet. |
| `spill` | Liquids | Sudden sloshing splash of a heavy bucket of water tipping over on concrete. Strong single liquid splat at start, splash and slosh, trailing droplets to silence. |
| `bell` | Deliveries | A single bright mechanical service counter desk bell struck once sharply at 0.05s, quick high ding with short natural decay. |
| `switch` | Dash switches | One loud, tactile mechanical plastic toggle switch click as a dashboard control snaps into place. Close, crisp attack and short release. |
| `jet` | Rocket truck | Short powerful rocket thruster ignition, a solid thump then constant rushing pressurized flame roar with a clean sudden shutoff. No background. |
| `horn` | Standard horn | A single comically nasal short honk of a small industrial vehicle's electric horn at 0.1s. Realistic, very close and loud. One honk lasting half a second, dry decay into silence. |
| `airhorn` | Horn option | A single deep compressed-air truck horn blast with a brief valve hiss at the end. One firm sustained authentic industrial truck honk of about seven tenths of a second. No tune. |
| `bike` | Horn option | A classic small bicycle bell double mechanical ring from a thumb lever, bright metallic click, then slight natural decay. One isolated bell. |
| `duck` | Horn option | A short comic squeak from a small yellow rubber bath duck being squeezed. One unmistakable nasal quack with a little wheezy release, less than one second. |

## Add or replace an effect

1. Put a mono or stereo FLAC in `art/sound`. Say in your pull request where it came from. It needs a licence that allows redistribution under this project's terms.
2. Add a row to `plan` in `tools/sound.mjs` and run it.
3. For a new name, add it to `files` in [web/game/sound.mjs](../web/game/sound.mjs) and play it where the event happens.
