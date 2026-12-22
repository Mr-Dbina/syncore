import { contrastRatio } from '../contrast';
import { darkColors, lightColors, projectTints, type ThemeColors, type ProjectTint } from '../tokens';

interface Pair {
  name: string;
  fg: string;
  bg: string;
  min: number;
}

function pairsFor(colors: ThemeColors, tints: ProjectTint[]): Pair[] {
  return [
    { name: 'text on bg', fg: colors.text, bg: colors.bg, min: 4.5 },
    { name: 'text-muted on bg', fg: colors.textMuted, bg: colors.bg, min: 4.5 },
    { name: 'text-muted on surface-2', fg: colors.textMuted, bg: colors.surface2, min: 4.5 },
    { name: 'on-accent on accent', fg: colors.onAccent, bg: colors.accent, min: 4.5 },
    { name: 'accent on bg', fg: colors.accent, bg: colors.bg, min: 4.5 },
    { name: 'accent on surface', fg: colors.accent, bg: colors.surface, min: 4.5 },
    { name: 'accent-hover on bg', fg: colors.accentHover, bg: colors.bg, min: 4.5 },
    { name: 'border-strong on bg', fg: colors.borderStrong, bg: colors.bg, min: 3 },
    { name: 'border-strong on surface', fg: colors.borderStrong, bg: colors.surface, min: 3 },
    { name: 'on-danger on danger', fg: colors.onDanger, bg: colors.danger, min: 4.5 },
    { name: 'success-ink on success-soft', fg: colors.successInk, bg: colors.successSoft, min: 4.5 },
    { name: 'warning-ink on warning-soft', fg: colors.warningInk, bg: colors.warningSoft, min: 4.5 },
    { name: 'danger-ink on danger-soft', fg: colors.dangerInk, bg: colors.dangerSoft, min: 4.5 },
    { name: 'text on auth-bg', fg: colors.text, bg: colors.authBg, min: 4.5 },
    { name: 'text-muted on auth-bg', fg: colors.textMuted, bg: colors.authBg, min: 4.5 },
    { name: 'danger on auth-bg', fg: colors.danger, bg: colors.authBg, min: 4.5 },
    { name: 'brand on auth-bg', fg: colors.brand, bg: colors.authBg, min: 4.5 },
    { name: 'brand on bg', fg: colors.brand, bg: colors.bg, min: 4.5 },
    { name: 'on-brand on brand', fg: colors.onBrand, bg: colors.brand, min: 4.5 },
    { name: 'on-brand on brand-pressed', fg: colors.onBrand, bg: colors.brandPressed, min: 4.5 },
    { name: 'border-strong on auth-bg', fg: colors.borderStrong, bg: colors.authBg, min: 3 },
    ...tints.map((tint) => ({
      name: `${tint.name} ink on ${tint.name} base`,
      fg: tint.ink,
      bg: tint.base,
      min: 4.5,
    })),
  ];
}

describe('Dog Coat contrast', () => {
  test.each([
    ['light', lightColors, projectTints.light],
    ['dark', darkColors, projectTints.dark],
  ] as const)('%s palette meets every contrast minimum', (_scheme, colors, tints) => {
    const failures = pairsFor(colors, tints)
      .filter((pair) => contrastRatio(pair.fg, pair.bg) < pair.min)
      .map((pair) => `${pair.name}: ${contrastRatio(pair.fg, pair.bg).toFixed(2)} < ${pair.min}`);
    expect(failures).toEqual([]);
  });

  test('light accent on accent-soft is reserved for icons; accent-hover is text-safe', () => {
    expect(contrastRatio(lightColors.accent, lightColors.accentSoft)).toBeLessThan(4.5);
    expect(contrastRatio(lightColors.accentHover, lightColors.accentSoft)).toBeGreaterThanOrEqual(4.5);
  });
});
