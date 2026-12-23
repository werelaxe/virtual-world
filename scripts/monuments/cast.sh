#!/bin/sh
# Cast a monument in clay and bake it:  scripts/monuments/cast.sh <module> <recipe.sculpt.json> <cell mm> [--parts=...]
# The dense cast (a cache, not committed) goes to .cache/monuments/.
cd "$(dirname "$0")/../.." || exit 1
mkdir -p .cache/monuments
M=$1; R=$2; C=$3; shift 3
N=$(basename "$R" .sculpt.json)
node scripts/garden-statues/sculpt.mjs "scripts/monuments/$M.js" --out=".cache/monuments/$N.vws" --cell="$C" "$@" && node scripts/pack-statue.mjs "$R" --source=".cache/monuments/$N.vws" --cache=".cache/monuments/$N.rays"
