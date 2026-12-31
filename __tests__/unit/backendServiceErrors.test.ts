/** QA F-07: a failed aiChat callable keeps its code, so the chat can word it for people. */

const mockCall = jest.fn();
jest.mock('firebase/functions', () => {
  class FunctionsError extends Error {
    code: string;
    constructor(errCode: string, message: string) {
      super(message);
      this.code = errCode;
    }
  }
  return { FunctionsError, httpsCallable: () => (...args: unknown[]) => mockCall(...args), getFunctions: jest.fn(), connectFunctionsEmulator: jest.fn() };
});
jest.mock('../../config/firebase', () => ({ functions: {}, db: {}, auth: {} }));

import { FunctionsError } from 'firebase/functions';
import { BackendAIService } from '../../services/ai/providers/backendService';
import { AiChatError } from '../../services/ai/streamAiChat';
import { AI_ERROR_COPY, friendlyAiError } from '../../services/ai/errors';

const request = { messages: [{ role: 'user' as const, content: 'Is this normal?' }] };

it('rethrows a callable failure as AiChatError with its code, and the banner gets friendly copy', async () => {
  mockCall.mockRejectedValueOnce(new (FunctionsError as any)('functions/internal', 'internal'));
  const err = await new BackendAIService().sendMessage(request as any).catch((e) => e);
  expect(err).toBeInstanceOf(AiChatError);
  expect(err.code).toBe('internal');
  expect(friendlyAiError(err)).toBe(AI_ERROR_COPY.generic);
});

it("keeps the server's wording for the free-tier cap", async () => {
  const msg = "You've used all 10 free AI messages this month. Upgrade to Plus for unlimited answers.";
  mockCall.mockRejectedValueOnce(new (FunctionsError as any)('functions/resource-exhausted', msg));
  const err = await new BackendAIService().sendMessage(request as any).catch((e) => e);
  expect(err.code).toBe('resource-exhausted');
  expect(friendlyAiError(err)).toBe(msg);
});

it("sends the phone's time zone for the pregnancy week, but not in baby mode", async () => {
  mockCall.mockClear();
  mockCall.mockResolvedValue({ data: { content: 'ok' } });
  await new BackendAIService().sendMessage(request as any);
  expect(mockCall.mock.calls[0][0].timeZone).toBe(Intl.DateTimeFormat().resolvedOptions().timeZone);
  await new BackendAIService().sendMessage({ ...request, babyId: 'b1' } as any);
  expect(mockCall.mock.calls[1][0]).not.toHaveProperty('timeZone');
});
