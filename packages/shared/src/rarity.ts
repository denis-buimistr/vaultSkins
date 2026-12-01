export interface RarityInfo {
  id: string;
  order: number;
  color: string;
  label: { en: string; ru: string };
}

export const RARITIES: Record<string, RarityInfo> = {
  rarity_common_weapon: { id: 'rarity_common_weapon', order: 0, color: '#b0c3d9', label: { en: 'Consumer', ru: 'Ширпотреб' } },
  rarity_uncommon_weapon: { id: 'rarity_uncommon_weapon', order: 1, color: '#5e98d9', label: { en: 'Industrial', ru: 'Промышленное' } },
  rarity_rare_weapon: { id: 'rarity_rare_weapon', order: 2, color: '#4b69ff', label: { en: 'Mil-Spec', ru: 'Армейское' } },
  rarity_mythical_weapon: { id: 'rarity_mythical_weapon', order: 3, color: '#8847ff', label: { en: 'Restricted', ru: 'Запрещённое' } },
  rarity_legendary_weapon: { id: 'rarity_legendary_weapon', order: 4, color: '#d32ce6', label: { en: 'Classified', ru: 'Засекреченное' } },
  rarity_ancient_weapon: { id: 'rarity_ancient_weapon', order: 5, color: '#eb4b4b', label: { en: 'Covert', ru: 'Тайное' } },
  rare_special: { id: 'rare_special', order: 6, color: '#e4ae39', label: { en: 'Rare Special', ru: 'Особо редкое' } },
  contraband: { id: 'contraband', order: 7, color: '#e4ae39', label: { en: 'Contraband', ru: 'Контрабанда' } },
};

export function rarityInfo(id: string): RarityInfo {
  return RARITIES[id] ?? RARITIES.rarity_common_weapon;
}

export const WEARS = [
  { code: 'FN', name: 'Factory New', ru: 'Прямо с завода' },
  { code: 'MW', name: 'Minimal Wear', ru: 'Немного поношенное' },
  { code: 'FT', name: 'Field-Tested', ru: 'После полевых' },
  { code: 'WW', name: 'Well-Worn', ru: 'Поношенное' },
  { code: 'BS', name: 'Battle-Scarred', ru: 'Закалённое в боях' },
] as const;

export type WearCode = (typeof WEARS)[number]['code'];

export function wearCodeFromName(name: string): WearCode | null {
  const w = WEARS.find((x) => name.endsWith(`(${x.name})`));
  return w ? w.code : null;
}
