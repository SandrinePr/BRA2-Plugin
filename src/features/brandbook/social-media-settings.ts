import {
  SOCIAL_FORMAT_SIZES,
  SOCIAL_GENERATION_FORMATS,
  SOCIAL_MEDIA_COUNT_LIMITS,
  SOCIAL_MEDIA_DEFAULT_COUNTS,
  describeSocialCountsSummary,
  describeSocialFormatSummary,
  normalizeSocialMediaSettings,
  totalSocialMediaCount,
  type SocialMediaSettings,
} from '../../../shared/social-post';
import {
  getSocialMediaSettings,
  resetSocialMediaSettings,
  setSocialMediaSettings,
} from './brandbook-store';

type SocialMediaSettingsUi = {
  root: HTMLDivElement;
  instagramPostsInput: HTMLInputElement;
  linkedinPostsInput: HTMLInputElement;
  storiesInput: HTMLInputElement;
  reelsInput: HTMLInputElement;
  formatHint: HTMLParagraphElement;
  totalLabel: HTMLParagraphElement;
};

export function createSocialMediaSettings(root: HTMLElement): {
  show: () => void;
  hide: () => void;
  readSettings: () => SocialMediaSettings;
  reset: () => void;
} {
  const mount = document.createElement('div');
  mount.id = 'social-media-settings';
  mount.className = 'social-settings';
  mount.hidden = true;

  mount.innerHTML = `
    <div class="social-settings__header">
      <p class="social-settings__eyebrow">Social Media</p>
      <h2 class="social-settings__title">Instellingen vóór genereren</h2>
      <p class="social-settings__hint">
        Kies per type hoeveel templates Figma moet maken. Instagram- en LinkedIn-posts hebben elk hun eigen formaat.
      </p>
    </div>
    <div class="social-settings__grid social-settings__grid--quad">
      <label class="social-settings__field">
        <span class="social-settings__label">Instagram posts</span>
        <input
          type="number"
          id="social-count-instagram-posts"
          class="social-settings__input"
          min="${SOCIAL_MEDIA_COUNT_LIMITS.instagramPosts.min}"
          max="${SOCIAL_MEDIA_COUNT_LIMITS.instagramPosts.max}"
          value="${SOCIAL_MEDIA_DEFAULT_COUNTS.instagramPosts}"
        />
        <span class="social-settings__sublabel">${SOCIAL_FORMAT_SIZES[SOCIAL_GENERATION_FORMATS.instagramPost].width}×${SOCIAL_FORMAT_SIZES[SOCIAL_GENERATION_FORMATS.instagramPost].height}</span>
      </label>
      <label class="social-settings__field">
        <span class="social-settings__label">LinkedIn posts</span>
        <input
          type="number"
          id="social-count-linkedin-posts"
          class="social-settings__input"
          min="${SOCIAL_MEDIA_COUNT_LIMITS.linkedinPosts.min}"
          max="${SOCIAL_MEDIA_COUNT_LIMITS.linkedinPosts.max}"
          value="${SOCIAL_MEDIA_DEFAULT_COUNTS.linkedinPosts}"
        />
        <span class="social-settings__sublabel">${SOCIAL_FORMAT_SIZES[SOCIAL_GENERATION_FORMATS.linkedinPost].width}×${SOCIAL_FORMAT_SIZES[SOCIAL_GENERATION_FORMATS.linkedinPost].height}</span>
      </label>
      <label class="social-settings__field">
        <span class="social-settings__label">Stories</span>
        <input
          type="number"
          id="social-count-stories"
          class="social-settings__input"
          min="${SOCIAL_MEDIA_COUNT_LIMITS.stories.min}"
          max="${SOCIAL_MEDIA_COUNT_LIMITS.stories.max}"
          value="${SOCIAL_MEDIA_DEFAULT_COUNTS.stories}"
        />
        <span class="social-settings__sublabel">${SOCIAL_FORMAT_SIZES[SOCIAL_GENERATION_FORMATS.story].width}×${SOCIAL_FORMAT_SIZES[SOCIAL_GENERATION_FORMATS.story].height}</span>
      </label>
      <label class="social-settings__field">
        <span class="social-settings__label">Reels</span>
        <input
          type="number"
          id="social-count-reels"
          class="social-settings__input"
          min="${SOCIAL_MEDIA_COUNT_LIMITS.reels.min}"
          max="${SOCIAL_MEDIA_COUNT_LIMITS.reels.max}"
          value="${SOCIAL_MEDIA_DEFAULT_COUNTS.reels}"
        />
        <span class="social-settings__sublabel">${SOCIAL_FORMAT_SIZES[SOCIAL_GENERATION_FORMATS.reel].width}×${SOCIAL_FORMAT_SIZES[SOCIAL_GENERATION_FORMATS.reel].height}</span>
      </label>
    </div>
    <p id="social-format-hint" class="social-settings__formats"></p>
    <p id="social-count-total" class="social-settings__total" aria-live="polite"></p>
  `;

  root.appendChild(mount);

  const ui: SocialMediaSettingsUi = {
    root: mount,
    instagramPostsInput: mount.querySelector('#social-count-instagram-posts')!,
    linkedinPostsInput: mount.querySelector('#social-count-linkedin-posts')!,
    storiesInput: mount.querySelector('#social-count-stories')!,
    reelsInput: mount.querySelector('#social-count-reels')!,
    formatHint: mount.querySelector('#social-format-hint')!,
    totalLabel: mount.querySelector('#social-count-total')!,
  };

  const syncLabels = () => {
    const settings = readFromInputs(ui);
    const total = totalSocialMediaCount(settings.counts);
    ui.formatHint.textContent = describeSocialFormatSummary();
    ui.totalLabel.textContent =
      total === 1
        ? `Totaal: 1 frame (${describeSocialCountsSummary(settings.counts)})`
        : `Totaal: ${total} frames (${describeSocialCountsSummary(settings.counts)})`;
    ui.totalLabel.classList.toggle('social-settings__total--warning', total < 1);
  };

  const persist = () => {
    setSocialMediaSettings(readFromInputs(ui));
    syncLabels();
  };

  for (const input of [
    ui.instagramPostsInput,
    ui.linkedinPostsInput,
    ui.storiesInput,
    ui.reelsInput,
  ]) {
    input.addEventListener('change', persist);
    input.addEventListener('input', syncLabels);
  }

  const applyStored = () => {
    const settings = getSocialMediaSettings();
    ui.instagramPostsInput.value = String(settings.counts.instagramPosts);
    ui.linkedinPostsInput.value = String(settings.counts.linkedinPosts);
    ui.storiesInput.value = String(settings.counts.stories);
    ui.reelsInput.value = String(settings.counts.reels);
    syncLabels();
  };

  applyStored();

  return {
    show: () => {
      applyStored();
      mount.hidden = false;
    },
    hide: () => {
      mount.hidden = true;
    },
    readSettings: () => normalizeSocialMediaSettings(readFromInputs(ui)),
    reset: () => {
      resetSocialMediaSettings();
      applyStored();
    },
  };
}

function readFromInputs(ui: SocialMediaSettingsUi): SocialMediaSettings {
  return normalizeSocialMediaSettings({
    counts: {
      instagramPosts: Number.parseInt(ui.instagramPostsInput.value, 10),
      linkedinPosts: Number.parseInt(ui.linkedinPostsInput.value, 10),
      stories: Number.parseInt(ui.storiesInput.value, 10),
      reels: Number.parseInt(ui.reelsInput.value, 10),
    },
  });
}
