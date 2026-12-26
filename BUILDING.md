# Building Town Forge

The plugin is written as TypeScript modules under `src/` and bundled to `main.js`
with [esbuild](https://esbuild.github.io/).

## Prerequisites

- Node.js 18+ and npm

## Commands

```bash
npm install        # install dev dependencies
npm run dev        # watch-mode build (rebuilds main.js on save)
npm run build      # one-off production build -> main.js
npm test           # old maps must not move; takes a few minutes
npm run typecheck  # tsc --noEmit; must be clean
npm run lint       # reproduce the Obsidian plugin review locally (46 findings)
```

## Linting

`npm run lint` runs `eslint-plugin-obsidianmd` with the same type-aware
configuration the Obsidian community-plugin reviewer uses, so its output should
match the review report. Run it from the repo root — the obsidianmd rules read
`./manifest.json` to check `minAppVersion` and resolve nothing from elsewhere.

It reports 46 findings, few enough that a new one stands out. All are deliberate
or waiting on something: 39 sentence-case style nits, the `new Function` name
script (two findings, one line), the command ID that can't be renamed without
breaking users' hotkeys, and four that need `minAppVersion` 1.13.0.

## Map versions

A map is stored as a seed and settings and redrawn whenever its note opens, so
changing the generator changes maps people have already made. There are two:

- `src/engine1/` is the generator as of 1.2.4. **It is frozen.** A block with no
  `engine` line uses it, forever.
- `src/engine2/` is used by new maps, which carry `engine: 2`. It reuses engine 1's
  functions. **It is frozen too**, as of its release in 1.3.0.

`npm test` compares engine 1 with `test/engine1.fingerprints.json`, taken from 203
maps before the code was moved, and engine 2 with `test/engine2.fingerprints.json`.
If either fails, put the engine back; do not update the fingerprints. The next change
to how maps look is engine 3, in its own folder.

Worth fixing there: `placeOutbuildings` in engine 1 (which engine 2 reuses) means to
keep mills and stables clear of the city walls, but it reads each wall ring as a plain
list of points and skips it. The casts in that function mark the spot.

## Continuous integration

- `.github/workflows/build.yml` builds the plugin on every push / PR to `main`
  and uploads `main.js`, `manifest.json`, `versions.json` as an artifact.
- `.github/workflows/release.yml` builds and publishes a GitHub Release with
  those three files attached whenever a tag is pushed. Tag with the plain
  version number, e.g. `git tag 1.1.2 && git push origin 1.1.2`.

## Releasing a new version

```bash
npm version patch   # bumps package.json, manifest.json and versions.json
git push && git push --tags
```

`npm version` runs `version-bump.mjs`, which keeps `manifest.json` and
`versions.json` in sync with the new version (Obsidian's standard convention).

## A note on the source

This `src/` tree was reconstructed from the compiled `main.js` bundle: the
original modules were split back out, esbuild's CommonJS/interop wrappers were
unwound, and cross-module `import`/`export` statements were restored. It builds
to a functionally-equivalent `main.js` (verified by comparing every function,
class, string literal and export against the original bundle).

The types were erased at the original compile step and have since been put back by
hand, in `src/types.ts` and on each function. Types leave no trace in the build, so
that work was checked by comparing `main.js` byte for byte with the 1.3.0 release.
