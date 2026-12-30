<p align="center"><img src="web/media/cover.jpg" alt="A rubber duck drives a forklift carrying a wedding cake through a warehouse" width="900"></p>

# Forklift Uncertified

**Zero certification. Unlimited liability.**

A first-person forklift game about moving a $2.7 million vase with a machine you met ten minutes ago. It runs in a browser on a desktop, a phone or a VR headset, with nothing to install.

### [I'm Probably Qualified. Play now.](https://nearbycoder.github.io/forklift-uncertified/play.html)

[Website and trailer](https://nearbycoder.github.io/forklift-uncertified/) · [Controls](docs/controls.md) · [Add your own cargo, trucks and warehouses](docs/content.md) · [Contributing](CONTRIBUTING.md)

## What's in it

- **Real load physics.** Forks slide into pallets, tall loads tip, racks fold, and glass breaks into pieces you then have to drive around.
- **Loads that warn you.** Corner too hard and the glass chatters, the controllers rattle and a lamp goes red. Catch it in time and you're paid for the save.
- **A dispatcher on the radio.** Hear when the forks are in, when a load needs care and when the next operator can take it. [Music, voice and effects](docs/sound.md) have separate volume controls. Captions work with the sound off.
- **Breakage worth watching.** Cargo comes apart into its own pieces, the bill hangs in the air, and the expensive ones go by in slow motion.
- **24 warehouses**, from a china showroom to a low-gravity freight deck. Each has its own contract and its own way to go wrong.
- **288 shipments** with their own weight, balance, grip and breaking point. One is a tank of live fish.
- **13 forklifts**, including a rocket truck, a magnet truck and a pallet jack. Paint them, tune them, and put a duck in the horn.
- **13 shift types**: Career, Precision, Destruction, Pallet Puzzle, Rush Hour, Warehouse Jenga, Million-Dollar Delivery, Forklift Olympics, Night Shift, Sandbox, ASMR, two-player Cooperative Chaos and a Daily Shift that's the same for everyone.
- **Accident replays** with slow motion, four camera angles, an itemized claim, and screenshots and clips you can save.
- **A career**: nine ranks, sixteen badges, claims coverage, a cleanup crew and eight colleagues with opinions.
- **VR without menus.** Turn the key, smack the horn, pull the levers, and drop job tickets in a time clock. Controllers and bare hands both work.
- **Another go in seconds.** A ruined load drops a red cord from the roof of the cab. Pull it and the next one is waiting.
- **Get out and walk.** Lift the safety bar, climb down and explore the warehouse on foot. Pick things up. Throw them.
- **A cab that fits you.** Hold your hands out and squeeze, and the seat and arm reach adjust to match. Your height, handedness, turning and walking speed are settings too.
- **An orientation that starts from nothing.** You get one instruction at a time, and the next waits until you've done it.

Progress is saved in your browser. There are no ads or purchases. No accounts, cookies or player tracking. This website counts visitors, page views and play clicks anonymously.

## Status

The game is complete and playable on the web. What has and hasn't been checked:

| | |
| --- | --- |
| Desktop Chrome | Played from start to finish by automated tests, including all 24 career contracts at the physics level. |
| Phones | Layout and touch driving tested in Chrome's phone emulation. |
| Quest 3, Quest 3S, Android XR | The whole orientation, seat fitting, walking, throwing and job tickets are tested with controllers in a WebXR emulator. Bare hands are tested through the first steps and replacing a load. **Not yet tried on a physical headset**, so frame rate and comfort are unknown. The game asks for 90 Hz. [Reports are welcome.](https://github.com/nearbycoder/forklift-uncertified/issues) |
| Native headset app | Not playable. [The investigation](docs/native.md) has a tested arm64 game library and an OpenXR probe. |

This is a video game. It teaches nothing about operating a real forklift.

## Run it

You need Node 22.14 or later. The compiled game is in the repository, so nothing else is required to play or edit the website.

```sh
git clone https://github.com/nearbycoder/forklift-uncertified.git
cd forklift-uncertified
npm ci
npm run dev
```

Open the address it prints. VR needs HTTPS or `localhost`. For a headset on USB, run `adb reverse tcp:4173 tcp:4173` and open `http://localhost:4173` in the headset browser.

### Change the game

The simulation, cab, trucks and warehouses are written in [Blood](https://github.com/anomalyco/blood). On Linux, macOS on Apple silicon, or Windows with WSL. You also need `clang` and `lld` from LLVM 19 or later:

```sh
sh tools/install-blood.sh    # on Windows, run this inside WSL
npm run compile              # writes web/shift.wasm
npm run test:blood
npm test
```

### Publish your own copy

`npm run build` writes a static site to `dist/`. Any static host works, in any folder. Pushing to `main` builds, tests and deploys it to GitHub Pages.

## How it works

One Blood program holds the physics, rules, cameras and 3D scene. It compiles to a 1.6 MB WebAssembly file. Plain JavaScript modules feed it input, draw what it returns with WebGL 2, and handle menus, sound and saves. There is no bundler and no other game engine.

| Path | Contents |
| --- | --- |
| [content/](content/) | Cargo, trucks, contracts, staff and jokes, as data |
| [game/](game/) | The Blood packages: physics, rules, trucks, warehouses, cargo, crew |
| [engine/](engine/) | [Blood XR](https://github.com/nearbycoder/blood-xr), with this game's additions |
| [web/](web/) | The website, menus, renderer and WebXR host |
| [tools/](tools/) | Compiler, content, site, trailer and sound scripts |
| [tests/](tests/) | Rules, routes, browser and emulated VR tests |

More in [Architecture](docs/architecture.md) and [Testing and performance](docs/testing.md).

## License

[MIT](LICENSE). Fonts, engine code and generated audio are credited in [NOTICE.md](NOTICE.md).
