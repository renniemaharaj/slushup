import { parseConsent } from './preferences.ts';

function showInitialBanners(readConsent: typeof parseConsent) {
  const stack = document.currentScript?.parentElement;
  if (!stack) {
    return;
  }

  function readStorage(key: string) {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  }

  const now = Date.now();
  for (const slot of stack.querySelectorAll<HTMLElement>('[data-dismissal-key]')) {
    const { startsAt, endsAt, dismissalKey, version } = slot.dataset;
    const scheduled = Number(startsAt) <= now && now < Number(endsAt);
    slot.hidden = !scheduled || readStorage(dismissalKey!) === version;
  }

  const cookie = stack.querySelector<HTMLElement>('[data-consent-key]');
  if (cookie) {
    cookie.hidden = Boolean(readConsent(readStorage(cookie.dataset.consentKey!)));
  }
}

// Run before the browser lays out the page. Both functions are self-contained after compilation.
export const initialBannerScript = `<script data-initial-banners>(${showInitialBanners})(${parseConsent})</script>`;
