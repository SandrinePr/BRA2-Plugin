import type { Tool } from '@anthropic-ai/sdk/resources/messages';
import { z } from 'zod';
import type { HomepageConceptPlan } from '../../../shared/homepage-plan.js';
import { REQUIRED_HOMEPAGE_SECTION_TYPES } from '../../../shared/homepage-plan.js';

const ctaSchema = z.object({
  label: z.string(),
  target: z.string(),
});

const sectionItemSchema = z.object({
  title: z.string(),
  text: z.string(),
});

const sectionSchema = z.object({
  id: z.string(),
  type: z.enum([
    'header',
    'hero',
    'intro',
    'cards',
    'content',
    'cta',
    'footer',
  ]),
  eyebrow: z.string(),
  heading: z.string(),
  body: z.string(),
  items: z.array(sectionItemSchema),
  primaryCta: ctaSchema,
  secondaryCta: ctaSchema,
  imageBrief: z.string(),
  backgroundColorReference: z.string(),
  textColorReference: z.string(),
  layoutVariant: z.string(),
});

export const homepageConceptPlanSchema = z.object({
  conceptName: z.string(),
  conceptSummary: z.string(),
  designDirection: z.object({
    style: z.string(),
    layoutApproach: z.string(),
    spacingApproach: z.string(),
    imageDirection: z.string(),
  }),
  navigation: z.array(z.object({ label: z.string() })),
  sections: z.array(sectionSchema).min(1),
  warnings: z.array(z.string()),
  missingInformation: z.array(z.string()),
});

export function validateHomepageConceptPlan(value: unknown): HomepageConceptPlan {
  const plan = homepageConceptPlanSchema.parse(value);
  assertRequiredSections(plan);
  return plan;
}

function assertRequiredSections(plan: HomepageConceptPlan): void {
  const types = new Set(plan.sections.map((section) => section.type));
  const missing = REQUIRED_HOMEPAGE_SECTION_TYPES.filter((type) => !types.has(type));
  if (missing.length > 0) {
    throw new Error(`Missing required section types: ${missing.join(', ')}`);
  }
}

export const homepageConceptToolInputSchema: Tool.InputSchema = {
  type: 'object',
  additionalProperties: false,
  required: [
    'conceptName',
    'conceptSummary',
    'designDirection',
    'navigation',
    'sections',
    'warnings',
    'missingInformation',
  ],
  properties: {
    conceptName: { type: 'string' },
    conceptSummary: { type: 'string' },
    designDirection: {
      type: 'object',
      additionalProperties: false,
      required: ['style', 'layoutApproach', 'spacingApproach', 'imageDirection'],
      properties: {
        style: { type: 'string' },
        layoutApproach: { type: 'string' },
        spacingApproach: { type: 'string' },
        imageDirection: { type: 'string' },
      },
    },
    navigation: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['label'],
        properties: {
          label: { type: 'string' },
        },
      },
    },
    sections: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: [
          'id',
          'type',
          'eyebrow',
          'heading',
          'body',
          'items',
          'primaryCta',
          'secondaryCta',
          'imageBrief',
          'backgroundColorReference',
          'textColorReference',
          'layoutVariant',
        ],
        properties: {
          id: { type: 'string' },
          type: {
            type: 'string',
            enum: [
              'header',
              'hero',
              'intro',
              'cards',
              'content',
              'cta',
              'footer',
            ],
          },
          eyebrow: { type: 'string' },
          heading: { type: 'string' },
          body: { type: 'string' },
          items: {
            type: 'array',
            items: {
              type: 'object',
              additionalProperties: false,
              required: ['title', 'text'],
              properties: {
                title: { type: 'string' },
                text: { type: 'string' },
              },
            },
          },
          primaryCta: {
            type: 'object',
            additionalProperties: false,
            required: ['label', 'target'],
            properties: {
              label: { type: 'string' },
              target: { type: 'string' },
            },
          },
          secondaryCta: {
            type: 'object',
            additionalProperties: false,
            required: ['label', 'target'],
            properties: {
              label: { type: 'string' },
              target: { type: 'string' },
            },
          },
          imageBrief: { type: 'string' },
          backgroundColorReference: { type: 'string' },
          textColorReference: { type: 'string' },
          layoutVariant: { type: 'string' },
        },
      },
    },
    warnings: { type: 'array', items: { type: 'string' } },
    missingInformation: { type: 'array', items: { type: 'string' } },
  },
};
