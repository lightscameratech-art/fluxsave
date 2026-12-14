#!/bin/sh
# Run after packaging and before creating any Mac release DMG.
set -eu
app_path=${1:?Usage: sh verify-mac-release.sh /path/to/FluxSave.app}
test -d "$app_path/Contents"
# An ad-hoc signature seals the bundle; it is NOT Developer ID notarization.
codesign --force --deep --sign - --timestamp=none "$app_path"
codesign --verify --deep --strict --verbose=2 "$app_path"
