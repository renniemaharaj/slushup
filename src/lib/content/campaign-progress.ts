export interface CampaignBusiness {
  id: string;
  name: string;
  village: string;
  website: string;
  description: string;
  latitude: number;
  longitude: number;
  exact?: boolean;
}

export const campaignGoal = 1000;

// Village centres identify communities, not exact business addresses.
export const campaignBusinesses: CampaignBusiness[] = [
  {
    id: 'slush-up',
    name: 'Slush Up',
    village: 'La Brea Village',
    website: 'https://slushuptt.com/',
    description: 'Mobile bars, event beverages, and frozen treats.',
    latitude: 10.2371083,
    longitude: -61.6158925
  }
];

export const campaignSpotsTaken = campaignBusinesses.length;
export const campaignSpotsRemaining = Math.max(0, campaignGoal - campaignSpotsTaken);
