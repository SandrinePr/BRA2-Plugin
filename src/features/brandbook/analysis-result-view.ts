import type { BrandAnalysisResult } from '../../../shared/brand-analysis';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function renderList(title: string, items: string[]): string {
  if (!items || items.length === 0) {
    return '';
  }

  return `
    <section class="analysis-section">
      <h3 class="analysis-section__title">${escapeHtml(title)}</h3>
      <ul class="analysis-list">
        ${items.map((item) => `<li>${escapeHtml(item)}</li>`).join('')}
      </ul>
    </section>
  `;
}

function renderNamedItems(
  title: string,
  items: Array<{ name: string; description: string; usage: string }>,
): string {
  if (!items || items.length === 0) {
    return '';
  }

  const rows = items
    .map((item) => {
      const meta = [item.description, item.usage].filter(Boolean).join(' · ');
      return `
        <li>
          <div class="color-item__name">${escapeHtml(item.name || 'Item')}</div>
          ${meta ? `<div class="color-item__meta">${escapeHtml(meta)}</div>` : ''}
        </li>
      `;
    })
    .join('');

  return `
    <section class="analysis-section">
      <h3 class="analysis-section__title">${escapeHtml(title)}</h3>
      <ul class="analysis-list">${rows}</ul>
    </section>
  `;
}

function renderColors(analysis: BrandAnalysisResult): string {
  if (analysis.colors.length === 0) {
    return '';
  }

  const items = analysis.colors
    .map((color) => {
      const hex = color.hex.trim();
      const swatch = hex
        ? `<span class="color-swatch" style="background:${escapeHtml(hex)}"></span>`
        : '';
      const meta = [color.hex, color.usage].filter(Boolean).join(' · ');
      return `
        <li class="color-item">
          ${swatch}
          <div>
            <div class="color-item__name">${escapeHtml(color.name || 'Kleur')}</div>
            ${meta ? `<div class="color-item__meta">${escapeHtml(meta)}</div>` : ''}
          </div>
        </li>
      `;
    })
    .join('');

  return `
    <section class="analysis-section">
      <h3 class="analysis-section__title">Kleuren</h3>
      <ul class="analysis-list analysis-list--colors">${items}</ul>
    </section>
  `;
}

function renderTypography(analysis: BrandAnalysisResult): string {
  if (analysis.typography.length === 0) {
    return '';
  }

  const items = analysis.typography
    .map((entry) => {
      const meta = [entry.weight, entry.usage].filter(Boolean).join(' · ');
      return `
        <li>
          <div class="color-item__name">${escapeHtml(entry.fontFamily || 'Lettertype')}</div>
          ${meta ? `<div class="color-item__meta">${escapeHtml(meta)}</div>` : ''}
        </li>
      `;
    })
    .join('');

  return `
    <section class="analysis-section">
      <h3 class="analysis-section__title">Typografie</h3>
      <ul class="analysis-list">${items}</ul>
    </section>
  `;
}

export function renderAnalysisOverview(
  container: HTMLDivElement,
  analysis: BrandAnalysisResult,
): void {
  const brandName = analysis.brandName.trim() || 'Onbekend merk';
  const summary = analysis.summary.trim();
  const brandMark = analysis.brandMark?.trim() ?? '';

  container.innerHTML = `
    <div class="analysis-overview">
      <header class="analysis-overview__header">
        <p class="analysis-overview__eyebrow">Visuele huisstijlanalyse</p>
        <h2 class="analysis-overview__title">${escapeHtml(brandName)}</h2>
        ${
          summary
            ? `<p class="analysis-overview__summary">${escapeHtml(summary)}</p>`
            : ''
        }
      </header>
      ${
        brandMark
          ? `<section class="analysis-section"><h3 class="analysis-section__title">Beeldmerk</h3><p>${escapeHtml(brandMark)}</p></section>`
          : ''
      }
      ${renderNamedItems('Logovarianten', analysis.logoVariants ?? [])}
      ${renderColors(analysis)}
      ${renderTypography(analysis)}
      ${renderNamedItems('Grafische elementen', analysis.graphicElements ?? [])}
      ${renderList('Tone of voice', analysis.toneOfVoice)}
      ${renderList('Visuele stijl', analysis.visualStyle)}
      ${renderList('Fotografie', analysis.photographyStyle ?? [])}
      ${renderList('Iconografie', analysis.iconography ?? [])}
      ${renderList('Layout / compositie', [
        ...(analysis.layoutGuidelines ?? []),
        ...(analysis.compositionNotes ?? []),
      ])}
      ${renderList('Witruimte', analysis.whitespaceNotes ?? [])}
      ${renderList('Knoppen', analysis.buttonStyles ?? [])}
      ${renderList('Borders', analysis.borderStyles ?? [])}
      ${renderList('Vormen', analysis.shapes ?? [])}
      ${renderList('Illustratiestijl', analysis.illustrationStyle ?? [])}
      ${renderList('Beeldgebruik', analysis.imageGuidelines)}
      ${renderList('Logo-richtlijnen', analysis.logoGuidelines)}
      ${renderList("Do's", analysis.dos ?? [])}
      ${renderList("Don'ts", analysis.donts ?? [])}
      ${renderList('Interne notities (niet in ontwerp)', analysis.internalNotesToIgnore ?? [])}
      ${renderList('Doelgroep', analysis.targetAudience)}
      ${renderList('Ontbrekende informatie', analysis.missingInformation)}
    </div>
  `;
  container.hidden = false;
}
