"""Run with mobs.xml, localization.xml and their ao-data/ao-bin-dumps commit."""
import json
import re
import sys
from pathlib import Path
from xml.etree import ElementTree as ET

mobs, localization, revision = sys.argv[1:]
assert re.fullmatch("[0-9a-f]{40}", revision)
labels = {}
for _, node in ET.iterparse(localization):
    if node.tag != "tu":
        continue
    key = node.get("tuid", "")
    if key.startswith("@MOB_"):
        labels[key[5:]] = {x.get("{http://www.w3.org/XML/1998/namespace}lang"): x.findtext("seg")
                           for x in node.findall("tuv")}
    node.clear()
rows = []
for m in ET.parse(mobs).findall("Mob"):
    code = m.get("uniquename")
    names = labels.get(code, {})
    if not names.get("KO-KR") or m.get("npchostility") != "hostile":
        continue
    if not m.get("hitpointsmax") or not m.get("fame") or not m.get("tier"):
        continue
    hp, fame, tier = (float(m.get(k)) for k in ("hitpointsmax", "fame", "tier"))
    if min(hp, fame, tier) <= 0 or tier > 8:
        continue
    rows.append(dict(code=code, ko=names["KO-KR"], en=names.get("EN-US") or "",
                     hp=hp, fame=fame, tier=tier))
assert len(rows) > 500 and len({r["code"] for r in rows}) == len(rows)
rows.sort(key=lambda r: r["ko"])
Path("src/lib/albion/game-mobs.json").write_text(json.dumps(dict(revision=revision, rows=rows),
    ensure_ascii=False, separators=(",", ":")).replace("},{", "},\n{") + "\n")
print(len(rows), len({r["ko"] for r in rows}))
