# Contributing

No certification needed. Bug reports, headset notes, cargo, warehouses, jokes and code are all welcome.

## Good first jobs

- **Play it on a real headset** and [tell us how it went](docs/testing.md#vr). This matters most.
- **Add cargo.** It's one JSON entry. See [the content guide](docs/content.md).
- **Add a warehouse.** It takes a few lines of data and one scripted test run.

## Set up

You need Node 22.14 or later.

```sh
npm ci
npm run dev
```

Only changes to Blood code or content need the compiler: `sh tools/install-blood.sh`, inside WSL on Windows, plus `clang` and `lld` from LLVM 19 or later.

## Before you open a pull request

```sh
npm run check:content
npm test
npm run test:browser
```

If you touched Blood code or content, also run `npm run compile`, `npm run test:blood` and `node --test tests/routes.mjs`, and commit `web/shift.wasm`.

Say what you changed and how you checked it. For anything visible, add a screenshot. If you didn't try it in a headset, say so. That's fine.

## House rules

- In VR, prefer something to grab over something to read.
- Every action needs a way to do it without reaching.
- Don't move the player's view unless they asked for it.
- Jokes are about paperwork, management and gravity. Not about people getting hurt, and not about anyone real.
- Only add art, sound and fonts you made or that are licensed for reuse, and credit them in [NOTICE.md](NOTICE.md).

Contributions are published under the [MIT license](LICENSE).
