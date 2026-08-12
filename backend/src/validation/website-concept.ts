import type { Tool } from '@anthropic-ai/sdk/resources/messages';
import { z } from 'zod';
import type { HomepageCta, HomepageSectionType } from '../../../shared/homepage-plan.js';
import type { WebsiteConceptPlan } from '../../../shared/website-concept-plan.js';
import {
  WEBSITE_CONCEPT_MAX_PAGES,
  WEBSITE_CONCEPT_MIN_PAGES,
} from '../../../shared/website-concept-plan.js';

/** User-facing message when plan validation or parsing fails (details go to logs only). */
export const WEBSITE_CONCEPT_USER_ERROR =
  'De website kon niet worden opgebouwd. Probeer het opnieuw.';

const KNOWN_SECTION_TYPES = new Set<string>([
  'header',
  'hero',
  'intro',
  'cards',
  'content',
  'cta',
  'footer',
  'testimonials',
  'stats',
  'gallery',
  'timeline',
]);

const SECTION_TYPE_ALIASES: Record<string, HomepageSectionType> = {
  testimonial: 'testimonials',
  quote: 'testimonials',
  reviews: 'testimonials',
  statistics: 'stats',
  numbers: 'stats',
  metrics: 'stats',
  images: 'gallery',
  photo: 'gallery',
  photos: 'gallery',
  grid: 'gallery',
  history: 'timeline',
  steps: 'timeline',
  process: 'timeline',
  features: 'cards',
  feature: 'cards',
  services: 'cards',
  about: 'content',
  text: 'content',
  split: 'content',
  banner: 'cta',
  callout: 'cta',
  nav: 'header',
  navigation: 'header',
};

function asString(value: unknown, fallback = ''): string {
  if (typeof value === 'string') return value;
  if (value == null) return fallback;
  if (typeof value === 'number' || typeof value === 'boolean') {
    return String(value);
  }
  return fallback;
}

function normalizeCta(value: unknown): HomepageCta | null {
  if (value == null) return null;
  if (typeof value !== 'object') return null;
  const record = value as Record<string, unknown>;
  const label = asString(record.label).trim();
  const target = asString(record.target).trim();
  if (!label || !target) return null;
  return { label, target };
}

function normalizeSectionType(value: unknown): HomepageSectionType {
  const raw = asString(value).trim().toLowerCase();
  if (KNOWN_SECTION_TYPES.has(raw)) {
    return raw as HomepageSectionType;
  }
  if (raw in SECTION_TYPE_ALIASES) {
    return SECTION_TYPE_ALIASES[raw];
  }
  return 'content';
}

function normalizeSection(raw: unknown, index: number): Record<string, unknown> {
  const section =
    raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const itemsRaw = Array.isArray(section.items) ? section.items : [];
  const items = itemsRaw
    .filter((item) => item && typeof item === 'object')
    .map((item) => {
      const record = item as Record<string, unknown>;
      return {
        title: asString(record.title),
        text: asString(record.text ?? record.body),
      };
    });

  return {
    id: asString(section.id, `section-${index + 1}`),
    type: normalizeSectionType(section.type),
    eyebrow: asString(section.eyebrow),
    heading: asString(section.heading),
    body: asString(section.body),
    items,
    primaryCta: normalizeCta(section.primaryCta),
    secondaryCta: normalizeCta(section.secondaryCta),
    imageBrief: asString(section.imageBrief),
    backgroundColorReference: asString(
      section.backgroundColorReference,
      'Primary',
    ),
    textColorReference: asString(section.textColorReference, 'Primary'),
    layoutVariant: asString(section.layoutVariant, 'default'),
  };
}

/**
 * Coerce Claude tool output into a stable shape before Zod.
 * CTAs may be omitted, null, or incomplete — all become null.
 * Unknown section types map to the nearest supported type.
 */
