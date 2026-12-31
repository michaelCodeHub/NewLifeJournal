import { collection, getDocs, writeBatch } from 'firebase/firestore';
import { recalculateEntryWeeks } from '../../services/firebase/pregnancyService';

/** The timeline groups by the stored week, so a new due date must re-week kick sessions too. */
it('re-weeks kick sessions with the other entries when the due date changes', async () => {
  const update = jest.fn();
  (collection as jest.Mock).mockImplementation((_db, ...parts: string[]) => parts[parts.length - 1]);
  (getDocs as jest.Mock).mockImplementation(async (name: string) => ({
    docs: [{ ref: name, data: () => ({ week: 20, date: { toDate: () => new Date(2026, 11, 1) } }) }],
  }));
  (writeBatch as jest.Mock).mockReturnValue({ update, commit: jest.fn(async () => {}) });

  await recalculateEntryWeeks('u', 'p', () => 21);
  expect(update.mock.calls).toEqual([
    ['hospitalVisits', { week: 21 }],
    ['symptoms', { week: 21 }],
    ['milestones', { week: 21 }],
    ['kickSessions', { week: 21 }],
  ]);
});
