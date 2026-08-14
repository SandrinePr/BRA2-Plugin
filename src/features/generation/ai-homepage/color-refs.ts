import type { BrandAnalysisResult } from '../../../../shared/brand-analysis';
import {
  getReadableTextColor,
  getUsableBrandColors,
  parseHexToRgb,
  type RgbColor,
  type UsableBrandColor,
} from '../helpers/colors';

export function resolveColorReference(
  reference: string,
  analysis: BrandAnalysisResult,
): UsableBrandColor | null {
  const ref = reference.trim();
  if (!ref) {
    return null;
  }

  const usable = getUsableBrandColors(analysis.colors);
  const refLower = ref.toLowerCase();

  const byName = usable.find((color) => color.name.toLowerCase() === refLower);
  if (byName) {
    return byName;
  }

  const byHex = usable.find(
    (color) => color.hex.toLowerCase() === normalizeRefHex(refLower).toLowerCase(),
  );
  if (byHex) {
    return byHex;
  }

  const byRole = resolveColorByRole(refLower, usable);
  if (byRole) {
    return byRole;
  }

  const byPartial = usable.find(
    (color) =>
      color.name.toLowerCase().includes(refLower) ||
      refLower.includes(color.name.toLowerCase()) ||
      `${color.name} ${color.usage}`.toLowerCase().includes(refLower),
  );
  if (byPartial) {
    return byPartial;
  }

  const parsed = parseHexToRgb(reference);
  if (!parsed) {
    return null;
  }

  return usable.find((color) => colorsEqual(color.rgb, parsed)) ?? null;
}

export function resolveFillColor(
  reference: string,
  analysis: BrandAnalysisResult,
  fallback: RgbColor,
): RgbColor {
  return resolveColorReference(reference, analysis)?.rgb ?? fallback;
}

export function resolveTextColor(
  reference: string,
  analysis: BrandAnalysisResult,
  background: RgbColor,
  brandCandidates?: RgbColor[],
): RgbColor {
  const explicit = resolveColorReference(reference, analysis);
  if (explicit) {
    return explicit.rgb;
  }

  return getReadableTextColor(background, {
    candidates: brandCandidates,
  });
}

function resolveColorByRole(
  refLower: string,
  colors: UsableBrandColor[],
): UsableBrandColor | null {
  if (colors.length === 0) {
    return null;
  }

  const used = new Set<number>();
  const pick = (
    predicate: (color: UsableBrandColor) => boolean,
  ): UsableBrandColor | null => {
    const index = colors.findIndex((color, i) => !used.has(i) && predicate(color));
    if (index < 0) {
      return null;
    }
    used.add(index);
    return colors[index];
  };

  const roleMatchers: Array<{ pattern: RegExp; pick: () => UsableBrandColor | null }> = [
    {
      pattern: /^primary$|primary|hoofd|merk|brand|main/i,
      pick: () =>
        pick((color) =>
          /primary|hoofd|merk|brand|main|black|zwart/i.test(`${color.name} ${color.usage}`),
        ) ?? colors[0] ?? null,
    },
    {
      pattern: /^secondary$|secondary|secundair/i,
      pick: () =>
        pick((color) =>
          /secondary|secundair|dark.?grey|donker.?grijs/i.test(
            `${color.name} ${color.usage} ${color.hex}`,
          ),
        ) ?? colors[1] ?? null,
    },
    {
      pattern: /^accent$|accent|cta|highlight|gold|actie/i,
      pick: () =>
        pick((color) =>
          /accent|cta|highlight|gold|bruin|brown|actie/i.test(
            `${color.name} ${color.usage} ${color.hex}`,
          ),
        ),
    },
    {
      pattern: /^background$|background|achtergrond/i,
      pick: () =>
        pick((color) =>
          /background|achtergrond/i.test(`${color.name} ${color.usage}`),
        ),
    },
    {
      pattern: /^surface$|surface|beige|cream|off.?white/i,
      pick: () =>
        pick((color) =>
          /surface|beige|cream|off.?white|F7F5F2|F2EEE8/i.test(
            `${color.name} ${color.usage} ${color.hex}`,
          ),
        ),
    },
    {
      pattern: /^neutral$|neutral|grey|gray|grijs/i,
      pick: () =>
        pick((color) =>
          /neutral|grey|gray|grijs/i.test(`${color.name} ${color.usage}`),
        ),
    },
    {
      pattern: /^text$|text|ink|type/i,
      pick: () =>
        pick((color) =>
          /text|ink|type|zwart|black|donker/i.test(`${color.name} ${color.usage}`),
        ),
    },
    {
      pattern: /^light$|light|wit|white/i,
      pick: () =>
        pick((color) =>
          /light|wit|white|F7F5F2/i.test(`${color.name} ${color.usage} ${color.hex}`),
        ),
    },
    {
      pattern: /^dark$|dark|donker/i,
      pick: () =>
        pick((color) =>
          /dark|donker|zwart|black/i.test(`${color.name} ${color.usage}`),
        ),
    },
  ];

  for (const matcher of roleMatchers) {
    if (matcher.pattern.test(refLower)) {
      const match = matcher.pick();
      if (match) {
        return match;
      }
    }
  }

  return null;
}

function normalizeRefHex(value: string): string {
  const cleaned = value.startsWith('#') ? value : `#${value}`;
  return cleaned.toUpperCase();
}

function colorsEqual(a: RgbColor, b: RgbColor): boolean {
  return (
    Math.abs(a.r - b.r) < 0.002 &&
    Math.abs(a.g - b.g) < 0.002 &&
    Math.abs(a.b - b.b) < 0.002
  );
}

export { STRUCTURAL } from '../helpers/colors';
