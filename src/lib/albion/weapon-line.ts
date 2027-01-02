export function inferWeaponLine(code: string): string {
  const id = code.toUpperCase();
  if (/AXE|BEARPAWS|HALBERD|^2H_SCYTHE/.test(id)) return "도끼";
  if (/SWORD|CLAYMORE|CLEAVER|SCIMITAR/.test(id)) return "검";
  if (/DAGGER|CLAW|RAPIER|SICKLE/.test(id)) return "단검";
  if (/SPEAR|GLAIVE|TRIDENT|HARPOON/.test(id)) return "창";
  if (/BOW/.test(id) && !/CROSSBOW/.test(id)) return "활";
  if (/CROSSBOW/.test(id)) return "석궁";
  if (/FIRESTAFF|FIRE_RINGPAIR|INFERNO/.test(id)) return "화염 지팡이";
  if (/FROSTSTAFF|ICECRYSTAL|GLACIAL|ICEGAUNTLETS/.test(id)) return "냉기 지팡이";
  if (/CURSEDSTAFF|DEMONIC|SKULLORB/.test(id)) return "저주 지팡이";
  if (/HOLY|DIVINE/.test(id)) return "신성 지팡이";
  if (/NATURE|WILDSTAFF/.test(id)) return "자연 지팡이";
  if (/ARCANE|ENIGMATIC/.test(id)) return "비전 지팡이";
  if (/MACE|FLAIL|ROCKMACE/.test(id)) return "메이스";
  if (/HAMMER|RAM_KEEPER/.test(id)) return "해머";
  if (
    /QUARTERSTAFF|COMBATSTAFF|DOUBLEBLADED|IRONCLAD|TWINSCYTHE|ROCKSTAFF/.test(
      id,
    )
  )
    return "쿼터스태프";
  if (/KNUCKLES|IRONGAUNTLETS/.test(id)) return "전투 장갑";
  if (/SHAPESHIFTER/.test(id)) return "변신 지팡이";
  return "기타";
}
