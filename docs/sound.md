# Sound

There are 22 effects, five radio calls and one original instrumental. The browser fetches the 28 MP3s after a gesture. The files total 1,116,152 bytes. The build uses local paths throughout and needs no sound service at runtime.

## Loading Dock Shuffle

The 38.4-second [instrumental](../web/music/loading-dock.mp3) is a sixteen-bar loop at 100 BPM. Both Sound takes used the same four-bar brief of Dm7, G9, B♭maj7 and Am7. Fingered bass leaves spaces for short, muted guitar chords. The percussion brief called for a cardboard kick, brushed pallet slaps and a socket wrench. The last four bars leave more room for the bass. The stereo mix uses a short crossfade into the downbeat and gapless MP3 encoding at 96 kb/s.

The music starts with the shift, or with the key in VR. Orientation borrows the quiet warehouse and keeps both the music and the training calls. It drops under speech, the reversing alarm, the horn and an unsteady load. Pausing and watching a replay stop the music and save its place. A new shift starts the track afresh. ASMR has neither speech nor music.

## Dispatch

One adult VoiceCaster catalog voice reads the original lines. The direction was to speak to one driver, give each instruction a clean ending and let the surprise at a dent-free delivery come through quietly. The five clips were cut from one dry Sound take, filtered for radio clarity and encoded as mono MP3s at 48 kb/s. The source recordings and continuation files are kept out of the site and repository.

| Line | When it can play |
| --- | --- |
| [Forks in. Lift slowly.](../web/radio/lift.mp3) | The first pickup reaches the lift step. Orientation waits for the lift lesson. |
| [Fragile load. Easy on the turns.](../web/radio/fragile.mp3) | A shipment with a fracture speed of 2 m/s or less is on the forks with room to travel. |
| [Handoff confirmed.](../web/radio/handoff.mp3) | The co-op judge accepts the first leg. |
| [No dents. That’s new.](../web/radio/dents.mp3) | A clean signature with another pallet still to go. |
| [Clean delivery.](../web/radio/clean.mp3) | The final signature with no claims, damage or penalty. |

[Radio](../web/game/radio.mjs) gives each line at most once per shift. Caption timing leaves space between calls. The game never queues a missed call for a late download. A warning or reverse manoeuvre can cut short a pickup tip. The written cue appears below the order on a screen or on the dispatch terminal in VR, with the clock and driving directions still visible.

## Working the mast

Sound generated one isolated Foley take with silence between the three actions. These mono 64 kb/s files play in the warehouse alongside the original pump, engine and cargo sounds.

| File | Source interval | Direction and trigger |
| --- | --- | --- |
| [forks](../web/sfx/forks.mp3) | 0.706–1.560 s | Steel tines scraping under hardwood, once when the truck slides into position. |
| [tilt](../web/sfx/tilt.mp3) | 4.270–7.870 s | Oil rushing through a valve, crossfaded over 250 ms. The red lever controls level and pitch. |
| [secured](../web/sfx/secured.mp3) | 10.635–11.760 s | A wooden load settling and a double metal click when the simulation confirms the pallet has lifted. |

## Earlier effects

Seventeen were generated from a written prompt with OpenAI's audio generator, then trimmed, looped and levelled by [tools/sound.mjs](../tools/sound.mjs).

The full-length takes for those seventeen are in [art/sound](../art/sound/) as lossless FLAC. Rebuild those files with ffmpeg on your PATH.

```sh
node tools/sound.mjs
```

The script crossfades the end of each loop into its start, so the engine, pump and room tones repeat without a click. The same ffmpeg version gives identical MP3 files.

The trailer uses only these effects.

The other two are the sound of a load about to leave. [tools/rattle.mjs](../tools/rattle.mjs) cuts them from effects that were already here: `clink` from the tail of the breaking glass, `creak` from the pallet knock.

## How they are played

The engine is behind you, the pump is at the mast and a dropped crate is wherever it landed. Distance takes away level and treble. In a headset the room carries on when the engine is off. The reversing alarm uses directional headphone audio in VR and equal-power panning on screens to keep it clear on a mono phone speaker. One of the eighteen one-shot slots stays available for the horn during a collapse.

The echo is a filter that `echo()` in [web/game/sound.mjs](../web/game/sound.mjs) works out from the size of the hall: one reflection for each wall, the floor and the roof, then a tail that loses its treble first. It's silent by itself and only colours the effects above.

## Checking the mix

Run `node --test tests/sound.test.mjs tests/browser/audio.test.mjs` with Chrome installed. The tests check the manifest and every shipment, decode the MP3s, measure the output after the master control and exercise the desk, touch screen and emulated headset. The bank takes less than 30 MiB of decoded samples at 48 kHz.

Once decoded, the sounds stay available for the life of the page. If a file fails, the game keeps running and retries that file when the browser comes back online. Starting a new page still needs the site or a local copy.

## Prompts for the original seventeen effects

The following direction preceded every prompt except the engine's. "Dry, convincing, original video game sound effect, isolated on an otherwise silent background with no music, no speech, no crowd."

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
3. For a new name, add it to `effects` in [web/game/sound.mjs](../web/game/sound.mjs), play it where the event happens and check the manifest and mix tests.
