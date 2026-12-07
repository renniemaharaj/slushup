import { expect, it } from 'vitest';
import { captureDraft, encodeDraft, restoreDraft } from '../src/lib/application/draft.ts';

it('restores only application answers and expires the draft after 30 days', () => {
  const form = new FormData();
  form.set('email', 'applicant@example.com');
  form.set('businessName', 'Example business');
  form.set('token', 'challenge');
  form.set('acknowledgement', 'on');
  form.set('requestId', 'request');
  const location = { latitude: 10.2371083, longitude: -61.6158925 };
  const now = Date.UTC(2026, 11, 4);
  const stored = encodeDraft(captureDraft(form, location), now);

  expect(stored).not.toMatch(/challenge|acknowledgement|requestId/);
  expect(restoreDraft(stored, now + 24 * 60 * 60 * 1000)).toMatchObject({
    fields: { email: 'applicant@example.com', businessName: 'Example business' },
    location
  });
  expect(restoreDraft(stored, now + 30 * 24 * 60 * 60 * 1000)).toBeNull();
  expect(restoreDraft('invalid', now)).toBeNull();
});
