/**
 * What the chat shows when asking the assistant fails (QA F-07). Never a raw
 * error code ("internal") or developer text: those go to logError, the person
 * gets plain words.
 */

export const AI_ERROR_COPY = {
  generic: 'The assistant is having trouble right now. Please try again in a moment.',
  offline: "Couldn't reach the assistant. Check your connection and try again.",
  timeout: 'The assistant took too long to answer. Please try again.',
  signedOut: 'Sign in to use the assistant.',
  noPregnancy: 'Set up your pregnancy to start asking questions.',
  noBaby: "Add your baby's profile to start asking questions.",
} as const;

/**
 * Codes whose message the aiChat function writes for people (limits, message
 * too long, update the app, provider down): those are shown as-is.
 * See functions/src/aiChat.ts.
 */
const SERVER_WORDED = new Set(['resource-exhausted', 'invalid-argument', 'unauthenticated', 'unavailable', 'failed-precondition']);

/** A sentence for people, not a code, an env var or a stack-trace fragment. */
const looksUserFacing = (msg: string) =>
  msg.length > 12 &&
  /[.!?]$/.test(msg) &&
  !/\b[A-Z][A-Z0-9]*_[A-Z0-9_]+\b/.test(msg) && // ENV_VAR_NAMES
  !/\b(provider|undefined|null|exception|stack|configured)\b/i.test(msg) &&
  // Request-shape checks in aiChat.ts that only a broken client can hit:
  // 'messages[] is required.' and 'Each message needs role "user" or …'.
  !/messages\[\]|role "/.test(msg);

/** The Functions error code ('resource-exhausted', …), without the 'functions/' prefix. */
export const codeOf = (err: any): string | undefined => {
  const raw = typeof err?.code === 'string' ? err.code : undefined;
  return raw?.replace(/^functions\//, '').toLowerCase().replace(/_/g, '-');
};

/** Turns any failure from sending a chat message into copy for the error banner. */
export function friendlyAiError(err: unknown): string {
  const e = err as any;
  const code = codeOf(e);
  const message = typeof e?.message === 'string' ? e.message.trim() : '';

  if (code && SERVER_WORDED.has(code) && looksUserFacing(message)) return message;
  if (code === 'unauthenticated') return AI_ERROR_COPY.signedOut;
  if (code === 'deadline-exceeded') return AI_ERROR_COPY.timeout;
  if (code === 'unavailable') return AI_ERROR_COPY.generic;
  if (!code && /network|failed to fetch|offline|timed? ?out|connection/i.test(message)) return AI_ERROR_COPY.offline;
  return AI_ERROR_COPY.generic;
}
