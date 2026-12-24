# Testing and performance

| Command | What it checks |
| --- | --- |
| `npm test` | Saves, pay, content, simulation and input mapping. Takes seconds. |
| `node --test tests/routes.mjs` | All 24 contracts and every shift type can be finished by driving |
| `npm run test:blood` | Physics, fluid, rules and models. Needs Blood. |
| `npm run test:browser` | The website, desktop play, phone layout and VR in real Chrome |

Set `CHROME_BIN` if Chrome isn't found. For the website and desktop tests, `DIST=1` uses the built site and `ORIGIN=https://…` a published copy.

On a machine without a graphics chip, set `SOFTWARE_GL=1`. Chrome then draws on the processor, and the tests draw one frame every two seconds so the game keeps up. CI runs this way.

## VR

[`tests/browser/headset.mjs`](../tests/browser/headset.mjs) is a person in Meta's [IWER](https://github.com/meta-quest/immersive-web-emulation-runtime) emulator. It moves a head and hands through the cab. The tests cover all of Orientation with controllers and the first steps with bare hands, then seat fitting, walking, teleporting, throwing, tickets, two-handed carrying, controller vibration and the colleague at the desk. Losing a load and pulling the cord for another is done right-handed, left-handed and with bare hands. The yard tests run in both hand layouts.

**Nobody has played this on a physical headset yet.** An emulator can't tell you about frame rate, comfort, tracking loss or how a lever feels. If you have a headset, this is the most useful thing you can do:

1. Open the game in the headset browser and finish Orientation, once with controllers and once with bare hands.
2. Note anything you couldn't reach, read or understand.
3. Drive a busy site, such as Destruction, for five minutes. Note stutter and any discomfort.
4. Walk around, turn, teleport and throw something.
5. [Open an issue](https://github.com/nearbycoder/forklift-uncertified/issues) with the headset, browser version and what happened.

## Performance

The game asks for 90 Hz. In the emulator, a Destruction shift takes about 70–260 draw calls and 27,000–305,000 triangles per frame, most of them from the seat, and briefly 290 calls while racks come down. Those counts carry over to a headset. Desktop frame rates don't.

With Chrome's processor slowed five times, the game's own work averages about 3 ms per frame, even while racks come down. Unslowed, the worst single frame of a ten-second rampage takes 1.4 ms. A 90 Hz frame has 11 ms. That is a rough stand-in for a headset processor, and it says nothing about a headset's graphics chip.

If it runs slowly, lower the quality setting.
