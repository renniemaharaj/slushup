import { applicationRoute, json } from '../../application.ts';
import type { ProgrammeCapacity } from '../../../src/lib/application/programme.ts';
import type { CampaignBusiness } from '../../../src/lib/content/campaign-progress.ts';

export const onRequest = applicationRoute('GET', async ({ env }) => {
  const summary = await env
    .APPLICATIONS!.prepare(
      `SELECT capacity, occupied, remaining, completed, accepted, awaiting, open, availability, announcement,
      (SELECT json_group_array(json_object(
        'id', public_id, 'name', business_name, 'village', public_community, 'website', public_website,
        'description', '', 'latitude', latitude, 'longitude', longitude, 'exact', json(exact)
      )) FROM (
        SELECT reference, public_id, business_name, public_community, public_website,
          CASE publication_mode WHEN 'exact' THEN 'true' ELSE 'false' END AS exact,
          CASE WHEN publication_mode = 'exact' THEN latitude ELSE public_latitude END AS latitude,
          CASE WHEN publication_mode = 'exact' THEN longitude ELSE public_longitude END AS longitude
        FROM applications
        WHERE status = 'Completed' AND legacy_online = 0 AND public_id IS NOT NULL AND (
          (publication_mode = 'exact' AND share_exact = 1 AND latitude IS NOT NULL AND longitude IS NOT NULL)
          OR (publication_mode = 'community' AND public_latitude IS NOT NULL AND public_longitude IS NOT NULL)
        ) AND (public_website LIKE 'https://%' OR public_website LIKE 'http://%')
        ORDER BY updated_at, reference
      )) AS businesses
    FROM programme_capacity`
    )
    .first<ProgrammeCapacity & { announcement: string; businesses: string }>();

  if (!summary) {
    return json({ message: 'Programme capacity is temporarily unavailable.' }, 503);
  }

  const { businesses, announcement, ...programme } = summary;
  return json({
    announcement,
    programme: { ...programme, open: Boolean(programme.open) },
    businesses: JSON.parse(businesses) as CampaignBusiness[]
  });
});
