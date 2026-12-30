"""Generate equipment data from matching ao-data/ao-bin-dumps XML files."""
from pathlib import Path
import json
import re
import sys
from xml.etree import ElementTree as ET

items, localization, revision = sys.argv[1:]
assert re.fullmatch("[a-f0-9]{40}", revision)
labels = {}
for _, node in ET.iterparse(localization):
    if node.tag != "tu":
        continue
    key = node.get("tuid", "")
    if key.startswith(("@ITEMS_", "@SPELLS_")) and not key.endswith("_DESC"):
        labels[key] = {x.get("{http://www.w3.org/XML/1998/namespace}lang"): x.findtext("seg")
                       for x in node.findall("tuv")}
    node.clear()
raw = {x.get("uniquename"): x for x in ET.parse(items).getroot() if x.get("uniquename")}

def label(code, prefix="@ITEMS_"):
    d = labels.get(prefix + code, {})
    return d.get("KO-KR") or d.get("EN-US") or code

def spells(code, visited=()):
    assert code not in visited
    node = raw[code].find("craftingspelllist")
    if node is None:
        return {}
    ref = node.get("reference")
    skills = spells(ref, visited + (code,)) if ref in raw else {}
    for skill in node:
        name = skill.get("uniquename")
        if not name:
            continue
        if skill.tag == "removespell":
            skills.pop(name, None)
        elif skill.tag == "craftspell":
            skills[name] = skill.get("slots", "")
    return skills

slots = dict(mainhand="w",offhand="o",armor="a",head="h",shoes="s",cape="c")
rows = []
for code, x in sorted(raw.items()):
    if not re.fullmatch("T[4-8]_[A-Z0-9_]+",code) or x.get("slottype") not in slots:
        continue
    if not x.get("itempower") or label(code)==code or x.get("showinmarketplace")=="false":
        continue
    recipes = [[label(m.get("uniquename"))+" × "+m.get("count","1") for m in recipe.findall("craftresource") if m.get("uniquename")] for recipe in x.findall("craftingrequirements")]
    stats = {title: float(x.get(k)) for k,title in [("attackdamage","공격력"),("attackspeed","공격 속도"),("attackrange","사거리"),("physicalarmor","물리 방어"),("magicresistance","마법 저항"),("hitpointsmax","체력"),("weight","무게")] if float(x.get(k,"0"))}
    powers = [int(x.get("itempower"))]
    for enchant in x.findall("enchantments/enchantment"):
        if int(enchant.get("enchantmentlevel"))==len(powers) and enchant.get("itempower"):
            powers.append(int(enchant.get("itempower")))
    rows.append(dict(id=code,name=label(code),slot=slots[x.get("slottype")],ip=powers,stats=stats,
        skills=[(slot+"번 · " if slot else "")+label(k,"@SPELLS_") for k,slot in spells(code).items()],
        recipes=[" · ".join(r) for r in recipes if r]))
assert len(rows)>1000
assert next(r for r in rows if r["id"]=="T4_MAIN_SWORD")["ip"][0]==700
Path("src/lib/albion/equipment.json").write_text(json.dumps(dict(revision=revision,rows=rows),ensure_ascii=False,separators=(",",":")).replace('},{"id"', '},\n{"id"')+"\n")
print(len(rows))

index = {r["id"][3:]: r["name"].split(" ",1)[-1] for r in rows if r["id"].startswith("T6_")}
Path("src/lib/albion/gear-index.json").write_text(json.dumps(index,ensure_ascii=False,indent=2)+"\n")
Path("src/lib/albion/ip.json").write_text(json.dumps({r["id"]:r["ip"] for r in rows},separators=(",",":"))+"\n")
