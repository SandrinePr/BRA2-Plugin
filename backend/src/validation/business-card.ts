import type { Tool } from '@anthropic-ai/sdk/resources/messages';
import { z } from 'zod';
import type { BusinessCardPlan } from '../../../shared/business-card.js';
import {
  BUSINESS_CARD_HEIGHT,
  BUSINESS_CARD_WIDTH,
} from '../../../shared/business-card.js';

const contactSchema = z.object({
  name: z.string(),
  title: z.string(),
  company: z.string(),
  email: z.string(),
  phone: z.string(),
  website: z.string(),
  address: z.string(),
  tagline: z.string(),
});

const sideSchema = z.object({
  side: z.enum(['front', 'back']),
  layoutVariant: z.enum(['classic-left', 'centered-minimal', 'split-brand']),
  contact: contactSchema,
  backgroundColorReference: z.string(),
  textColorReference: z.string(),
  accentColorReference: z.string(),
  logoPlacement: z.string(),
  imageBrief: z.string(),
  footerNote: z.string(),
});

export const businessCardPlanSchema = z.object({
  conceptName: z.string(),
  conceptSummary: z.string(),
  width: z.literal(BUSINESS_CARD_WIDTH),
  height: z.literal(BUSINESS_CARD_HEIGHT),
  designDirection: z.object({
    style: z.string(),
    composition: z.string(),
    typographyApproach: z.string(),
    colorApproach: z.string(),
  }),
  front: sideSchema,
  back: sideSchema,
  warnings: z.array(z.string()),
  missingInformation: z.array(z.string()),
});

export function validateBusinessCardPlan(value: unknown): BusinessCardPlan {
  const plan = businessCardPlanSchema.parse(value);
  if (plan.front.side !== 'front' || plan.back.side !== 'back') {
    throw new Error('Business card plan must include front and back sides.');
  }
  return plan;
}

const sideToolSchema = {
  type: 'object',
  additionalProperties: false,
  required: [
    'side',
    'layoutVariant',
    'contact',
    'backgroundColorReference',
    'textColorReference',
    'accentColorReference',
    'logoPlacement',
    'imageBrief',
    'footerNote',
  ],
  properties: {
    side: { type: 'string', enum: ['front', 'back'] },
    layoutVariant: {
      type: 'string',
      enum: ['classic-left', 'centered-minimal', 'split-brand'],
    },
    contact: {
      type: 'object',
      additionalProperties: false,
      required: [
        'name',
        'title',
        'company',
        'email',
        'phone',
        'website',
        'address',
        'tagline',
      ],
      properties: {
        name: { type: 'string' },
        title: { type: 'string' },
        company: { type: 'string' },
        email: { type: 'string' },
        phone: { type: 'string' },
        website: { type: 'string' },
        address: { type: 'string' },
        tagline: { type: 'string' },
      },
    },
    backgroundColorReference: { type: 'string' },
    textColorReference: { type: 'string' },
    accentColorReference: { type: 'string' },
    logoPlacement: { type: 'string' },
    imageBrief: { type: 'string' },
    footerNote: { type: 'string' },
  },
} as const;

export const businessCardToolInputSchema: Tool.InputSchema = {
  type: 'object',
  additionalProperties: false,
  required: [
    'conceptName',
    'conceptSummary',
    'width',
    'height',
    'designDirection',
    'front',
    'back',
    'warnings',
    'missingInformation',
  ],
  properties: {
    conceptName: { type: 'string' },
    conceptSummary: { type: 'string' },
    width: { type: 'number', enum: [BUSINESS_CARD_WIDTH] },
    height: { type: 'number', enum: [BUSINESS_CARD_HEIGHT] },
    designDirection: {
      type: 'object',
      additionalProperties: false,
      required: ['style', 'composition', 'typographyApproach', 'colorApproach'],
      properties: {
        style: { type: 'string' },
        composition: { type: 'string' },
        typographyApproach: { type: 'string' },
        colorApproach: { type: 'string' },
      },
    },
    front: sideToolSchema,
    back: sideToolSchema,
    warnings: { type: 'array', items: { type: 'string' } },
    missingInformation: { type: 'array', items: { type: 'string' } },
  },
};
