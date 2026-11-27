#!/usr/bin/env bash
# Packs deploy/oracle into deploy/oracle-stack.zip – the file the "Deploy to Oracle Cloud"
# button opens. Run after changing anything in deploy/oracle, and commit the zip.
set -euo pipefail
cd "$(dirname "$0")/../deploy/oracle"
rm -f ../oracle-stack.zip
python3 - <<'PY'
import zipfile
with zipfile.ZipFile('../oracle-stack.zip', 'w', zipfile.ZIP_DEFLATED) as z:
    for f in ('main.tf', 'schema.yaml'):
        z.write(f)
PY
echo "deploy/oracle-stack.zip updated"
