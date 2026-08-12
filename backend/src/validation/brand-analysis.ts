import type { Tool } from '@anthropic-ai/sdk/resources/messages';
import { z } from 'zod';
import type { BrandAnalysisResult } from '../../../shared/brand-analysis.js';

const colorSchema = z.object({
  name: z.string(),
  hex: z.string(),
  usage: z.string(),
});

const typographySchema = z.object({
  fontFamily: z.string(),
  weight: z.string(),
  usage: z.string(),
});

const logoVariantSchema = z.object({
  name: z.string(),
  description: z.string(),
  usage: z.string(),
});

const graphicElementSchema = z.object({
  name: z.string(),
  description: z.string(),
  usage: z.string(),
});

const stringArray = z.array(z.string()).default([]);

export const brandAnalysisSchema = z.object({
  brandName: z.string(),
  summary: z.string(),
  colors: z.array(colorSchema).default([]),
  typography: z.array(typographySchema).default([]),
  toneOfVoice: stringArray,
  visualStyle: stringArray,
  layoutGuidelines: stringArray,
  imageGuidelines: stringArray,
  logoGuidelines: stringArray,
  logoVariants: z.array(logoVariantSchema).default([]),
  brandMark: z.string().default(''),
  graphicElements: z.array(graphicElementSchema).default([]),
  photographyStyle: stringArray,
  iconography: stringArray,
  compositionNotes: stringArray,
  whitespaceNotes: stringArray,
  buttonStyles: stringArray,
  borderStyles: stringArray,
  shapes: stringArray,
  illustrationStyle: stringArray,
  dos: stringArray,
  donts: stringArray,
  internalNotesToIgnore: stringArray,
  targetAudience: stringArray,
  missingInformation: stringArray,
});

export function validateBrandAnalysis(value: unknown): BrandAnalysisResult {
  return brandAnalysisSchema.parse(value);
}

const logoVariantJsonSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['name', 'description', 'usage'],
  properties: {
    name: { type: 'string' },
    description: { type: 'string' },
    usage: { type: 'string' },
  },
} as const;

const graphicElementJsonSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['name', 'description', 'usage'],
  properties: {
    name: { type: 'string' },
    description: { type: 'string' },
    usage: { type: 'string' },
  },
} as const;

/** JSON Schema for Claude tool input (mirrors brandAnalysisSchema). */
export const brandAnalysisToolInputSchema: Tool.InputSchema = {
  type: 'object',
  additionalProperties: false,
  required: [
    'brandName',
    'summary',
    'colors',
    'typography',
    'toneOfVoice',
    'visualStyle',
    'layoutGuidelines',
    'imageGuidelines',
    'logoGuidelines',
    'logoVariants',
    'brandMark',
    'graphicElements',
    'photographyStyle',
    'iconography',
    'compositionNotes',
    'whitespaceNotes',
    'buttonStyles',
    'borderStyles',
    'shapes',
    'illustrationStyle',
    'dos',
    'donts',
    'internalNotesToIgnore',
    'targetAudience',
    'missingInformation',
  ],
  properties: {
    brandName: { type: 'string' },
    summary: { type: 'string' },
    colors: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['name', 'hex', 'usage'],
        properties: {
          name: { type: 'string' },
          hex: { type: 'string' },
          usage: { type: 'string' },
        },
      },
    },
    typography: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['fontFamily', 'weight', 'usage'],
        properties: {
          fontFamily: { type: 'string' },
          weight: { type: 'string' },
          usage: { type: 'string' },
        },
      },
    },
    toneOfVoice: { type: 'array', items: { type: 'string' } },
    visualStyle: { type: 'array', items: { type: 'string' } },
    layoutGuidelines: { type: 'array', items: { type: 'string' } },
    imageGuidelines: { type: 'array', items: { type: 'string' } },
    logoGuidelines: { type: 'array', items: { type: 'string' } },
    logoVariants: { type: 'array', items: logoVariantJsonSchema },
    brandMark: { type: 'string' },
    graphicElements: { type: 'array', items: graphicElementJsonSchema },
    photographyStyle: { type: 'array', items: { type: 'string' } },
    iconography: { type: 'array', items: { type: 'string' } },
    compositionNotes: { type: 'array', items: { type: 'string' } },
    whitespaceNotes: { type: 'array', items: { type: 'string' } },
    buttonStyles: { type: 'array', items: { type: 'string' } },
    borderStyles: { type: 'array', items: { type: 'string' } },
    shapes: { type: 'array', items: { type: 'string' } },
    illustrationStyle: { type: 'array', items: { type: 'string' } },
    dos: { type: 'array', items: { type: 'string' } },
    donts: { type: 'array', items: { type: 'string' } },
    internalNotesToIgnore: { type: 'array', items: { type: 'string' } },
    targetAudience: { type: 'array', items: { type: 'string' } },
    missingInformation: { type: 'array', items: { type: 'string' } },
  },
};
