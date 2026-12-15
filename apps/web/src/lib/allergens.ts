import type { MessageKey, TFunction } from "../i18n";

export const ALLERGEN_KEYS = ["milk", "nuts", "peanuts", "gluten", "egg", "soy", "sesame", "fish"] as const;

export function allergenLabel(a: string, t: TFunction): string {
  return (ALLERGEN_KEYS as readonly string[]).includes(a) ? t(`allergen.${a}` as MessageKey) : a;
}
