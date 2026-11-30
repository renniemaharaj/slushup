import { campaignPath } from './promotion.ts';

export interface Promotion {
  id: string;
  title: string;
  description: string;
  startsAt: string;
  endsAt: string;
  artwork?: string;
  enabled: boolean;
  priority?: number;
  ctaLabel?: string;
  ctaHref?: string;
  version?: string;
  preview?: string;
}

export const promotionTimeZone = 'America/Port_of_Spain';

// Starts are inclusive; ends are exclusive. Midnight Jan 1 includes all of Dec 31.
export const promotions: Promotion[] = [
  {
    id: 'light-up-trinidad-2028',
    version: '1',
    title: 'Light Up Trinidad 2028',
    description: 'A first website for 1,000 new and emerging businesses in Trinidad and Tobago.',
    startsAt: '2026-11-01T00:00:00-04:00',
    endsAt: '2029-01-01T00:00:00-04:00',
    enabled: true,
    priority: 100,
    ctaLabel: 'Explore the offer',
    ctaHref: campaignPath
  }
];

export function isPromotionActive(promotion: Promotion, now: number): boolean {
  const explicitZone = /(?:Z|[+-]\d{2}:\d{2})$/;
  if (
    !promotion.enabled ||
    !explicitZone.test(promotion.startsAt) ||
    !explicitZone.test(promotion.endsAt)
  ) {
    return false;
  }

  const start = Date.parse(promotion.startsAt);
  const end = Date.parse(promotion.endsAt);
  return Number.isFinite(start) && Number.isFinite(end) && start < end && start <= now && now < end;
}

export function activePromotions(items: Promotion[], now: number): Promotion[] {
  return orderPromotions(items.filter((item) => isPromotionActive(item, now)));
}

export function orderPromotions(items: Promotion[]): Promotion[] {
  return items.toSorted(
    (a, b) => (b.priority ?? 0) - (a.priority ?? 0) || a.id.localeCompare(b.id)
  );
}

export function promotionDismissalKey(id: string): string {
  return `thewriterco:promotion:${id}:dismissed-version`;
}

export function promotionVersion(promotion: Promotion): string {
  return promotion.version ?? '1';
}

export function promotionValidity(promotion: Promotion): string {
  const format = new Intl.DateTimeFormat('en-TT', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: promotionTimeZone
  });
  return `${format.format(new Date(promotion.startsAt))} – ${format.format(new Date(Date.parse(promotion.endsAt) - 1))}`;
}
