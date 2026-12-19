/** Baby name after the birth (Priya, v1): pregnancy.babyName → linked baby's name → "Your baby". */
import { babyDisplayName } from '../../lib/arrival';

const babies = [
  { id: 'b1', name: 'Mia' },
  { id: 'b2', name: 'Leo' },
];

describe('babyDisplayName', () => {
  it('uses the name given in the pregnancy first', () => {
    expect(babyDisplayName({ babyName: 'Ava', transitionedToBabyId: 'b1' }, babies)).toBe('Ava');
    expect(babyDisplayName({ babyName: '  Ava ' }, babies)).toBe('Ava');
  });

  it("then the linked baby's name", () => {
    expect(babyDisplayName({ transitionedToBabyId: 'b2' }, babies)).toBe('Leo');
    expect(babyDisplayName({ babyName: '   ', transitionedToBabyId: 'b1' }, babies)).toBe('Mia');
  });

  it('then "Your baby"', () => {
    expect(babyDisplayName({}, babies)).toBe('Your baby');
    expect(babyDisplayName({ transitionedToBabyId: 'gone' }, babies)).toBe('Your baby');
    expect(babyDisplayName({ transitionedToBabyId: 'b1' }, [])).toBe('Your baby'); // babies not loaded yet
    expect(babyDisplayName({ transitionedToBabyId: 'b1' }, [{ id: 'b1', name: ' ' }])).toBe('Your baby');
  });

  it('only the linked baby, never another of the user\'s babies', () => {
    expect(babyDisplayName({ transitionedToBabyId: 'b3' }, babies)).toBe('Your baby');
  });
});
