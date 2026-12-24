import { useId } from "react";
import { HOLES, type Fingering, type HoleId } from "./fingerings";
import "./ocarina.css";

/** Positions as the player sees it: mouthpiece toward them, tail to the right. The thumb holes are drawn apart, below the tail. */
const PLACES: Record<HoleId, { x: number; y: number; r: number }> = {
  L1: { x: 104, y: 447, r: 22 },
  L2: { x: 188, y: 398, r: 27 },
  LS: { x: 232, y: 436, r: 12 },
  L3: { x: 273, y: 332, r: 22 },
  L4: { x: 333, y: 247, r: 22 },
  R1: { x: 408, y: 351, r: 22 },
  R2: { x: 473, y: 270, r: 19 },
  RS: { x: 440, y: 236, r: 12 },
  R3: { x: 534, y: 196, r: 19 },
  R4: { x: 617, y: 150, r: 18 },
  LT: { x: 505, y: 575, r: 27 },
  RT: { x: 605, y: 575, r: 27 },
};

/** An illustration rather than a likeness: only the hole positions have to match the real thing. */
const BODY = "M40 468 C24 398 112 362 200 312 C292 258 362 156 500 106 C600 70 700 34 738 58 C768 80 736 136 690 190 C602 294 520 398 420 466 C332 526 226 556 136 538 C78 526 50 508 40 468 Z";
const MOUTHPIECE = "M256 512 C284 556 290 604 282 668 Q316 684 350 668 C342 602 354 540 392 478 Z";
const SHINE = "M92 420 C130 374 196 350 258 306 M392 184 C450 134 540 104 640 76";

interface Props {
  /** Null draws the holes blank: a rest, or a note out of range. */
  fingering: Fingering | null;
  /** Holes to ring because the finger on them is about to move. */
  moving?: HoleId[];
  label: string;
}

export function OcarinaDiagram({ fingering, moving = [], label }: Props) {
  const glaze = useId();
  return (
    <svg className="ocarina" viewBox="0 20 760 700" role="img" aria-label={label}>
      <linearGradient id={glaze} x1="0" y1="0" x2="0.35" y2="1">
        <stop offset="0" stopColor="#d6ecff" />
        <stop offset="1" stopColor="#8fbdf0" />
      </linearGradient>
      <path className="ocarina-body" d={MOUTHPIECE} fill={`url(#${glaze})`} />
      <path className="ocarina-band" d="M276 590 Q318 604 348 590 L346 622 Q316 636 281 622 Z" />
      <path className="ocarina-body" d={BODY} fill={`url(#${glaze})`} />
      <path className="ocarina-shine" d={SHINE} />
      <rect className="ocarina-thumbs" x={450} y={520} width={210} height={110} rx={55} />
      <text className="ocarina-caption" x={555} y={662}>thumbs (back)</text>
      {HOLES.map((id) => {
        const { x, y, r } = PLACES[id];
        const cover = fingering?.[id];
        return (
          <g key={id} className={`ocarina-hole ${id.startsWith("L") ? "left" : "right"} ${cover ?? "blank"}`} data-hole={id} data-cover={cover ?? "blank"}>
            <circle cx={x} cy={y} r={r} />
            {cover === "half" && <path d={`M ${x} ${y - r} A ${r} ${r} 0 0 0 ${x} ${y + r} Z`} />}
            {moving.includes(id) && <circle className="ocarina-moving" cx={x} cy={y} r={r + 11} />}
          </g>
        );
      })}
    </svg>
  );
}
