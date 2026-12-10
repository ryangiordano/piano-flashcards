import { COMBO_CAP } from "../drill";

export type ComboTier = "none" | "warm" | "hot" | "max";

export function comboTier(combo: number): ComboTier {
  if (combo >= COMBO_CAP) return "max";
  if (combo >= 10) return "hot";
  if (combo >= 5) return "warm";
  return "none";
}
