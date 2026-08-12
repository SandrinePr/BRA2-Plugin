import type { Tool } from '@anthropic-ai/sdk/resources/messages';
import { z } from 'zod';
import type { CampaignVisualPack } from '../../../shared/campaign-visual.js';
import {
  CAMPAIGN_MAX_VARIANTS,
  CAMPAIGN_MIN_VARIANTS,
  CAMPAIGN_VISUAL_FORMATS,
  CAMPAIGN_VISUAL_LAYOUT_VARIANTS,
  normalizeCampaignVisualFormat,
  normalizeCampaignVisualLayoutVariant,
  resolveCampaignFormatSize,
} from '../../../shared/campaign-visual.js';

const variantSchema = z.object({
  variantKey: z.string(),
  variantLabel: z.string(),
  conceptName: z.string(),
  conceptSummary: z.string(),
  format: z.enum(CAMPAIGN_VISUAL_FORMATS),
  width: z.number(),
  height: z.number(),
  designDirection: z.object({
    style: z.string(),
    composition: z.string(),
    imageDirection: z.string(),
    spacingApproach: z.string(),
  }),
  content: z.object({
    eyebrow: z.string(),
    heading: z.string(),
    body: z.string(),
    cta: z.string(),
    footerText: z.string(),
    hook: z.string(),
  }),
  layoutVariant: z.enum(CAMPAIGN_VISUAL_LAYOUT_VARIANTS),
  backgroundColorReference: z.string(),
  accentColorReference: z.string(),
  textColorReference: z.string(),
  imageBrief: z.string(),
});

export const campaignVisualPackSchema = z.object({
  conceptName: z.string(),
  conceptSummary: z.string(),
  campaignAngle: z.string(),
  variants: z
    .array(variantSchema)
    .min(CAMPAIGN_MIN_VARIANTS)
    .max(CAMPAIGN_MAX_VARIANTS),
  warnings: z.array(z.string()),
  missingInformation: z.array(z.string()),
});

export function validateCampaignVisualPlan(value: unknown): CampaignVisualPack {
  if (!value || typeof value !== 'object') {
    return campaignVisualPackSchema.parse(value);
  }

  const root = value as Record<string, unknown>;
  const variantsRaw = Array.isArray(root.variants)
    ? root.variants
    : root.content
      ? [root]
      : [];

  const variants = variantsRaw.map((raw, index) => {
    const variant =
      raw && typeof raw === 'object'
        ? (raw as Record<string, unknown>)
        : {};
    const format = normalizeCampaignVisualFormat(String(variant.format ?? ''));
    const size = resolveCampaignFormatSize(format);
    const content =
      variant.content && typeof variant.content === 'object'
        ? (variant.content as Record<string, unknown>)
        : {};
    const design =
      variant.designDirection && typeof variant.designDirection === 'object'
        ? (variant.designDirection as Record<string, unknown>)
        : {};
    const label =
      String(variant.variantLabel ?? '').trim() ||
      `Variant ${String.fromCharCode(65 + index)}`;

    return {
      variantKey: String(variant.variantKey ?? String.fromCharCode(65 + index)),
      variantLabel: label,
      conceptName: String(
        variant.conceptName ?? root.conceptName ?? label,
      ),
      conceptSummary: String(variant.conceptSummary ?? ''),
      format,
      width: size.width,
      height: size.height,
      designDirection: {
        style: String(design.style ?? 'commercial'),
        composition: String(design.composition ?? 'ad'),
        imageDirection: String(design.imageDirection ?? 'fotografie'),
        spacingApproach: String(design.spacingApproach ?? 'compact'),
      },
      content: {
        eyebrow: String(content.eyebrow ?? ''),
        heading: String(content.heading ?? ''),
        body: String(content.body ?? ''),
        cta: String(content.cta ?? 'Meer info'),
        footerText: '',
        hook: String(content.hook ?? content.eyebrow ?? ''),
      },
      layoutVariant: normalizeCampaignVisualLayoutVariant(
        String(variant.layoutVariant ?? ''),
      ),
      backgroundColorReference: String(
        variant.backgroundColorReference ?? 'Primary',
      ),
      accentColorReference: String(variant.accentColorReference ?? 'Primary'),
      textColorReference: String(variant.textColorReference ?? 'Primary'),
      imageBrief: String(variant.imageBrief ?? ''),
    };
  });

  return campaignVisualPackSchema.parse({
    conceptName: String(root.conceptName ?? 'Meta Campaign'),
    conceptSummary: String(root.conceptSummary ?? ''),
    campaignAngle: String(root.campaignAngle ?? ''),
    variants,
    warnings: Array.isArray(root.warnings) ? root.warnings.map(String) : [],
    missingInformation: Array.isArray(root.missingInformation)
      ? root.missingInformation.map(String)
      : [],
  });
}

const variantToolSchema = {
  type: 'object',
  additionalProperties: false,
  required: [
    'variantKey',
    'variantLabel',
    'conceptName',
    'conceptSummary',
    'format',
    'width',
    'height',
    'designDirection',
    'content',
    'layoutVariant',
    'backgroundColorReference',
    'accentColorReference',
    'textColorReference',
    'imageBrief',
  ],
  properties: {
    variantKey: { type: 'string' },
    variantLabel: { type: 'string' },
    conceptName: { type: 'string' },
    conceptSummary: { type: 'string' },
    format: { type: 'string', enum: [...CAMPAIGN_VISUAL_FORMATS] },
    width: { type: 'number' },
    height: { type: 'number' },
    designDirection: {
      type: 'object',
      additionalProperties: false,
      required: ['style', 'composition', 'imageDirection', 'spacingApproach'],
      properties: {
        style: { type: 'string' },
        composition: { type: 'string' },
        imageDirection: { type: 'string' },
        spacingApproach: { type: 'string' },
      },
    },
    content: {
      type: 'object',
      additionalProperties: false,
      required: ['eyebrow', 'heading', 'body', 'cta', 'footerText', 'hook'],
      properties: {
        eyebrow: { type: 'string' },
        heading: { type: 'string' },
        body: { type: 'string' },
        cta: { type: 'string' },
        footerText: { type: 'string' },
        hook: { type: 'string' },
      },
    },
    layoutVariant: {
      type: 'string',
      enum: [...CAMPAIGN_VISUAL_LAYOUT_VARIANTS],
    },
    backgroundColorReference: { type: 'string' },
    accentColorReference: { type: 'string' },
    textColorReference: { type: 'string' },
    imageBrief: { type: 'string' },
  },
} as const;

export const campaignVisualToolInputSchema: Tool.InputSchema = {
  type: 'object',
  additionalProperties: false,
  required: [
    'conceptName',
    'conceptSummary',
    'campaignAngle',
    'variants',
    'warnings',
    'missingInformation',
  ],
  properties: {
    conceptName: { type: 'string' },
    conceptSummary: { type: 'string' },
    campaignAngle: { type: 'string' },
    variants: {
      type: 'array',
      minItems: CAMPAIGN_MIN_VARIANTS,
      maxItems: CAMPAIGN_MAX_VARIANTS,
      items: variantToolSchema,
    },
    warnings: { type: 'array', items: { type: 'string' } },
    missingInformation: { type: 'array', items: { type: 'string' } },
  },
};
