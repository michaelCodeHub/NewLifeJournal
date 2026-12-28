import { routePattern } from '../../utils/screenName';

describe('routePattern (analytics screen names)', () => {
  it('keeps dynamic segments as their pattern, never the id', () => {
    expect(routePattern(['(pregnancy)', 'comments', '[postId]'])).toBe('/comments/[postId]');
  });

  it('drops route groups and index', () => {
    expect(routePattern(['(pregnancy)', '(tabs)', 'home'])).toBe('/home');
    expect(routePattern(['baby', '(tabs)', 'index'])).toBe('/baby');
    expect(routePattern(['(auth)', 'login'])).toBe('/login');
  });

  it('is "/" for the root', () => {
    expect(routePattern([])).toBe('/');
  });
});
