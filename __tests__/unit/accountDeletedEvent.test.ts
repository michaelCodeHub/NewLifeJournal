import { trackEvent } from '../../services/monitoring/analytics';
import { resetPrivacyChoices } from '../../services/monitoring/privacy';

const mockCallable = jest.fn();
jest.mock('firebase/functions', () => ({
  httpsCallable: () => (...a: unknown[]) => mockCallable(...a),
  FunctionsError: class extends Error {},
}));
jest.mock('../../config/firebase', () => ({ functions: {} }));
jest.mock('../../services/monitoring/analytics', () => ({ trackEvent: jest.fn() }));
jest.mock('../../services/monitoring/privacy', () => ({ resetPrivacyChoices: jest.fn() }));

import { deleteMyAccount } from '../../services/firebase/accountService';

beforeEach(() => jest.clearAllMocks());

describe('account_deleted', () => {
  it('fires once the server deletes the account, before consent is reset', async () => {
    const order: string[] = [];
    (trackEvent as jest.Mock).mockImplementation((name: string) => order.push(name));
    (resetPrivacyChoices as jest.Mock).mockImplementation(() => order.push('reset'));
    mockCallable.mockResolvedValue({ data: { ok: true } });
    await deleteMyAccount();
    expect(trackEvent).toHaveBeenCalledWith('account_deleted', { success: true });
    expect(order).toEqual(['account_deleted', 'reset']);
  });

  it('does not fire when the delete fails', async () => {
    mockCallable.mockRejectedValue(new Error('internal'));
    await expect(deleteMyAccount()).rejects.toThrow('internal');
    expect(trackEvent).not.toHaveBeenCalled();
  });
});
