import { applicationApi, defaultApplicationApiOrigin } from './fields.ts';

export const applicationEndpoint = `${import.meta.env.VITE_APPLICATION_API_ORIGIN || defaultApplicationApiOrigin}${applicationApi}`;

export type ReferralSource = { id: number; name: string; allowsDetails: boolean };
export type Intake = {
  open: boolean;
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
