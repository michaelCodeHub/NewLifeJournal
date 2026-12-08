import { AI_ERROR_COPY, friendlyAiError } from '../../services/ai/errors';
import { AiChatError } from '../../services/ai/streamAiChat';

/** QA F-07: the chat banner never shows a raw code like "internal". */

class FakeFunctionsError extends Error {
  constructor(readonly code: string, message: string) {
    super(message);
  }
}

describe('friendlyAiError', () => {
  it('maps a raw "internal" failure (QA AI-11) to friendly copy', () => {
    expect(friendlyAiError(new FakeFunctionsError('functions/internal', 'internal'))).toBe(AI_ERROR_COPY.generic);
    expect(friendlyAiError(new AiChatError('INTERNAL', 'internal'))).toBe(AI_ERROR_COPY.generic);
  });

  it("shows the server's own wording for limits, validation and update-the-app", () => {
    const limit = "You've reached today's message limit. It resets tomorrow.";
    expect(friendlyAiError(new AiChatError(limit, 'resource-exhausted'))).toBe(limit);
    const tooLong = 'This conversation is too long. Start a new chat to continue.';
    expect(friendlyAiError(new FakeFunctionsError('functions/invalid-argument', tooLong))).toBe(tooLong);
    const update = 'Please update the app to keep using the assistant.';
    expect(friendlyAiError(new AiChatError(update, 'failed-precondition'))).toBe(update);
  });

  it('hides request-shape messages only a broken client can trigger', () => {
    expect(friendlyAiError(new AiChatError('messages[] is required.', 'invalid-argument'))).toBe(AI_ERROR_COPY.generic);
    expect(
      friendlyAiError(new AiChatError('Each message needs role "user" or "assistant" and text content.', 'invalid-argument'))
    ).toBe(AI_ERROR_COPY.generic);
    // The person-facing invalid-argument messages still come through.
    const images = 'Images must be JPEG, PNG, WebP or GIF and under 3 MB.';
    expect(friendlyAiError(new AiChatError(images, 'invalid-argument'))).toBe(images);
    const last = 'The last message must be from the user.';
    expect(friendlyAiError(new AiChatError(last, 'invalid-argument'))).toBe(last);
  });

  it('hides server configuration messages', () => {
    expect(friendlyAiError(new AiChatError('CUSTOM_AI_URL is not configured.', 'failed-precondition'))).toBe(AI_ERROR_COPY.generic);
    expect(friendlyAiError(new AiChatError('Unknown AI provider: foo', 'failed-precondition'))).toBe(AI_ERROR_COPY.generic);
  });

  it('covers timeouts, sign-in, offline and anything unexpected', () => {
    expect(friendlyAiError(new FakeFunctionsError('functions/deadline-exceeded', 'deadline-exceeded'))).toBe(AI_ERROR_COPY.timeout);
    expect(friendlyAiError(new FakeFunctionsError('functions/unauthenticated', 'unauthenticated'))).toBe(AI_ERROR_COPY.signedOut);
    expect(friendlyAiError(new TypeError('Network request failed'))).toBe(AI_ERROR_COPY.offline);
    expect(friendlyAiError(new Error('Missing or insufficient permissions.'))).toBe(AI_ERROR_COPY.generic);
    expect(friendlyAiError(undefined)).toBe(AI_ERROR_COPY.generic);
    expect(friendlyAiError('boom')).toBe(AI_ERROR_COPY.generic);
  });
});
