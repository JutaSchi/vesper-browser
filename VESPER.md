# Vesper Browser

A rebranded [LibreWolf](https://librewolf.net) fork with an animated home
tab and a modern UI — built **entirely in GitHub Actions**. Nothing is
compiled on your machine, and this repo stays tiny (~10 MB): it is
LibreWolf's *source* repo (patches + settings + themes, mirrored from
Codeberg), never the Firefox tree itself. Firefox is downloaded by CI.

> Vesper is an independent fork, not affiliated with LibreWolf or Mozilla.
> It inherits LibreWolf's privacy hardening and MPL-2.0 license. Binary
> name / app id are still `librewolf` in v1; only display strings are
> rebranded (see "Known limitations").

## How it stays on the newest LibreWolf

```
codeberg.org/librewolf/source   (upstream, read-only remote `upstream`)
        │  weekly: .github/workflows/sync-upstream.yml
        ▼
sync/upstream-<version>  ──PR──▶  main  ──tag vesper-*──▶  GitHub Release
        ▲                              │
        └── custom/ + scripts/apply-vesper.sh (the ONLY Vesper layer)
```

- **Our changes never edit upstream files in this repo.** Everything
  custom lives in `custom/` and is applied to the *patched Firefox tree*
  in CI by `scripts/apply-vesper.sh`, after LibreWolf's own `patch.sh`
  has run. A new LibreWolf release therefore syncs as a plain merge;
  the checker workflow opens a PR and never merges by itself.
- The apply script follows upstream's own pattern (`patches/lw-dir.patch`):
  new top-level dirs (`vesper-newtab/`, `vesper-theme/`) with their own
  `moz.build` `FINAL_TARGET_FILES`, registered via `DIRS +=` in the root
  `moz.build`, plus a snippet appended to the built tree's
  `lw/librewolf.cfg`. All appends are guarded/idempotent.

## Features (v1)

| Piece | Where | What |
|---|---|---|
| Animated home tab | `custom/newtab/` | Aurora blobs + drifting starfield canvas, clock/greeting/date, glass search pill (DuckDuckGo), editable shortcut tiles + today's focus — all state in `localStorage`, zero network requests (strict CSP: `default-src 'none'`, own script/style only), respects `prefers-reduced-motion`, motion toggle, and three background themes (aurora/dawn/mono, ◐ button) |
| New-tab wiring | `custom/vesper.cfg` | Computes the installed page's `file://` URL from `CurProcD`, sets `AboutNewTab.newTabURL` (post-Firefox-136 `ChromeUtils.importESModule(...)` API) and the startup homepage; any failure falls back to the stock tab |
| Modern UI theme | `custom/theme/` | `userChrome.css`: floating pill tabs, pill address bar, glass toolbox, soft menus, reduced-motion guard. Pre-seeded for new profiles via `defaults/profile/chrome`; `toolkit.legacyUserProfileCustomizations.stylesheets` enabled so it also applies to existing profiles that carry a copy |
| Display rebrand | apply script | `version_display.txt` + appstrings `LibreWolf → Vesper` |

## Building

Everything happens on GitHub (public repo ⇒ standard runners are free
and unlimited; job hard limit 6 h):

- **Actions → Preflight** — cheap gate (~10–20 min, no compiling):
  fetches Firefox, applies LibreWolf + Vesper patches, runs
  `mach configure`. Always run this first after an upstream bump.
- **Actions → Build Linux → Run workflow** — full compile (~2–4 h),
  downloads the tarball artifact `vesper-linux-x86_64`. Manual dispatch
  requires ticking the *Confirm full multi-hour build* box.

**Budget guardrails (keep them):** this repo is public and uses only
standard runners (`ubuntu-24.04`), which GitHub bills at $0. Never
switch any workflow to a `*-large` runner (billed even on public repos).
As a backstop, set **Settings → Billing → Spending limits → Actions**
to **$0** on the account/org — then even a mistaken workflow edit
cannot charge anything. (That toggle is web-UI only; no API/token here
can set it.)
- **Tag `vesper-<version>`** — same build, plus a GitHub Release.
- **Pull requests** — only `ci.yml` runs: JS/CSS/shell checks and a mock
  apply-script test (seconds). The expensive build never runs per-PR.
- Disk/swap tricks (freeing the runner, 16 GB swap for the LTO link,
  ccache) follow the Camoufox playbook; the workflow verifies
  `vesper-newtab/index.html` is actually inside the packaged tarball.

Locally you only ever need this repo's text files. `make bootstrap`
etc. will pull gigabytes of Firefox — don't run them on a small disk;
dispatch the workflow instead. (`.gitignore` already excludes
`firefox-*` / `librewolf-*` trees.)

## Syncing manually

```sh
git fetch upstream --tags
git checkout -b sync/upstream-<version>
git merge upstream/main
sh scripts/apply-vesper.sh <patched-tree>   # in CI after `make bootstrap`
```

## Known limitations / roadmap

- [ ] Full rebrand: own icons/branding dir (`--with-app-name`, `--with-branding`) — deliberately a separate patch, after v1 build is proven.
- [ ] Verify `defaults/profile/chrome` pre-seed path against the packaged build; promote theme into `themes/browser/` overlay if upstream moves it.
- [ ] Homepage search via the *default* search engine instead of hardcoded DuckDuckGo (needs a privileged-page variant).
- [ ] Windows/macOS builds (needs signing for a usable macOS build) + AppImage/.deb via upstream `bsys6`.
- [ ] Auto-update channel (upstream ships `--disable-updater`; would need our own MAR server).
- [ ] Apply for [Blacksmith's OSS program](https://blacksmith.sh/pricing) (free faster runners; they already host Zen/Ladybird) once the repo has release history.

## License

MPL-2.0 (inherited from LibreWolf/Firefox). See `LICENSE` and the
upstream README below.
