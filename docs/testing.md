# Testing and performance

| Command | What it checks |
| --- | --- |
| `npm test` | Saves, pay, content, simulation and input mapping. Takes seconds. |
| `node --test tests/routes.mjs` | All 24 contracts and every shift type can be finished by driving |
| `npm run test:blood` | Physics, fluid, input tracking, hand interaction, rules and models. Needs Blood. |
| `npm run test:browser` | The website, desktop play, phone layout and VR in real Chrome |

Set `CHROME_BIN` if Chrome isn't found. After `npm run build`, use `DIST=1` to run the browser suite against the built site, including VR. The website and desktop tests also accept `ORIGIN=https://…` for a published copy.

On a machine without a graphics chip, set `SOFTWARE_GL=1`. Chrome then draws on the processor, and the tests draw one frame every two seconds so the game keeps up. CI runs this way.

## VR

[`tests/browser/headset.mjs`](../tests/browser/headset.mjs) is a person in Meta's [IWER](https://github.com/meta-quest/immersive-web-emulation-runtime) emulator. It moves a head and hands through the cab. The tests cover all of Orientation with controllers and the first steps with bare hands, then seat fitting, walking, teleporting, throwing, tickets, two-handed carrying, controller vibration and the colleague at the desk. Losing a load and pulling the cord for another is done right-handed, left-handed and with bare hands. The yard tests run in both hand layouts.

The cab tests also lean around the mast with both hands busy, release one grip to check a lever, brake hard enough to trigger the load warning and switch trucks by ticket. On foot, the driver tries swinging both arms with and without a bowling pin in hand.

**Nobody has played this on a physical headset yet.** An emulator can't tell you about frame rate, comfort, tracking loss or how a lever feels. If you have a headset, this is the most useful thing you can do:

1. Open the game in the headset browser and finish Orientation, once with controllers and once with bare hands.
2. Note anything you couldn't reach, read or understand.
3. Drive a busy site, such as Destruction, for five minutes. Note stutter and any discomfort.
4. Walk around, turn, teleport and throw something.
5. [Open an issue](https://github.com/nearbycoder/forklift-uncertified/issues) with the headset, browser version and what happened.

## Performance

The game asks for 90 Hz. In the emulator, a Destruction shift takes about 70–260 draw calls and 27,000–305,000 triangles per frame, most of them from the seat, and briefly 290 calls while racks come down. Those counts carry over to a headset. Desktop frame rates don't.

In a ten-second Destruction drive in Chrome with IWER and hardware rendering, the CPU time for simulation and drawing commands averaged 0.56 ms per frame. The 95th percentile was 0.9 ms and the peak was 2.1 ms. With fivefold CPU throttling, the same measurements were 2.84 ms, 5.5 ms and 18.9 ms. A 90 Hz frame has 11.1 ms, so the slowest throttled frames went over budget. These timings exclude GPU completion and don't predict frame rate on a headset.

If it runs slowly, lower the quality setting.
