# Website policies

Five short policies are maintained in `src/lib/content/policies.ts` and prerendered through `src/routes/[policy]/`. The shared renderer and footer use the same registry, keeping labels and navigation consistent. Contact details come from `profile.ts`.

The content describes the actual static website. Cookie preferences and promotion dismissals use local storage. The banner stack restores the scheduling, dismissal, and optional-integration consent support from `main`; no optional tracking integrations are configured. Hosting-platform security/access cookies and logs remain separate.

The campaign map loads OpenStreetMap tiles when it enters the viewport. It does not request device geolocation, and business coordinates represent village centres. The policies describe these map requests and the footer control for reopening cookie preferences.

Project scope, fees, payment, ownership, cancellation, and ongoing support are left to a written engagement agreement and applicable law. The policies are generic website terms and do not assert compliance certification or replace project-specific terms.

Background references reviewed on 16 November 2026:

- [TT-CSIRT: General Privacy Principles](https://ttcsirt.gov.tt/data-protection/): purpose limitation, necessary collection/retention, safeguards, access and correction.
- [Trinidad and Tobago Parliament: Data Protection Act, 2011](https://www.ttparliament.org/publication/the-data-protection-act-2011/): local legislative source; no claim is made here about the commencement of every provision.
- [ICO: Cookies and similar technologies](https://ico.org.uk/for-organisations/direct-marketing-and-privacy-and-electronic-communications/guide-to-pecr/cookies-and-similar-technologies/): reference for distinguishing optional tracking from necessary access/security storage, not an assertion that UK law governs every visitor or engagement.
