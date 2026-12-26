# Notices

Forklift Uncertified is MIT licensed. See `LICENSE`. These parts have their own terms or history.

## Blood XR

The `engine/` packages and the browser host in `web/host/` come from [Blood XR](https://github.com/nearbycoder/blood-xr), with changes made for this game. MIT License, Copyright (c) 2026 Josh Hamilton. The full text is in `engine/LICENSE` and `web/host/LICENSE`.

The shared Blood XR arm-swing updates in `engine/interact/` track each hand's visibility and the path between strokes. The return stroke must follow the same line, including the rise of the hand. This reduces false starts while fidgeting. A rising stroke also distinguishes a jog with a sideways glance from turning in place. The recognizer and its regression tests match Git blobs `1b045d3a0e320fd09cae4cead027ab9dc4aa821e` and `fdb48683b022bb3da645ac93aa78857646b84374`, respectively.

The shared on-foot gesture updates measure teleport confirmation between consecutive observed poses. Each thumb must rearm after losing tracking, even while the other hand turns. The supplied Blood XR patches give blobs `bd7f305bef970184fa20f38855b5f4ad2e07872f` (signs), `4358669986bffd4e641dba09795a91e957c6273a` (teleport), `aa1d9d3e7b24bbb832ab7567749bfdcbfd3d43b7` (locomotion) and `c372a303a732d337f1f4466fd6de6f9c21fa2fec` (movement tests).

Forklift locally exposes the locomotion reset, clears pending input and turn speed, and requires a fresh gesture after cancelling a teleport. A hand teleport clears both thumb turns until the player raises a thumb again. The local movement tests cover returning with the same hand pose and losing a thumb during an arc.

The local tracker change in `engine/input/` treats a connected XR controller with neither grip nor aim pose as temporarily lost. Its tests also cover the desktop mouse and pointers that share the same hand slot.

## Blood

The game is compiled with [Blood 0.0.19](https://github.com/anomalyco/blood). The compiler is downloaded by `tools/install-blood.sh` and is not included here.

## Fonts

All fonts use the SIL Open Font License 1.1. The licence texts sit beside the files in `web/fonts/`.

| Font | Licence text |
| --- | --- |
| Anton | `anton-OFL.txt` |
| Archivo | `archivo-OFL.txt` |
| Barlow Condensed | `barlow-OFL.txt` |
| IBM Plex Mono | `plex-OFL.txt` |
| B612, in the in-game glyph atlas `atlas.png` | `OFL.txt` |

## Sound

The effects in `art/sound/` and `web/sfx/`, the original instrumental in `web/music/` and the dispatcher in `web/radio/` were made with OpenAI's audio generator and edited for this game. The spoken lines use one adult VoiceCaster catalog voice. [Sound](https://github.com/nearbycoder/forklift-uncertified/blob/main/docs/sound.md) describes the recordings and their use.

## Art

The models, warehouses, trucks, cargo and characters are built by code in `game/`. The website key art is rendered from the Blender scripts in `art/keyart/`. Thumbnails, clips and the trailer are recorded from the game by the scripts in `tools/`. Much of this project's code, art and writing was made with AI coding agents.

The four stills in `web/media/gameplay/` come from the running game. The cab view uses an emulated Quest 3 with both controllers. The other three use the in-game cinema camera.

## Fiction

Liability Logistics, its staff, its customers and its certificates are invented. The certificate you can download from the website certifies nothing. This game doesn't teach you to operate a forklift.

## Development tools

[Playwright](https://github.com/microsoft/playwright) (Apache-2.0) and the [Immersive Web Emulation Runtime](https://github.com/meta-quest/immersive-web-emulation-runtime) (MIT) run the tests. Neither is part of the published site.
