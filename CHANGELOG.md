# Changelog

All notable changes to Town Forge are documented here.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [1.3.1] - 2026-12-26

No map changes in this release, on either map version.

### Security

- **Name scripts that arrive in pasted pin settings no longer run by themselves.** A
  pin type can carry a custom JS name script, which can do anything a plugin can. If
  you paste someone else's pin settings, any new script now waits until you press
  **Allow this script** in settings, and built-in names are used until then. Scripts you
  already have, and scripts you write in the script box, keep working as before.

### Fixed

- "Copy config for support" gives the real plugin version. It always said 1.0.3.

### Changed

- The source is now fully typed, which takes the Obsidian plugin review from 7,629
  findings to about ten. The type-check is clean and now has to stay that way for a
  build to pass.

## [1.3.0] - 2026-12-26

**Your existing maps do not change.** To redraw an old map from the panel exactly as it
was, set Map version to 1 first.

### Added

- **Map versions.** A block can now say which generator draws it with `engine: 1` or
  `engine: 2`. New maps from the panel say `2`. Blocks without the line stay on `1`,
  so **every existing map looks exactly as it did**. The panel has a Map version
  choice for matching an older map.
- **Real variety in settlement size**, after feedback that they felt alike. Each size
  now has a range, picked by the seed or set with `extent: small`, `average` or
  `large`, and the sizes climb steadily. Typical building counts, before and after:

  | Settlement | Before | After | After, most maps |
  | --- | --- | --- | --- |
  | Village | 13 | 18 | 12–27 |
  | Small town | 16 | 42 | 29–59 |
  | Town | 25 | 77 | 55–107 |
  | Large town | 35 | 136 | 98–176 |
  | Small city | 642 | 474 | 273–704 |
  | City | 1,069 | 929 | 613–1,364 |

  Towns used to run out of lanes long before they reached their intended size. New
  maps from the panel use `extent: auto`. Blocks without the line, including older
  maps moved to engine 2, keep the town they had.
- A **Preview cleaner shoreline** button under older river, lake and coastal maps. It
  changes the note only if you choose to keep the result. Can be turned off in
  settings.
- `npm test`, which compares 203 maps with fingerprints taken from 1.2.4.

### Fixed (engine 2 only)

- City streets, houses, parks and walls no longer spill over the water. Blocks are cut
  back to the bank and walls follow it.
- Village houses that overhung the bank step back from it.
- Roads that ran across a river without a bridge get one.
- Stray slivers in the beach and shallows at tight river bends.

### Changed (engine 2 only)

- The forest slider adds or removes woods without moving anything else. It used to
  rearrange the whole town.
- Switching a landmark on or off no longer changes the rest of the town, apart from
  the ground the landmark stands on, and no longer shifts the map in its frame.

## [1.2.4] - 2026-08-17

### Fixed

- **`minAppVersion` raised 1.7.2 → 1.8.7, which is what the plugin has actually
  required since 1.1.0.** The set-up checklist reads Templater's *Trigger on new
  file creation* toggle through `App.loadLocalStorage`, because it is a
  per-device setting rather than part of `tp.settings` — and that method was
  added in Obsidian 1.8.7. Six releases declared 1.7.2 while calling it.

  The call site is guarded with `typeof app.loadLocalStorage === "function"`, so
  on 1.7.2–1.8.6 nothing threw; the Templater step simply couldn't read the
  toggle and showed as undetermined. That is why it went unnoticed.

  It surfaced now because of 1.2.3's typing work: with the settings tab's
  `plugin` field declared, `app` is no longer `any`, so the community review's
  `no-unsupported-api` rule can finally resolve what `loadLocalStorage` belongs
  to. Verified against the 1.2.2 tree — the same call, zero findings there.

  `versions.json` deliberately still maps 1.2.3 to 1.7.2. Re-pinning it would
  only push affected users back to 1.2.2, which contains the identical call.

### Changed

- `Scene`'s not-yet-modelled members are now a named `Unmodelled` alias instead
  of bare `any`, so the remaining typing debt is greppable, and the preview
  panel's `lastFullScene` is properly `Scene | null`. Drops the
  `no-explicit-any` findings 1.2.3 introduced from 18 to 2.

The bundle is byte-for-byte identical to 1.2.2 and 1.2.3.

## [1.2.3] - 2026-08-17

Developer-facing only. `main.js` is byte-for-byte identical to 1.2.2, so this
release changes nothing about how the plugin looks or behaves.

### Changed

- **`npm run typecheck` passes meaningfully for the first time** — 353 errors
  down to 11. The source was reconstructed by decompiling an esbuild bundle, so
  it arrived with every type annotation, every class-field declaration and every
  optional-parameter `?` erased. `tsc` had never been clean on it, on any
  release, so 300 lines of noise were scrolling past on every run and any real
  error would have been invisible in them.

  The bulk of it was undeclared fields: 29 on `TownForgePreviewView` alone
  accounted for 175 errors, because a field assigned in a constructor but never
  declared makes every later `this.x` a phantom. Declaring them, plus
  `tfSettings` on the plugin and `plugin` on the settings tab, cleared 247.

