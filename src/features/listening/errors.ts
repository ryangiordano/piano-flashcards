const BLOCKED = /denied|notallowed|permission/i;

export function describeMicError(message: string): string {
  return BLOCKED.test(message)
    ? "Microphone is blocked. In Safari tap the aA button → Website Settings → Microphone → Allow, then reload."
    : message;
}
