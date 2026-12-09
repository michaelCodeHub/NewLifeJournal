import { deleteField, doc, writeBatch } from 'firebase/firestore';
import { undoArrival } from '../../services/firebase/pregnancyService';
import { canUndoArrival, linkedBabies, undoArrivalBody, UNDO_ARRIVAL_PREGNANCY_COPY } from '../../lib/arrival';

/** QA F-01: undo "Baby has arrived" fully unlinks the pregnancy and its babies. */

const DELETE = '__deleteField__'; // jest.setup.js: deleteField() returns this marker

describe('undoArrival', () => {
  let update: jest.Mock;
  let del: jest.Mock;
  let commit: jest.Mock;
  beforeEach(() => {
    update = jest.fn();
    del = jest.fn();
    commit = jest.fn(async () => {});
    (writeBatch as jest.Mock).mockReturnValue({ update, delete: del, set: jest.fn(), commit });
    (doc as jest.Mock).mockImplementation((_db, ...path: string[]) => ({ path: path.join('/') }));
  });

  it('after undo, neither document references the other, in one batch', async () => {
    await undoArrival('u1', 'p1', ['b1']);

    expect(commit).toHaveBeenCalledTimes(1);
    expect(del).not.toHaveBeenCalled(); // the baby profile is kept
    expect(update).toHaveBeenCalledTimes(2);

    const byPath = Object.fromEntries(update.mock.calls.map(([ref, data]) => [ref.path, data]));
    expect(byPath['users/u1/pregnancies/p1']).toEqual(
      expect.objectContaining({
        status: 'active',
        completedAt: DELETE,
        birthDate: DELETE,
        transitionedToBabyId: DELETE, // pregnancy no longer points at the baby
      })
    );
    expect(byPath['users/u1/babies/b1']).toEqual(expect.objectContaining({ fromPregnancyId: DELETE })); // nor the baby at it
    expect(Object.keys(byPath['users/u1/babies/b1']).sort()).toEqual(['fromPregnancyId', 'updatedAt']);
    expect(deleteField).toHaveBeenCalled();
  });

  it('unlinks every linked baby once (twins), and works with none', async () => {
    await undoArrival('u1', 'p1', ['b1', 'b2', 'b1']);
    expect(update.mock.calls.map(([ref]) => ref.path)).toEqual([
      'users/u1/pregnancies/p1',
      'users/u1/babies/b1',
      'users/u1/babies/b2',
    ]);

    update.mockClear();
    await undoArrival('u1', 'p1', []);
    expect(update).toHaveBeenCalledTimes(1);
  });

  it('passes a failed commit back to the caller', async () => {
    commit.mockRejectedValueOnce(new Error('permission-denied'));
    await expect(undoArrival('u1', 'p1', ['b1'])).rejects.toThrow('permission-denied');
  });
});

describe('canUndoArrival', () => {
  const p = (id: string, status: 'active' | 'completed') => ({ id, status });

  it('allows a completed pregnancy when none is active', () => {
    expect(canUndoArrival([p('p1', 'completed'), p('p0', 'completed')], 'p1')).toBe(true);
  });
  it('refuses while another pregnancy is active (it would make two active ones)', () => {
    expect(canUndoArrival([p('p1', 'completed'), p('p2', 'active')], 'p1')).toBe(false);
  });
  it('refuses an active or missing pregnancy', () => {
    expect(canUndoArrival([p('p1', 'active')], 'p1')).toBe(false);
    expect(canUndoArrival([p('p1', 'completed')], 'nope')).toBe(false);
    expect(canUndoArrival([p('p1', 'completed')], undefined)).toBe(false);
  });
});

describe('linkedBabies', () => {
  it('finds babies made from the pregnancy, plus the one it points at', () => {
    const babies = [
      { id: 'b1', fromPregnancyId: 'p1' },
      { id: 'b2', fromPregnancyId: 'p1' },
      { id: 'b3' },
      { id: 'b4', fromPregnancyId: 'p9' },
    ];
    expect(linkedBabies({ id: 'p1', transitionedToBabyId: 'b1' }, babies).map((b) => b.id)).toEqual(['b1', 'b2']);
    expect(linkedBabies({ id: 'p1', transitionedToBabyId: 'b3' }, babies).map((b) => b.id)).toEqual(['b1', 'b2', 'b3']);
  });
});

describe('undoArrivalBody (PM-approved copy)', () => {
  it('one baby', () => {
    expect(undoArrivalBody(['Aria'])).toBe(
      "Aria's profile is kept. To remove it, open Profile and tap Aria, then go to Profile → Edit → Remove this baby profile. " +
        UNDO_ARRIVAL_PREGNANCY_COPY
    );
  });
  it('twins', () => {
    expect(undoArrivalBody(['Aria', 'Leo'])).toBe(
      "Aria and Leo's profiles are kept. To remove one, open Profile and tap its name, then go to Profile → Edit → Remove this baby profile. " +
        UNDO_ARRIVAL_PREGNANCY_COPY
    );
    expect(undoArrivalBody(['Aria', 'Leo', 'Mia'])).toMatch(/^Aria, Leo and Mia's profiles are kept\./);
  });
  it('no linked baby: only what happens to the pregnancy', () => {
    expect(undoArrivalBody([])).toBe(UNDO_ARRIVAL_PREGNANCY_COPY);
  });
});
