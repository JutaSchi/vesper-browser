#!/bin/sh
# apply-vesper.sh <patched-firefox-tree>
#
# Adds the Vesper layer to a tree already produced by `make bootstrap`
# (i.e. after LibreWolf's scripts/patch.sh has run). Follows the same
# pattern as upstream patches/lw-dir.patch: a new top-level dir with its
# own moz.build (FINAL_TARGET_FILES) registered from the root moz.build.
# Nothing here edits upstream-owned files in this repo, so syncing a new
# LibreWolf release only means re-running this against the new tree.
set -eu

SRC_ROOT=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
LW=${1:?usage: apply-vesper.sh <patched-librewolf-tree>}

[ -f "$LW/moz.build" ]        || { echo "error: $LW/moz.build missing (not a patched tree?)" >&2; exit 1; }
[ -f "$LW/lw/librewolf.cfg" ] || { echo "error: $LW/lw/librewolf.cfg missing (patch.sh not run?)" >&2; exit 1; }

# 1) New-tab page -> bin/vesper-newtab/
mkdir -p "$LW/vesper-newtab"
cp "$SRC_ROOT/custom/newtab/index.html" "$SRC_ROOT/custom/newtab/style.css" \
   "$SRC_ROOT/custom/newtab/app.js" "$LW/vesper-newtab/"
cat > "$LW/vesper-newtab/moz.build" <<'EOF'
# Vesper animated new-tab page (added by scripts/apply-vesper.sh)
FINAL_TARGET_FILES += [
  "app.js",
  "index.html",
  "style.css",
]
EOF

# 2) Browser theme -> defaults/profile/chrome/ for new profiles.
#    Non-fatal packaging hook: if upstream drops defaults.profile.chrome
#    support, the theme simply is not pre-seeded (the cfg pref still
#    enables legacy stylesheets for a user-supplied copy).
mkdir -p "$LW/vesper-theme"
cp "$SRC_ROOT/custom/theme/userChrome.css" "$SRC_ROOT/custom/theme/userContent.css" "$LW/vesper-theme/"
cat > "$LW/vesper-theme/moz.build" <<'EOF'
# Vesper modern UI theme (added by scripts/apply-vesper.sh)
FINAL_TARGET_FILES.defaults.profile.chrome += [
  "userChrome.css",
  "userContent.css",
]
EOF

# 3) Register both dirs from the root moz.build (idempotent append).
if ! grep -q 'vesper-newtab' "$LW/moz.build"; then
  printf '\n# Vesper (scripts/apply-vesper.sh)\nDIRS += ["vesper-newtab", "vesper-theme"]\n' >> "$LW/moz.build"
fi

# 4) Point the new-tab page at it via the built tree's librewolf.cfg copy.
if ! grep -q 'VESPER-NEW-TAB' "$LW/lw/librewolf.cfg"; then
  cat "$SRC_ROOT/custom/vesper.cfg" >> "$LW/lw/librewolf.cfg"
fi

# 5) ccache if we enabled building with it is handled in CI; make sure the
#    option is present so incremental upstream bumps stay fast.
if [ -f "$LW/mozconfig" ] && ! grep -q 'with-ccache' "$LW/mozconfig"; then
  printf '\nac_add_options --with-ccache\n' >> "$LW/mozconfig"
fi

# 6) Display rebrand (binary/app-name stay "librewolf" in v1; the full
#    branding/icon replacement is a separate, later patch).
for f in browser/config/version_display.txt; do
  [ -f "$LW/$f" ] && sed -i 's/LibreWolf/Vesper/g' "$LW/$f" || true
done
find "$LW" -path '*/appstrings.properties' -exec sed -i 's/LibreWolf/Vesper/g' {} + 2>/dev/null || true

echo "vesper: applied new-tab page, theme, cfg hook and display rebrand to $LW"
