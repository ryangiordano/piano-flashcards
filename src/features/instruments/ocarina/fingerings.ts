/**
 * 12-hole Alto C with one subhole beside each middle finger.
 * L1-L4 and R1-R4 run index to pinky; LS/RS are the subholes, LT/RT the thumb holes on the back.
 */
export const HOLES = ["L1", "L2", "L3", "L4", "LS", "LT", "R1", "R2", "R3", "R4", "RS", "RT"] as const;
export type HoleId = (typeof HOLES)[number];
export type Cover = "closed" | "half" | "open";
export type Fingering = Record<HoleId, Cover>;

/** A4 to F6, inclusive. */
export const OCARINA_RANGE = { lo: 69, hi: 89 };

/*
 * The holes lifted for each note; everything else stays covered. C5 upward follows
 * https://pureocarinas.com/finger-charts/alto-c. That chart's ocarina has different small holes,
 * so A4-B4 and the half-covered C#5 are the usual technique for this layout rather than from the chart.
 */
const OPEN: Record<number, string> = {
  69: "",
  70: "RS",
  71: "LS",
  72: "LS RS",
  73: "LS RS R4/2",
  74: "LS RS R4",
  75: "LS RS R3",
  76: "LS RS R3 R4",
  77: "LS RS R2 R3 R4",
  78: "LS R1 R3 R4",
  79: "LS RS R1 R2 R3 R4",
  80: "LS RS R1 R2 R4 L3",
  81: "LS RS R1 R2 R3 R4 L3",
  82: "LS RS R1 R2 R4 L2 L3",
  83: "LS RS R1 R2 R3 R4 L2 L3",
  84: "LS RS R1 R2 R3 R4 L1 L2 L3",
  85: "LS RS R1 R2 R4 L1 L2 L3 LT",
  86: "LS RS R1 R2 R3 R4 L1 L2 L3 LT",
  87: "LS RS R1 R2 R3 R4 L1 L2 LT RT",
  88: "LS RS R1 R2 R3 R4 L1 L2 L3 LT RT",
  89: "LS RS R1 R2 R3 R4 L1 L2 L3 L4 LT RT",
};

/** Null when the note can't be played. */
export function fingering(midi: number): Fingering | null {
  const open = OPEN[midi];
  if (open === undefined) return null;
  const out = Object.fromEntries(HOLES.map((h) => [h, "closed"])) as Fingering;
  for (const token of open.split(" ").filter(Boolean)) {
    const [hole, half] = token.split("/");
    out[hole as HoleId] = half ? "half" : "open";
  }
  return out;
}

/** The holes a finger has to move on between two fingerings. */
export function changedHoles(from: Fingering, to: Fingering): HoleId[] {
  return HOLES.filter((h) => from[h] !== to[h]);
}
