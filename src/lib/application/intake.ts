import { applicationApi } from './fields.ts';

export const applicationEndpoint = `${import.meta.env.VITE_APPLICATION_API_ORIGIN ?? 'https://light-up-trinidad-intake.thewriterco.pages.dev'}${applicationApi}`;

export type Intake = { open: boolean; announcement: string; siteKey: string };

export async function fetchIntake(): Promise<Intake> {
  const response = await fetch(`${applicationEndpoint}/intake`, {
    signal: AbortSignal.timeout(8000)
  });

  if (!response.ok) {
    throw new Error('Could not check intake availability.');
  }

  return response.json();
}
