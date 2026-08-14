import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { validateBrandAnalysis } from '../validation/brand-analysis.js';
import { validateHomepageConceptPlan } from '../validation/homepage-plan.js';
import { validateSocialPostPlan } from '../validation/social-post.js';
import { validateCampaignVisualPlan } from '../validation/campaign-visual.js';
import { validateBusinessCardPlan } from '../validation/business-card.js';
import { validateWebsiteConceptPlan } from '../validation/website-concept.js';
import {
  makeValidBusinessCardPlan,
  makeValidCampaignVisualPlan,
  makeValidHomepagePlan,
  makeValidSocialPostPlan,
  makeValidWebsiteConceptPlan,
  makeHomepageSection,
  minimalBrandAnalysis,
} from './fixtures.js';

describe('brandbook analysis schema', () => {
  it('accepts a valid analysis', () => {
    const result = validateBrandAnalysis(minimalBrandAnalysis);
    assert.equal(result.brandName, 'Acme');
  });

  it('rejects invalid data', () => {
    assert.throws(() => validateBrandAnalysis({ brandName: 'Acme' }));
  });
});

describe('homepage plan schema', () => {
  it('accepts a valid plan with required sections', () => {
    const plan = validateHomepageConceptPlan(makeValidHomepagePlan());
    assert.equal(plan.sections.length, 7);
  });

  it('rejects plans missing required sections', () => {
    assert.throws(() =>
      validateHomepageConceptPlan(
        makeValidHomepagePlan({
          sections: [
            {
              id: 'hero',
              type: 'hero',
              eyebrow: '',
              heading: 'H',
              body: 'B',
              items: [],
              primaryCta: { label: '', target: '' },
              secondaryCta: { label: '', target: '' },
              imageBrief: '',
              backgroundColorReference: 'Primary',
              textColorReference: 'Primary',
              layoutVariant: 'centered',
            },
          ],
        }),
      ),
    );
  });
});

describe('Social Media schema', () => {
  it('accepts a valid multi-post pack', () => {
    const plan = validateSocialPostPlan(makeValidSocialPostPlan());
    assert.equal(plan.posts.length, 3);
    assert.equal(plan.posts[0].layoutVariant, 'photo-dominant');
  });

  it('falls back for unknown layoutVariant', () => {
    const plan = validateSocialPostPlan(
      makeValidSocialPostPlan({
        posts: [
          {
            ...makeValidSocialPostPlan().posts[0],
            layoutVariant: 'unknown-variant-xyz',
          },
          makeValidSocialPostPlan().posts[1],
          makeValidSocialPostPlan().posts[2],
        ],
      }),
    );
    assert.equal(plan.posts[0].layoutVariant, 'photo-dominant');
  });

  it('rejects empty packs', () => {
    assert.throws(() =>
      validateSocialPostPlan(
        makeValidSocialPostPlan({
          posts: [],
        }),
      ),
    );
  });

  it('validates exact counts per template type', () => {
    const plan = validateSocialPostPlan(
      {
        conceptName: 'Pack',
        conceptSummary: 'Test',
        posts: [
          { ...makeValidSocialPostPlan().posts[0], format: 'instagram-feed' },
          { ...makeValidSocialPostPlan().posts[1], format: 'instagram-feed' },
          { ...makeValidSocialPostPlan().posts[2], format: 'instagram-feed' },
          {
            ...makeValidSocialPostPlan().posts[0],
            postKey: 'linkedin-1',
            format: 'linkedin-post',
          },
          {
            ...makeValidSocialPostPlan().posts[1],
            postKey: 'linkedin-2',
            format: 'linkedin-post',
          },
          {
            ...makeValidSocialPostPlan().posts[2],
            format: 'instagram-story',
          },
          {
            ...makeValidSocialPostPlan().posts[0],
            postKey: 'reel-1',
            format: 'instagram-reel',
          },
        ],
        warnings: [],
        missingInformation: [],
      },
      {
        counts: {
          instagramPosts: 3,
          linkedinPosts: 2,
          stories: 1,
          reels: 1,
        },
      },
    );
    assert.equal(plan.posts.length, 7);
    assert.equal(plan.posts[0].width, 1080);
    assert.equal(plan.posts[0].height, 1440);
    assert.equal(plan.posts[3].height, 1350);
  });
});

describe('Meta Campaign schema', () => {
  it('accepts a valid A/B/C pack', () => {
    const plan = validateCampaignVisualPlan(makeValidCampaignVisualPlan());
    assert.equal(plan.variants.length, 3);
    assert.equal(plan.variants[0].layoutVariant, 'copy-left-image-right');
  });

  it('falls back for unknown layoutVariant', () => {
    const plan = validateCampaignVisualPlan(
      makeValidCampaignVisualPlan({
        variants: [
          {
            ...makeValidCampaignVisualPlan().variants[0],
            layoutVariant: 'not-a-real-layout',
          },
          makeValidCampaignVisualPlan().variants[1],
          makeValidCampaignVisualPlan().variants[2],
        ],
      }),
    );
    assert.equal(plan.variants[0].layoutVariant, 'copy-left-image-right');
  });

  it('rejects invalid data', () => {
    assert.throws(() =>
      validateCampaignVisualPlan(
        makeValidCampaignVisualPlan({
          variants: [],
        }),
      ),
    );
  });
});

