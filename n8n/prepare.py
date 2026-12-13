"""Copy n8n workflow JSON files into ./workflows, ready for `n8n import:workflow`.

Fixes what stops the zie619/n8n-workflows files from importing:
  - adds a "name" when the file has none (about half of them), built from the filename
  - drops "id" so n8n assigns a fresh one, and sets "active": false

Usage:  python prepare.py <file.json> [more.json ...]
Then:   docker exec n8n-test n8n import:workflow --separate --input=/import
"""
import json
import pathlib
import re
import sys

OUT = pathlib.Path(__file__).parent / "workflows"
OUT.mkdir(exist_ok=True)


def title_from(path: pathlib.Path) -> str:
    stem = re.sub(r"^\d+_", "", path.stem)  # "0472_Aggregate_Gmail_..." -> "Aggregate_Gmail_..."
    return stem.replace("_", " ").strip() or path.stem


for arg in sys.argv[1:]:
    src = pathlib.Path(arg)
    wf = json.loads(src.read_text(encoding="utf-8"))
    if isinstance(wf, list):
        wf = wf[0]
    wf["name"] = (wf.get("name") or "").strip() or title_from(src)
    wf.pop("id", None)
    wf["active"] = False
    dest = OUT / src.name
    dest.write_text(json.dumps(wf, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"ready: {dest.name}  ({wf['name']})")
