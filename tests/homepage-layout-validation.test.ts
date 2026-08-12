/**
 * Layout validator unit tests — no Claude, no Figma plugin runtime.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  classifyTextRole,
  collectHomepageLayoutIssues,
  isButtonFrameName,
  type LayoutValidationIssue,
} from '../src/features/generation/ai-homepage/validate-layout.ts';

type FakeNode = {
  type: 'FRAME' | 'TEXT';
  name: string;
  width: number;
  height: number;
  x?: number;
  y?: number;
  characters?: string;
  layoutMode?: 'NONE' | 'HORIZONTAL' | 'VERTICAL';
  parent?: FakeNode | null;
  children?: FakeNode[];
};

function asFrame(node: FakeNode): FrameNode {
  return node as unknown as FrameNode;
}

function linkTree(root: FakeNode): FakeNode {
  const visit = (node: FakeNode, parent: FakeNode | null) => {
    node.parent = parent;
    for (const child of node.children ?? []) {
      visit(child, node);
    }
  };
  visit(root, null);
  return root;
}

function codes(issues: LayoutValidationIssue[]): string[] {
  return issues.map((issue) => `${issue.severity}:${issue.code}`);
}

describe('classifyTextRole', () => {
  it('treats button labels and notes as compact', () => {
    assert.equal(classifyTextRole('Button label'), 'compact');
    assert.equal(classifyTextRole('Notitie'), 'compact');
    assert.equal(classifyTextRole('Nav – Home'), 'compact');
    assert.equal(classifyTextRole('Eyebrow'), 'compact');
    assert.equal(classifyTextRole('Caption'), 'compact');
  });

  it('treats body and headings as body-like', () => {
    assert.equal(classifyTextRole('Body'), 'body-like');
    assert.equal(classifyTextRole('Heading'), 'body-like');
    assert.equal(classifyTextRole('Kaart tekst'), 'body-like');
  });
});

describe('homepage layout validator — compact vs body text', () => {
  it('does not error on narrow button labels or notes', () => {
    const root = linkTree({
      type: 'FRAME',
      name: 'Homepage',
      width: 1440,
      height: 2000,
      layoutMode: 'VERTICAL',
      children: [
        {
          type: 'FRAME',
          name: 'Section – hero',
          width: 1440,
          height: 400,
          layoutMode: 'VERTICAL',
          children: [
            {
              type: 'FRAME',
              name: 'Primary CTA',
              width: 140,
              height: 44,
              layoutMode: 'HORIZONTAL',
              children: [
                {
                  type: 'TEXT',
                  name: 'Button label',
                  width: 72,
                  height: 18,
                  characters: 'Bekijk aanpak',
                  x: 24,
                },
              ],
            },
            {
              type: 'TEXT',
              name: 'Notitie',
              width: 96,
              height: 16,
              characters: 'Interne notitie over spacing',
              x: 0,
            },
            {
              type: 'TEXT',
              name: 'Body',
              width: 640,
              height: 48,
              characters: 'Acme helpt B2B-teams om hun merk consistent neer te zetten.',
              x: 0,
            },
          ],
        },
      ],
    });

    const result = collectHomepageLayoutIssues(asFrame(root));
    assert.deepEqual(result.errors, []);
    assert.ok(!codes(result.warnings).includes('warning:text-too-narrow'));
    assert.ok(
      !result.errors.some((issue) => issue.nodeName === 'Button label'),
      'Button label must not be an error',
    );
    assert.ok(
      !result.errors.some((issue) => issue.nodeName === 'Notitie'),
      'Notitie must not be an error',
    );
  });

  it('still blocks body text that collapses below 180px', () => {
    const root = linkTree({
      type: 'FRAME',
      name: 'Homepage',
      width: 1440,
      height: 800,
      layoutMode: 'VERTICAL',
      children: [
        {
          type: 'FRAME',
          name: 'Section – intro',
          width: 1440,
          height: 300,
          layoutMode: 'VERTICAL',
          children: [
            {
              type: 'TEXT',
              name: 'Body',
              width: 40,
              height: 400,
              characters: 'Dit is een lange bodytekst die niet letterkolom mag worden.',
              x: 0,
            },
          ],
        },
      ],
    });

    const result = collectHomepageLayoutIssues(asFrame(root));
    assert.ok(
      result.errors.some(
        (issue) =>
          issue.code === 'text-too-narrow' || issue.code === 'text-letter-wrap',
      ),
      `expected body blocker, got ${codes(result.errors).join(',')}`,
    );
  });

  it('validates button frames instead of label nodes', () => {
    assert.equal(isButtonFrameName('Primary CTA'), true);
    assert.equal(isButtonFrameName('Button label'), false);

    const root = linkTree({
      type: 'FRAME',
      name: 'Homepage',
      width: 1440,
      height: 600,
      layoutMode: 'VERTICAL',
      children: [
        {
          type: 'FRAME',
          name: 'Section – cta',
          width: 1440,
          height: 200,
          layoutMode: 'VERTICAL',
          children: [
            {
              type: 'FRAME',
              name: 'Primary CTA',
              width: 90,
              height: 40,
              layoutMode: 'HORIZONTAL',
              children: [
                {
                  type: 'TEXT',
                  name: 'Button label',
                  width: 48,
                  height: 16,
                  characters: 'Go',
                  x: 12,
                },
              ],
            },
          ],
        },
      ],
    });

    const result = collectHomepageLayoutIssues(asFrame(root));
    assert.deepEqual(result.errors, []);
    assert.ok(
      result.warnings.some((issue) => issue.code === 'button-narrow'),
      'narrow button container should warn',
    );
    assert.ok(
      !result.errors.some((issue) => issue.nodeName === 'Button label'),
      'label must not error',
    );
  });

  it('lets a healthy fixture-like homepage pass with only optional warnings', () => {
    const root = linkTree({
      type: 'FRAME',
      name: 'Acme homepage fixture',
      width: 1440,
      height: 3200,
      layoutMode: 'VERTICAL',
      children: [
        {
          type: 'FRAME',
          name: 'Section – header',
          width: 1440,
          height: 72,
          layoutMode: 'HORIZONTAL',
          children: [
            {
              type: 'TEXT',
              name: 'Header merk',
              width: 64,
              height: 22,
              characters: 'Acme',
              x: 80,
            },
            {
              type: 'TEXT',
              name: 'Nav – Home',
              width: 42,
              height: 16,
              characters: 'Home',
              x: 900,
            },
            {
              type: 'FRAME',
              name: 'Header CTA',
              width: 132,
              height: 44,
              layoutMode: 'HORIZONTAL',
              children: [
                {
                  type: 'TEXT',
                  name: 'Button label',
                  width: 56,
                  height: 16,
                  characters: 'Contact',
                  x: 24,
                },
              ],
            },
          ],
        },
        {
          type: 'FRAME',
          name: 'Section – hero',
          width: 1440,
          height: 480,
          layoutMode: 'HORIZONTAL',
          children: [
            {
              type: 'TEXT',
              name: 'Heading',
              width: 620,
              height: 120,
              characters: 'Bouw merken die blijven hangen',
              x: 80,
            },
            {
              type: 'TEXT',
              name: 'Body',
              width: 620,
              height: 60,
              characters:
                'Acme helpt B2B-teams om hun merk consistent en scherp neer te zetten.',
              x: 80,
            },
          ],
        },
      ],
    });

    const result = collectHomepageLayoutIssues(asFrame(root));
    assert.deepEqual(
      result.errors,
      [],
      `fixture homepage must succeed, errors=${codes(result.errors).join(',')}`,
    );
  });

  it('skips internal notes / debug frames even when children overflow', () => {
    const root = linkTree({
      type: 'FRAME',
      name: 'Acme homepage fixture',
      width: 1440,
      height: 900,
      layoutMode: 'VERTICAL',
      children: [
        {
          type: 'FRAME',
          name: 'Section – hero',
          width: 1440,
          height: 400,
          layoutMode: 'VERTICAL',
          children: [
            {
              type: 'TEXT',
              name: 'Body',
              width: 600,
              height: 40,
              characters: 'Gezonde bodytekst binnen het ontwerpframe.',
              x: 80,
            },
          ],
        },
        {
          type: 'FRAME',
          name: 'Interne notities (niet-design)',
          width: 200,
          height: 80,
          layoutMode: 'VERTICAL',
          children: [
            {
              type: 'TEXT',
              name: 'Concept summary',
              width: 480,
              height: 40,
              characters:
                'Concept: Opgeslagen generation JSON voor lokale renderer-tests zonder Claude.',
              x: 0,
            },
          ],
        },
        {
          type: 'FRAME',
          name: 'DEBUG – AI Homepage layout',
          width: 100,
          height: 50,
          layoutMode: 'VERTICAL',
          children: [
            {
              type: 'TEXT',
              name: 'DEBUG dump',
              width: 400,
              height: 20,
              characters: 'debug overflow text that must not fail generation',
              x: 0,
            },
          ],
        },
      ],
    });

    const result = collectHomepageLayoutIssues(asFrame(root));
    assert.deepEqual(
      result.errors,
      [],
      `non-design overflow must not fail, errors=${codes(result.errors).join(',')}`,
    );
    assert.ok(
      !result.errors.some((issue) => issue.code === 'text-overflow'),
      'Concept summary overflow must be ignored',
    );
  });
});
