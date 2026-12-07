import type { CampaignBusiness } from '../content/campaign-progress.ts';
import type { ApplicationProgress, ProgrammeCapacity } from './programme.ts';
import { applicationApi, defaultApplicationApiOrigin } from './fields.ts';

export const applicationEndpoint = `${import.meta.env.VITE_APPLICATION_API_ORIGIN || defaultApplicationApiOrigin}${applicationApi}`;

export type ReferralSource = { id: number; name: string; allowsDetails: boolean };
export type Intake = {
  open: boolean;
  programme?: ProgrammeCapacity;
  announcement: string;
  siteKey: string;
  referralSources: ReferralSource[];
  selectedReferralId: number | null;
};

export async function fetchIntake(code?: string | null): Promise<Intake> {
  const url = new URL(`${applicationEndpoint}/intake`, window.location.origin);
  if (code) {
    url.searchParams.set('ref', code);
  }

  const response = await fetch(url, {
    credentials: 'omit',
    signal: AbortSignal.timeout(8000)
  });

  if (!response.ok) {
    throw new Error('Could not check intake availability.');
  }

  return response.json();
}

export async function fetchProgramme(signal: AbortSignal): Promise<{
  programme: ProgrammeCapacity;
  businesses: CampaignBusiness[];
  announcement: string;
}> {
  const response = await fetch(`${applicationEndpoint}/programme`, { credentials: 'omit', signal });
  if (!response.ok) {
    throw new Error('Programme availability is temporarily unavailable.');
  }

  return response.json();
}

export async function fetchApplicationProgress(token: string): Promise<ApplicationProgress | null> {
  const response = await fetch(`${applicationEndpoint}/track`, {
    method: 'POST',
    credentials: 'omit',
    headers: { 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(8000),
    body: JSON.stringify({ token })
  });

  if (response.status === 404) {
    return null;
  }
  if (!response.ok) {
    throw new Error('Application status is temporarily unavailable.');
  }

  return response.json();
}
