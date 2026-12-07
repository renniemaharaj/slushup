import { formFields } from './fields.ts';
import { referralDetailsMax } from './referrals.mjs';
import { isLocalLocation, type BusinessLocation } from '../maps/location.ts';

export const draftKey = 'light-up-trinidad-application-draft';
const draftLifetime = 30 * 24 * 60 * 60 * 1000;

export type ApplicationDraft = {
  fields: Record<string, string>;
  referralSourceId: string;
  referralOther: string;
  location: BusinessLocation | null;
  academicInterest: boolean;
  shareExact: boolean;
};

export function captureDraft(data: FormData, location: BusinessLocation | null): ApplicationDraft {
  return {
    fields: Object.fromEntries(formFields.map(({ key }) => [key, String(data.get(key) ?? '')])),
    referralSourceId: String(data.get('referralSourceId') ?? ''),
    referralOther: String(data.get('referralOther') ?? ''),
    location,
    academicInterest: data.has('academicInterest'),
    shareExact: data.has('shareExact')
  };
}

export function restoreDraft(raw: string | null, now = Date.now()): ApplicationDraft | null {
  if (!raw) {
    return null;
  }

  try {
    const stored = JSON.parse(raw);
    if (
      stored?.version !== 1 ||
      !stored.draft ||
      typeof stored.draft !== 'object' ||
      !Number.isFinite(stored.expiresAt) ||
      stored.expiresAt <= now ||
      stored.expiresAt > now + draftLifetime
    ) {
      return null;
    }

    const { draft } = stored;
    const fields = Object.fromEntries(
      formFields.map(({ key, max }) => {
        const value = draft?.fields?.[key];
        return [key, typeof value === 'string' ? value.slice(0, max) : ''];
      })
    );
    const point = draft?.location;
    const location = isLocalLocation(point?.latitude, point?.longitude)
      ? { latitude: point.latitude, longitude: point.longitude }
      : null;

    return {
      fields,
      location,
      referralSourceId:
        typeof draft?.referralSourceId === 'string' &&
        /^[1-9]\d{0,15}$/.test(draft.referralSourceId)
          ? draft.referralSourceId
          : '',
      referralOther:
        typeof draft?.referralOther === 'string'
          ? draft.referralOther.slice(0, referralDetailsMax)
          : '',
      academicInterest: draft?.academicInterest === true,
      shareExact: draft?.shareExact === true
    };
  } catch {
    return null;
  }
}

export function encodeDraft(draft: ApplicationDraft, now = Date.now()) {
  return JSON.stringify({ version: 1, expiresAt: now + draftLifetime, draft });
}
