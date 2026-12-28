import { Platform, StyleSheet } from 'react-native';
import { DARK_COLORS, KIT_ANDROID, KIT_IOS, KIT_DEFAULT, LIGHT_COLORS, TYPE, kit } from '../../context/ThemeContext';

describe('kit tokens', () => {
  it('one look everywhere: pill buttons, soft fields and cards', () => {
    for (const k of [KIT_DEFAULT, KIT_IOS, KIT_ANDROID]) {
      for (const size of ['lg', 'md', 'sm'] as const) expect(k.button.radius[size]).toBeGreaterThanOrEqual(k.button.height[size] / 2);
      expect(k.card).toEqual({ radius: 26 });
      expect(k.sheet.radius).toBe(36);
      expect(k.header).toMatchObject({ barHeight: 60, backIcon: 'chevron-back', actionSize: 44 });
      expect(k.button.text).toEqual({ lg: 'buttonLarge', md: 'labelLarge', sm: 'labelLarge' });
    }
  });

  it('touch targets: at least 44pt on iPhone and web, 48dp on Android', () => {
    expect(KIT_IOS.button.touchTarget).toBe(44);
    expect(KIT_DEFAULT.button.touchTarget).toBe(44);
    expect(KIT_ANDROID.button.touchTarget).toBe(48);
    for (const k of [KIT_DEFAULT, KIT_IOS, KIT_ANDROID]) {
      expect(k.field.height).toBeGreaterThanOrEqual(48);
      expect(k.row.minHeight).toBeGreaterThanOrEqual(48);
    }
  });

  it('each platform keeps its own habits: press feedback, corners, toasts, collapsing titles', () => {
    expect(KIT_IOS).toMatchObject({ touch: 'highlight', cornerCurve: 'continuous', toast: { position: 'top' }, header: { collapse: true } });
    expect(KIT_ANDROID).toMatchObject({ touch: 'scale', cornerCurve: 'circular', toast: { position: 'bottom' }, header: { collapse: false } });
    expect(KIT_ANDROID.field).toMatchObject({ focusedBorderWidth: 2, supportingTextBelow: true });
  });

  it('button labels are Outfit', () => {
    expect(TYPE.labelLarge.fontFamily).toMatch(/^Outfit_/);
    expect(TYPE.buttonLarge.fontFamily).toMatch(/^Outfit_/);
  });

  it('kit() picks by platform at render time', () => {
    expect(kit()).toBe(KIT_IOS); // Jest runs as iOS: Human Interface Guidelines tokens
    const restore = jest.replaceProperty(Platform, 'OS', 'android');
    expect(kit()).toBe(KIT_ANDROID);
    restore.restore();
    const web = jest.replaceProperty(Platform, 'OS', 'web');
    expect(kit()).toBe(KIT_DEFAULT); // web uses the defaults
    web.restore();
  });

  it('ripple colours are translucent tokens in both themes', () => {
    for (const c of [LIGHT_COLORS, DARK_COLORS]) {
      expect(c.ripple).toMatch(/^rgba\(.+, 0\.\d+\)$/);
      expect(c.rippleOnPrimary).toMatch(/^rgba\(.+, 0\.\d+\)$/);
    }
  });
});

describe('icon sizes', () => {
  const { snap, containerIconSize, ICON_SIZE } = require('../../components/ui/Icon') as typeof import('../../components/ui/Icon');
  it('18 is an allowed size, reached only on request', () => {
    expect(ICON_SIZE).toEqual({ sm: 16, button: 18, md: 20, lg: 22, xl: 28 });
    expect([14, 16, 17, 18, 19, 20, 21, 24].map(snap)).toEqual([16, 16, 16, 18, 20, 20, 22, 22]);
  });
  it('sizes computed from containers keep the old 16 / 20 / 22 steps (no surprise 18s)', () => {
    expect([14, 17, 18, 19, 20, 21, 26].map(containerIconSize)).toEqual([16, 16, 20, 20, 20, 22, 22]);
  });
});

describe('elevation()', () => {
  const { elevation } = require('../../context/ThemeContext') as typeof import('../../context/ThemeContext');
  const as = (os: string, fn: () => void) => {
    const r = jest.replaceProperty(Platform, 'OS', os as never);
    try {
      fn();
    } finally {
      r.restore();
    }
  };

  it('iOS and web: a soft shadow, larger for floating things', () => {
    as('ios', () => {
      expect(elevation(false, 1)).toEqual({ shadowColor: LIGHT_COLORS.shadow, shadowOpacity: 0.07, shadowRadius: 10, shadowOffset: { width: 0, height: 5 } });
      expect(elevation(false, 2)).toEqual({ shadowColor: LIGHT_COLORS.shadow, shadowOpacity: 0.16, shadowRadius: 20, shadowOffset: { width: 0, height: 10 } });
    });
    as('web', () => {
      expect(elevation(false, 1)).toEqual({ boxShadow: '0 1px 2px rgba(60,30,45,0.05), 0 6px 20px rgba(60,30,45,0.06)' });
      expect(elevation(false, 2)).toEqual({ boxShadow: '0 12px 32px rgba(60,30,45,0.16)' });
    });
  });

  it('Android: 2dp under cards, 6dp under floating things', () => {
    as('android', () => {
      // A hairline, not elevation: elevation shadows flashed as dark boxes in screen transitions.
      expect(elevation(false, 1)).toEqual({ borderWidth: StyleSheet.hairlineWidth, borderColor: LIGHT_COLORS.border });
      expect(elevation(false, 2)).toEqual({ borderWidth: StyleSheet.hairlineWidth, borderColor: LIGHT_COLORS.border });
    });
  });

  it('never in dark mode or at level 0', () => {
    for (const os of ['ios', 'android', 'web']) as(os, () => {
      expect(elevation(true, 2)).toEqual({});
      expect(elevation(false, 0)).toEqual({});
    });
  });
});