- New `src/types.ts` holds the shared shapes the modules pass between each
  other: `Point` / `Poly` / `Rng` / `EdgeFlags`, and the four record types that
  had been travelling as `any` — `MapState` (the panel's control state),
  `MapConfig` (a parsed `town-forge` block), `Scene` (a generated map, built up
  in stages), `PinType` and `TownForgeSettings`. `src/obsidian-augment.d.ts`
  declares the `app.plugins` shape the integration checks read, which Obsidian's
  own typings deliberately omit.

- `geometry.ts`, `rng.ts` and `roads.ts`'s `MinHeap` (with a new `AStarNode`
  interface documenting its tie-break ordering) are now fully annotated;
  `geometry.ts` and `rng.ts` report zero lint findings. Six functions had their
  optional-parameter markers restored — the six "expected N arguments, got M"
  errors turned out to be erased `?`s, not call-site bugs.

- **The bundle is byte-for-byte identical at every step**, verified with `cmp`
  after each change. Type annotations, class-field declarations and optional
  markers all erase to nothing under this tsconfig, so none of this can alter
  behaviour. Lint drops 7054 → 6573.

  The remaining 11 `tsc` errors each need a runtime-affecting change or a
  judgement call — `TAbstractFile` → `TFile` narrowing, an undeclared
  `View.rebuild`, two `(0, normalizePath)(…)` comma-operator artifacts and three
  genuine oddities in `buildings.ts` — so they are deliberately left for a change
  that is allowed to move the bundle.

  Note that the project-wide lint count only falls once a whole dependency chain
  is typed: giving a leaf function real parameter types surfaces
  `no-unsafe-argument` at its still-untyped callers, so `buildings.ts` went up by
  94 while the total went down. Typing the remaining modules is a matter of
  modelling the domain (town, building, lot, road, landscape) properly, not of
  mechanical annotation.

## [1.2.2] - 2026-08-05

Lint and dead-code cleanup. No functional or visual change — the rebuilt bundle
differs from 1.2.1 only in the 17 places listed below.

### Changed

- All 66 remaining `var` declarations are now `const` (or `let` for the one
  variable that is reassigned), a leftover of the source having been
  reconstructed from an esbuild bundle.
- Removed dead code: the unused `inCanvas`/`margin` pair and the unused
  `distToPolyEdge` helper in `buildings.ts`, the unused `PLANK_DK` colour in
  `render.ts`, and nine element bindings in `main.ts` left behind by the 1.2.1
  style refactor.
- The six deliberately-empty `catch` blocks now say why they're empty, and the
  eight `catch` clauses that ignored the error no longer bind an unused one.