export function preprocessWebsiteConceptPlan(value: unknown): unknown {
  if (!value || typeof value !== 'object') return value;
  const root = value as Record<string, unknown>;
  const pagesRaw = Array.isArray(root.pages) ? root.pages : [];
  const pages = pagesRaw.map((page, pageIndex) => {
    const record =
      page && typeof page === 'object'
        ? (page as Record<string, unknown>)
        : {};
    const sectionsRaw = Array.isArray(record.sections) ? record.sections : [];
    return {
      pageKey: asString(record.pageKey, `page-${pageIndex + 1}`),
      pageTitle: asString(record.pageTitle, `Pagina ${pageIndex + 1}`),
      pagePurpose: asString(record.pagePurpose, 'Pagina doel'),
      pageSummary: asString(record.pageSummary),
      sections: sectionsRaw.map((section, index) =>
        normalizeSection(section, index),
      ),
    };
  });

  const navigation = Array.isArray(root.navigation)
    ? root.navigation
        .filter((item) => item && typeof item === 'object')
        .map((item) => ({
          label: asString((item as Record<string, unknown>).label, 'Link'),
        }))
    : [{ label: 'Home' }];

  const design =
    root.designDirection && typeof root.designDirection === 'object'
      ? (root.designDirection as Record<string, unknown>)
      : {};

  return {
    conceptName: asString(root.conceptName, 'Website Concept'),
    conceptSummary: asString(root.conceptSummary),
    designDirection: {
      style: asString(design.style, 'editorial'),
      layoutApproach: asString(design.layoutApproach, 'varied'),
      spacingApproach: asString(design.spacingApproach, 'ruim'),
      imageDirection: asString(design.imageDirection, 'fotografie'),
    },
    navigation: navigation.length > 0 ? navigation : [{ label: 'Home' }],
    pages,
    warnings: Array.isArray(root.warnings)
      ? root.warnings.map((item) => asString(item)).filter(Boolean)
      : [],
    missingInformation: Array.isArray(root.missingInformation)
      ? root.missingInformation.map((item) => asString(item)).filter(Boolean)
      : [],
  };
}

const ctaSchema = z
  .object({
    label: z.string().min(1),
    target: z.string().min(1),
  })
  .nullable();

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
    'testimonials',
    'stats',
    'gallery',
    'timeline',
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

const pageSchema = z.object({
  pageKey: z.string().min(1),
  pageTitle: z.string().min(1),
  pagePurpose: z.string().min(1),
  pageSummary: z.string(),
  sections: z.array(sectionSchema).min(3),
});

export const websiteConceptPlanSchema = z.object({
  conceptName: z.string(),
  conceptSummary: z.string(),
  designDirection: z.object({
    style: z.string(),
    layoutApproach: z.string(),
    spacingApproach: z.string(),
    imageDirection: z.string(),
  }),
  navigation: z.array(z.object({ label: z.string() })).min(1),
  pages: z
    .array(pageSchema)
    .min(WEBSITE_CONCEPT_MIN_PAGES)
    .max(WEBSITE_CONCEPT_MAX_PAGES),
  warnings: z.array(z.string()),
  missingInformation: z.array(z.string()),
});

export function validateWebsiteConceptPlan(value: unknown): WebsiteConceptPlan {
  const preprocessed = preprocessWebsiteConceptPlan(value);
  const plan = websiteConceptPlanSchema.parse(preprocessed);
  for (const page of plan.pages) {
    const types = new Set(page.sections.map((section) => section.type));
    if (!types.has('header') || !types.has('footer')) {
      throw new Error(
        `Page "${page.pageTitle}" must include header and footer sections.`,
      );
    }
    // Ensure a closing CTA exists — inject-safe by requiring at least one
    // action-like section OR a dedicated cta (prefer cta when Claude omits it).
    if (!types.has('cta') && !types.has('hero')) {
      throw new Error(
        `Page "${page.pageTitle}" must include a hero or cta section.`,
      );
    }
  }
  return plan;
}

/** Anthropic-safe CTA object (omit field when no button — do not use anyOf/null). */
const ctaToolSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['label', 'target'],
  properties: {
    label: { type: 'string' },
    target: { type: 'string' },
  },
} as const;

const sectionToolSchema = {
  type: 'object',
  additionalProperties: false,
  required: [
    'id',
    'type',
    'eyebrow',
    'heading',
    'body',
    'items',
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
        'testimonials',
        'stats',
        'gallery',
        'timeline',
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
    primaryCta: ctaToolSchema,
    secondaryCta: ctaToolSchema,
    imageBrief: { type: 'string' },
    backgroundColorReference: { type: 'string' },
    textColorReference: { type: 'string' },
    layoutVariant: { type: 'string' },
  },
} as const;

export const websiteConceptToolInputSchema: Tool.InputSchema = {
  type: 'object',
  additionalProperties: false,
  required: [
    'conceptName',
    'conceptSummary',
    'designDirection',
    'navigation',
    'pages',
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
        properties: { label: { type: 'string' } },
      },
    },
    pages: {
      type: 'array',
      minItems: WEBSITE_CONCEPT_MIN_PAGES,
      maxItems: WEBSITE_CONCEPT_MAX_PAGES,
      items: {
        type: 'object',
        additionalProperties: false,
        required: [
          'pageKey',
          'pageTitle',
          'pagePurpose',
          'pageSummary',
          'sections',
        ],
        properties: {
          pageKey: { type: 'string' },
          pageTitle: { type: 'string' },
          pagePurpose: { type: 'string' },
          pageSummary: { type: 'string' },
          sections: {
            type: 'array',
            items: sectionToolSchema,
          },
        },
      },
    },
    warnings: { type: 'array', items: { type: 'string' } },
    missingInformation: { type: 'array', items: { type: 'string' } },
  },
};
