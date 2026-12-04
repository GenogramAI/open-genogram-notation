#!/usr/bin/env bash
# Re-copies everything generated from the GenogramAI website repo (the source of truth) into
# this package: TypeScript sources, symbol dataset, spec, schema, examples and symbol assets.
#
#   GENOGRAMAI_SEO_DIR=~/genogramai-seo bash scripts/sync.sh
#
# Run `npx -y tsx scripts/genogram-symbols/downloads.ts` in the website repo first if the
# symbols changed, so public/downloads/open-genogram-notation/ is current.
set -euo pipefail
SRC="${GENOGRAMAI_SEO_DIR:-$HOME/genogramai-seo}"
HERE="$(cd "$(dirname "$0")/.." && pwd)"
NOTATION="$SRC/src/lib/notation"
DL="$SRC/public/downloads/open-genogram-notation"
[ -d "$NOTATION" ] || { echo "not found: $NOTATION" >&2; exit 1; }
[ -f "$DL/open-genogram-notation-svg.zip" ] || { echo "run scripts/genogram-symbols/downloads.ts in $SRC first" >&2; exit 1; }

# 1. TypeScript sources (not codec.ts: needs zlib; not examples.ts: site-only)
rm -rf "$HERE/src/app" "$HERE/src/data"
mkdir -p "$HERE/src/app" "$HERE/src/data"
for f in format validate layout render spec specMarkdown mapping marks gedcom; do cp "$NOTATION/$f.ts" "$HERE/src/$f.ts"; done
cp "$NOTATION"/app/*.ts "$HERE/src/app/"
cp "$SRC/src/data/genogram-symbols.json" "$HERE/src/data/genogram-symbols.json"
# Node ESM needs explicit .js extensions on relative imports and an import attribute on JSON.
for f in "$HERE"/src/*.ts "$HERE"/src/app/*.ts; do
  [ "$(basename "$f")" = index.ts ] && continue
  perl -0pi -e "s#from '(\./[^']+?)'#from '\$1.js'#g; s#from '\.\./\.\./data/genogram-symbols\.json'#from './data/genogram-symbols.json' with { type: 'json' }#g; s#from '(\./data/genogram-symbols)\.json\.js'#from '\$1.json' with { type: 'json' }#g" "$f"
done

# 2. Data, spec, schema, examples
mkdir -p "$HERE/dist" "$HERE/schema" "$HERE/examples" "$HERE/drawio" "$HERE/sprite"
cp "$SRC/src/data/genogram-symbols.json" "$HERE/dist/genogram-symbols.json"
cp "$DL/open-genogram-notation.md" "$HERE/SPEC.md"
cp "$DL/open-genogram-notation.drawio.xml" "$HERE/drawio/open-genogram-notation.drawio.xml"
cp "$DL/open-genogram-notation-sprite.svg" "$HERE/sprite/open-genogram-notation-sprite.svg"
rm -f "$HERE"/examples/*.json
cp "$SRC"/src/data/genogram-examples/*.json "$HERE/examples/"
(cd "$SRC" && npx -y tsx -e "import { GENOGRAM_SCHEMA } from './src/lib/notation/format'; process.stdout.write(JSON.stringify(GENOGRAM_SCHEMA, null, 2) + '\n');") > "$HERE/schema/genogram-v1.json"
# GEDCOM 7 extension definitions (YAML, https://gedcom.io/terms/format), also served at their URIs
rm -rf "$HERE/gedcom" && mkdir -p "$HERE/gedcom"
(cd "$SRC" && OUT="$HERE/gedcom" npx -y tsx -e "import { GEDCOM_EXTENSIONS } from './src/lib/notation/gedcom'; import { writeFileSync } from 'node:fs'; for (const e of GEDCOM_EXTENSIONS) writeFileSync(process.env.OUT + '/' + e.name + '.yaml', e.yaml);")

# 3. Symbol SVGs by category
rm -rf "$HERE/symbols"
mkdir -p "$HERE/symbols"
unzip -q -o "$DL/open-genogram-notation-svg.zip" -d "$HERE/symbols"
rm -f "$HERE/symbols/README.txt"

echo "synced from $SRC: $(ls "$HERE"/symbols/*/*.svg | wc -l | tr -d ' ') symbols, $(ls "$HERE"/examples/*.json | wc -l | tr -d ' ') examples"
