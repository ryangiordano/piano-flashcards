import type { ParticleHandle } from "./Particles";

/** Must match the class the staff puts on the main note's SVG group. */
export const NOTE_SELECTOR = ".note-main";

export function burstAtNote(handle: ParticleHandle | null, combo: number, root: ParentNode = document) {
  const rect = root.querySelector(NOTE_SELECTOR)?.getBoundingClientRect();
  if (rect) handle?.burst(rect.left + rect.width / 2, rect.top + rect.height / 2, combo);
}