- `Workspace.revealLeaf` is now awaited (Obsidian's docs ask for this so the
  view isn't left deferred); the ribbon handler, the set-up-checklist IIFE and
  `onunload` no longer hand a floating promise to a void-returning API.
- `super(...arguments)` → rest parameters, one redundant regex escape dropped,
  and the `builtin-modules` dependency replaced with `node:module`'s built-in
  `builtinModules`.

### Added

- `npm run lint` reproduces the Obsidian plugin review locally (the reviewer is
  `eslint-plugin-obsidianmd`, run type-aware from the repo root), and
  `npm run lint:signal` mutes the untyped-source noise described below so the
  remaining 45 findings — and any new one — are actually readable. See
  BUILDING.md. `typescript` moves 4.7.4 → ^5, which the linter requires; the
  bundle is unaffected, as esbuild does not typecheck.

### Known remaining warnings

The plugin review will still report ~7,000 `no-unsafe-*` findings. They are a
single root cause — the reconstructed source is untyped, so every value is
`any` — and are tracked as typing debt rather than defects. The other 45 are
38 sentence-case style nits, three deprecated-API calls that can only be
replaced by raising `minAppVersion` to 1.13.0 (`display`, `setWarning`), the
command ID (renaming it would break users' existing hotkeys), and the
`new Function()` name hook, which is a deliberate feature.

## [1.2.1] - 2026-08-05

Maintenance release: no gameplay or generation changes. It clears the two errors
raised by the Obsidian community-plugin review of 1.2.0.

### Changed

- **Styling moved out of the code and into `styles.css`.** All 218 inline
  `element.style.*` assignments in the settings tab, the rendered map block and
  the preview panel are now CSS classes (`tf-s-*` for the settings/render side,
  `tf-p-*` for the panel), so themes and CSS snippets can finally restyle Town
  Forge. The handful of genuinely dynamic values — pan/zoom transform, per-field
  widths, drag cursor, tri-state landmark buttons, row visibility — use
  `setCssStyles`/`toggleClass` instead. Nothing looks different.
- **`minAppVersion` raised to 1.7.2**, which is the version that introduced the
  awaitable `Workspace.revealLeaf` the panel uses.
- **The plugin's own settings object is no longer called `settings`.** Obsidian
  1.13 added a `settings` property to `Plugin` itself; ours is now `tfSettings`
  so the two can't collide. Saved settings are untouched — the on-disk format
  and `data.json` are unchanged.
- Release assets are now attested with GitHub build provenance, `styles.css`
  ships alongside `main.js`/`manifest.json`, and `versions.json` is no longer
  attached (Obsidian never downloaded it). A committed `package-lock.json` makes
  the build byte-for-byte reproducible.
- Minor lint tidy-ups: `createEl("div"|"span")` → `createDiv`/`createSpan`, and
  `setTimeout` → `window.setTimeout` for popout-window compatibility.

## [1.2.0] - 2026-08-02

### Added

- **Unique NPC names across a town.** Place templates now draw NPC names from
  the Fantasy Hub's new `TF-PersonName` pool (tens of thousands of race- and
  gender-appropriate names, versus the few hundred the portrait module's
  built-in list could produce) and check each one against a `cast` list kept in
  the map folder's town note. A name already used elsewhere in the settlement is
  rerolled, and the town note ends up with a roster of everyone the map named.
  Falls back to the portrait's own name — and to plain rolls — when the Fantasy
  Hub content or the town note isn't there, so a template used on its own still
  works.
- **Heraldry Weaver in the set-up checklist.** The castle and guild templates
  render their crests through Heraldry Weaver, so it now appears as step 3 of
  *Create place templates*, alongside the existing shield button that installs
  it. Installed-but-disabled is reported separately from not-installed. Like the
  Templater step it doesn't gate the button — only the Fantasy Hub check does.

## [1.1.1] - 2026-07-11

### Fixed

- **Create place templates no longer triggers Templater prompts.** The template
  folder is now added to Templater's excluded-folders list automatically, so
  Templater's *Trigger on new file creation* won't execute the template files as
  they're written — which previously popped up "Settlement size?" / "Town name?"
  prompts and could overwrite the templates. Stamped place notes still run
  normally, since they land in the (un-excluded) export folder.

### Changed

- **Preview panel action bar** — the status line, Generate / Same seed, and the
  Copy / Insert / Save / Export buttons now sit in a sticky footer that stays
  visible at any panel width, with wrapping button rows so nothing is cut off.
  Reaching Export no longer requires resizing the panel.

## [1.1.0] - 2026-07-11

### Added

- **Map from note Properties** — keep a map's settings in the note's Properties
  instead of the code block. Prefix any config key with `townforge-` (e.g.
  `townforge-terrain`, `townforge-seed`, `townforge-settlement`) and leave the
  block empty; the map reads them from the note it sits in. List properties
  become letter runs (`townforge-edges: [N, E]` → `NE`) and checkbox properties
  work as on/off.
- **Draw a map from another note** — a `from: [[Note]]` (or `source: [[Note]]`)
  line in a `town-forge` block renders a map from that note's Properties. Explicit
  lines in the block still override.

### Changed

- **Set-up readiness checklist** on *Create place templates* — a live checklist
  (Randomness, Templater trigger, Fantasy Portrait Pack, Fantasy Hub content)
  that turns green as each piece is in place and only enables the button once the
  generators are actually detected. The description now states the Fantasy Hub
  dependency as a prerequisite.
- Correctly detect Templater's *Trigger on new file creation* toggle, which is a
  per-device setting, so the checklist reflects it accurately.

### Documentation

- Documented "Map from note Properties" in the README.
- Corrected the documented `farms` / `forest` range to `0–4`.

## [1.0.4] and earlier

Initial public releases (map generation, settlements, landmarks, the live
preview panel, code blocks, and TTRPG Tools: Maps export). These predate this
changelog — see the [commit history](https://github.com/Obsidian-TTRPG-Community/Town-Forge/commits/main)
for details.

[Unreleased]: https://github.com/Obsidian-TTRPG-Community/Town-Forge/compare/1.2.4...HEAD
[1.2.4]: https://github.com/Obsidian-TTRPG-Community/Town-Forge/compare/1.2.3...1.2.4
[1.2.3]: https://github.com/Obsidian-TTRPG-Community/Town-Forge/compare/1.2.2...1.2.3
[1.2.2]: https://github.com/Obsidian-TTRPG-Community/Town-Forge/compare/1.2.1...1.2.2
[1.2.1]: https://github.com/Obsidian-TTRPG-Community/Town-Forge/compare/1.2.0...1.2.1
[1.2.0]: https://github.com/Obsidian-TTRPG-Community/Town-Forge/compare/1.1.1...1.2.0
[1.1.1]: https://github.com/Obsidian-TTRPG-Community/Town-Forge/compare/1.1.0...1.1.1
[1.1.0]: https://github.com/Obsidian-TTRPG-Community/Town-Forge/compare/1.0.4...1.1.0
