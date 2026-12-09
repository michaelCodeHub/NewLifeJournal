import { validateBloodPressure } from '../../lib/journal';

/** QA F-03: systolic 60–250, diastolic 30–150, systolic above diastolic. */
describe('validateBloodPressure', () => {
  it('accepts empty (the field is optional) and normal readings, spaces allowed', () => {
    expect(validateBloodPressure('')).toBeUndefined();
    expect(validateBloodPressure('   ')).toBeUndefined();
    expect(validateBloodPressure('120/80')).toBeUndefined();
    expect(validateBloodPressure(' 118 / 76 ')).toBeUndefined();
  });

  it('keeps the format check', () => {
    expect(validateBloodPressure('120')).toBe('Use the format 120/80');
    expect(validateBloodPressure('120-80')).toBe('Use the format 120/80');
    expect(validateBloodPressure('1200/80')).toBe('Use the format 120/80');
    expect(validateBloodPressure('abc/80')).toBe('Use the format 120/80');
  });

  it('accepts the range edges', () => {
    expect(validateBloodPressure('60/30')).toBeUndefined();
    expect(validateBloodPressure('250/150')).toBeUndefined();
  });

  it('rejects systolic outside 60–250', () => {
    expect(validateBloodPressure('59/40')).toBe('Top number should be 60–250');
    expect(validateBloodPressure('251/90')).toBe('Top number should be 60–250');
  });

  it('rejects diastolic outside 30–150 (QA case: 400/20 is caught)', () => {
    expect(validateBloodPressure('120/29')).toBe('Bottom number should be 30–150');
    expect(validateBloodPressure('200/151')).toBe('Bottom number should be 30–150');
    expect(validateBloodPressure('400/20')).toBe('Top number should be 60–250');
  });

  it('requires systolic above diastolic', () => {
    expect(validateBloodPressure('80/80')).toBe('Top number should be higher than the bottom one');
    expect(validateBloodPressure('80/120')).toBe('Top number should be higher than the bottom one');
  });
});
