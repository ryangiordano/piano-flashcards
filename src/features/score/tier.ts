import { COMBO_CAP } from "../drill";

const WARM_AT = 3;
const HOT_AT = 6;

export type ComboTier = "none" | "warm" | "hot" | "max";

export function comboTier(combo: number): ComboTier {
  if (combo >= COMBO_CAP) return "max";
  if (combo >= HOT_AT) return "hot";
  if (combo >= WARM_AT) return "warm";
  return "none";
}