describe('Website Concept schema', () => {
  it('accepts a valid multi-page plan', () => {
    const plan = validateWebsiteConceptPlan(makeValidWebsiteConceptPlan());
    assert.equal(plan.pages.length, 3);
  });

  it('normalizes empty CTA objects to null', () => {
    const plan = validateWebsiteConceptPlan(
      makeValidWebsiteConceptPlan({
        pages: makeValidWebsiteConceptPlan().pages.map((page) => ({
          ...page,
          sections: page.sections.map((section) => ({
            ...section,
            primaryCta: { label: '', target: '' },
            secondaryCta: { label: undefined, target: undefined },
          })),
        })),
      }),
    );
    const content = plan.pages[0].sections.find(
      (section) => section.type === 'content',
    );
    assert.ok(content);
    assert.equal(content.primaryCta, null);
    assert.equal(content.secondaryCta, null);
  });

  it('accepts sections with null CTAs and sections with valid CTAs', () => {
    const plan = validateWebsiteConceptPlan(
      makeValidWebsiteConceptPlan({
        pages: [
          {
            pageKey: 'home',
            pageTitle: 'Home',
            pagePurpose: 'Start',
            pageSummary: 'Home',
            sections: [
              makeHomepageSection('header', {
                primaryCta: { label: 'Contact', target: '/contact' },
                secondaryCta: null,
              }),
              makeHomepageSection('hero', {
                primaryCta: { label: 'Boek nu', target: '/reserveren' },
                secondaryCta: { label: 'Menu', target: '/menu' },
              }),
              makeHomepageSection('intro', {
                primaryCta: null,
                secondaryCta: null,
              }),
              makeHomepageSection('content', {}),
              makeHomepageSection('cta', {
                primaryCta: { label: 'Neem contact op', target: '/contact' },
              }),
              makeHomepageSection('footer'),
            ],
          },
          {
            pageKey: 'about',
            pageTitle: 'Over ons',
            pagePurpose: 'Vertrouwen',
            pageSummary: 'Verhaal',
            sections: [
              makeHomepageSection('header'),
              makeHomepageSection('intro'),
              makeHomepageSection('content'),
              makeHomepageSection('cards'),
              makeHomepageSection('cta', {
                primaryCta: { label: 'Plan een gesprek', target: '/contact' },
                secondaryCta: null,
              }),
              makeHomepageSection('footer'),
            ],
          },
          {
            pageKey: 'contact',
            pageTitle: 'Contact',
            pagePurpose: 'Bereikbaarheid',
            pageSummary: 'Contact',
            sections: [
              makeHomepageSection('header'),
              makeHomepageSection('intro'),
              makeHomepageSection('content'),
              makeHomepageSection('cta', {
                primaryCta: {
                  label: 'Mail ons',
                  target: 'mailto:hello@example.nl',
                },
              }),
              makeHomepageSection('footer'),
            ],
          },
        ],
      }),
    );

    const homeHero = plan.pages[0].sections.find(
      (section) => section.type === 'hero',
    );
    assert.deepEqual(homeHero?.primaryCta, {
      label: 'Boek nu',
      target: '/reserveren',
    });
    assert.deepEqual(homeHero?.secondaryCta, {
      label: 'Menu',
      target: '/menu',
    });

    const homeIntro = plan.pages[0].sections.find(
      (section) => section.type === 'intro',
    );
    assert.equal(homeIntro?.primaryCta, null);
    assert.equal(homeIntro?.secondaryCta, null);
  });

  it('rejects pages missing header or footer', () => {
    assert.throws(() =>
      validateWebsiteConceptPlan(
        makeValidWebsiteConceptPlan({
          pages: [
            {
              pageKey: 'home',
              pageTitle: 'Home',
              pagePurpose: 'Start',
              pageSummary: 'Home',
              sections: [makeHomepageSection('hero')],
            },
          ],
        }),
      ),
    );
  });
});

describe('Business Card schema', () => {
  it('accepts a valid plan', () => {
    const plan = validateBusinessCardPlan(makeValidBusinessCardPlan());
    assert.equal(plan.front.side, 'front');
    assert.equal(plan.back.side, 'back');
  });

  it('rejects mismatched sides', () => {
    assert.throws(() =>
      validateBusinessCardPlan(
        makeValidBusinessCardPlan({
          front: { ...makeValidBusinessCardPlan().front, side: 'back' },
        }),
      ),
    );
  });
});
