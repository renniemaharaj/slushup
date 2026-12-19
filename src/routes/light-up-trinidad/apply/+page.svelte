<script lang="ts">
  import '#lib/styles/campaign.css';
  import { ArrowLeft, Cloud, Code2, Laptop, ShieldCheck } from '@lucide/svelte';
  import CampaignApplication from '#lib/components/CampaignApplication.svelte';
  import SEO from '#lib/components/SEO.svelte';
  import { campaignPath, programmeDocuments } from '#lib/content/promotion.ts';
  import { contacts } from '#lib/content/profile.ts';

  const glance = [
    { icon: Laptop, text: 'Free development within an agreed scope for qualifying businesses.' },
    { icon: Cloud, text: 'Initial deployment in your own Cloudflare account using the free tier.' },
    { icon: Code2, text: 'Complete production files and source code at handover.' },
    {
      icon: ShieldCheck,
      text: 'You retain ownership of your domain, business assets and intellectual property.'
    }
  ];

  const steps = [
    {
      title: 'Application assessment',
      text: 'We review your business and its fit for the programme.'
    },
    {
      title: 'Consultation and scope',
      text: 'If eligible and capacity allows, we agree the scope with you before development.'
    },
    {
      title: 'Development and handover',
      text: 'We build and deploy your site, then hand over your files at formal acceptance.'
    }
  ];
</script>

<SEO
  title="Apply for Light Up Trinidad 2028 | TheWriterCo"
  description="Check application intake, review the programme terms and apply for your first professional website through Light Up Trinidad 2028."
  name="Light Up Trinidad 2028 application portal"
  shareImage={{
    src: '/campaign/trinidad-social.jpg',
    alt: 'Illustrated Trinidad coastline, mountains, historic architecture and hibiscus'
  }}
/>

<main id="main" class="campaign portal" tabindex="-1">
  <header class="container portal-intro">
    <div>
      <a class="back-link" href={campaignPath}>
        <ArrowLeft class="campaign-icon" aria-hidden="true" /> Back to the programme
      </a>
      <h1>Apply for Light Up Trinidad <em>2028</em></h1>
      <p>Tell us about your business and what you’d like your first website to do.</p>
    </div>
    <img
      src="/campaign/trinidad-coast-small.webp"
      width="730"
      height="487"
      alt=""
      fetchpriority="high"
    />
  </header>

  <div class="container portal-layout">
    <CampaignApplication {disclosures} />

    <aside aria-label="Application guidance">
      <section class="guidance">
        <h2>Programme at a glance</h2>
        <ul class="glance">
          {#each glance as item (item.text)}
            <li><item.icon class="campaign-icon" aria-hidden="true" /><span>{item.text}</span></li>
          {/each}
        </ul>
      </section>

      <section class="guidance">
        <h2>What happens next?</h2>
        <ol class="steps">
          {#each steps as step (step.title)}
            <li>
              <h3>{step.title}</h3>
              <p>{step.text}</p>
            </li>
          {/each}
        </ol>
      </section>

      <section class="guidance">
        <h2>Programme documents</h2>
        <dl>
          {#each programmeDocuments as document (document.title)}
            <dt>{document.title}</dt>
            <dd>{document.description}</dd>
          {/each}
        </dl>
      </section>
    </aside>
  </div>
</main>

{#snippet disclosures()}
  <div class="review-disclosures">
    <details class="disclosure" id="terms-notice">
      <summary>Programme terms</summary>
      <div>
        <p>
          The free offer covers the agreed scope, including an initial consultation, a responsive
          landing website with agreed policy pages, setup, deployment and handover. A custom domain
          is optional. If you choose one, you pay for registration and renewal. Custom backend
          development, application infrastructure, extra development and ongoing support fall
          outside the offer. Any paid work requires a separate agreement on scope and fees.
        </p>
        <p>
          We deploy in your Cloudflare account under its free-tier terms. You control that account,
          can revoke our access and receive your production files and source code. You retain
          ownership of your domain, business assets and intellectual property.
        </p>
        <p>
          Academic participation is optional and has no effect on eligibility. Permission to contact
          you about it is separate from explicit consent to publish freely developed software under
          the MIT licence. Customers can see content you approve for your live website. Any public
          source code excludes client assets, proprietary content and confidential information. If
          you decline publication, we deliver your source code privately. Paid custom work stays
          private. Ownership of newly commissioned paid software transfers to you subject to
          existing third-party and open-source licences.
        </p>
        <p>
          If accepted, we agree the Participation Agreement and Statement of Work with you before
          development begins. The Completion and Handover Certificate records formal acceptance and
          delivery and ends the free development obligations.
        </p>
        <p>
          <a class="campaign-link" href={`${campaignPath}#programme-terms`}
            >Read the programme FAQ</a
          >
        </p>
      </div>
    </details>

    <details class="disclosure" id="application-privacy">
      <summary>Application privacy notice</summary>
      <div>
        <p>
          TheWriterCo uses your application details to assess eligibility, contact you about your
          application and administer the programme. Optional referral answers help us understand how
          people hear about the programme. If you opt in, we may contact you separately about the
          academic initiative. Please leave out identity documents, passwords, payment information
          and other sensitive details.
        </p>
        <p>
          Cloudflare hosts the private application database and processes technical information for
          the Turnstile security check. Its processing can take place outside Trinidad and Tobago.
          Resend processes the email address and receipt for confirmation and tracking-link
          recovery. We restrict application access to authorised programme administrators and retain
          records for as long as needed to administer the programme and meet applicable
          record-keeping obligations.
        </p>
        <p>
          Your business pin is used privately to review your application. After deployment and
          publication approval, the map can show your general community. It may show your exact pin
          if you choose to share it. Anyone who has your private tracking link can view your
          application progress.
        </p>
        <p>
          If you choose Save draft on this device, your contact details, business answers, map pin
          and form choices stay in this browser. The portal can restore your draft for 30 days after
          the last save, including after intake reopens, and clears expired drafts when you next
          visit the form. The browser can retain a saved copy on a shared device. Use Remove saved
          draft or clear this site's browser storage to delete it. Successful submission also clears
          the local copy. The draft excludes any security check response and your terms
          acknowledgement.
        </p>
        <p>
          Contact <a class="campaign-link" href={`mailto:${contacts.personal.email}`}
            >{contacts.personal.email}</a
          >
          to request access, correction or deletion, or ask a privacy question. You can also read
          the
          <a class="campaign-link" href="/privacy-policy/">site privacy policy</a>.
        </p>
      </div>
    </details>
  </div>
{/snippet}

<style>
  .portal {
    --portal-section-space: clamp(1.45rem, 2.5vw, 2.25rem);
    padding-bottom: var(--campaign-space);
  }

  .portal-intro {
    display: grid;
    grid-template-columns: minmax(0, 1.85fr) minmax(0, 1fr);
    align-items: center;
    gap: var(--campaign-space-4);
    padding-bottom: var(--portal-section-space);
  }

  .back-link {
    display: inline-flex;
    min-height: 44px;
    align-items: center;
    gap: var(--campaign-space-1);
    color: var(--campaign-red);
    font-size: var(--campaign-small);
    font-weight: var(--campaign-label-weight);
  }

  .back-link:hover {
    text-decoration: underline;
    text-underline-offset: 0.2em;
  }

  .portal-intro h1 {
    font-size: clamp(2rem, 3.3vw, 3.2rem);
    text-wrap: pretty;
  }

  .portal-intro h1 em {
    color: var(--campaign-red);
    white-space: nowrap;
  }

  .portal-intro p {
    max-width: 54ch;
    margin-top: var(--campaign-space-2);
    color: var(--campaign-ink-muted);
  }

  .portal-intro img {
    width: 100%;
    height: clamp(7.5rem, 13vw, 11rem);
    border-radius: 36% var(--campaign-radius) var(--campaign-radius) var(--campaign-radius) / 55%
      var(--campaign-radius) var(--campaign-radius) var(--campaign-radius);
    object-fit: cover;
    object-position: center 60%;
  }

  .portal-layout {
    display: grid;
    grid-template-columns: minmax(0, 13fr) minmax(0, 7fr);
    align-items: start;
    gap: clamp(2rem, 4vw, 4rem);
  }

  aside {
    display: grid;
    gap: var(--campaign-space-4);
    min-width: 0;
    padding: var(--campaign-space-4);
    border-radius: var(--campaign-radius);
    background: var(--campaign-panel);
    color: var(--campaign-ink-muted);
    font-size: var(--campaign-small);
    line-height: var(--campaign-small-leading);
  }

  .guidance + .guidance {
    padding-top: var(--campaign-space-3);
    border-top: var(--campaign-border);
  }

  .guidance :is(h2, h3, dt) {
    color: var(--forest-deep);
  }

  .guidance h2 {
    font-family: inherit;
    font-size: 1.02rem;
    font-weight: var(--campaign-label-weight);
    letter-spacing: 0;
    line-height: 1.35;
  }

  .glance,
  .steps {
    display: grid;
    gap: var(--campaign-space-2);
    margin: var(--campaign-space-2) 0 0;
  }

  .glance {
    padding: 0;
    list-style: none;
  }

  .glance li {
    display: flex;
    align-items: start;
    gap: var(--campaign-space-2);
  }

  .glance :global(svg) {
    margin-top: 0.1em;
    color: var(--campaign-olive);
  }

  .steps {
    padding-left: 1.1rem;
  }

  .steps li::marker {
    color: var(--campaign-red);
    font-weight: var(--campaign-label-weight);
  }

  .steps h3 {
    font-size: var(--campaign-small);
  }

  .guidance dl {
    margin: var(--campaign-space-2) 0 0;
  }

  .guidance dt {
    font-weight: var(--campaign-label-weight);
  }

  .guidance dd {
    margin: 0.15rem 0 var(--campaign-space-2);
  }

  .review-disclosures {
    margin-block: var(--campaign-space-2);
    border-block: var(--campaign-border);
  }

  .disclosure {
    font-size: var(--campaign-small);
    overflow-wrap: anywhere;
  }

  .disclosure + .disclosure {
    border-top: var(--campaign-border);
  }

  .disclosure div {
    max-width: 68ch;
    padding-bottom: var(--campaign-space-3);
    color: var(--campaign-ink-muted);
  }

  .disclosure p + p {
    margin-top: var(--campaign-space-2);
  }

  @media (max-width: 900px) {
    .portal-layout {
      grid-template-columns: minmax(0, 1fr);
    }
  }

  @media (max-width: 560px) {
    .portal-intro {
      grid-template-columns: minmax(0, 1fr);
      gap: var(--campaign-space-3);
    }

    .portal-intro img {
      height: clamp(5rem, 23vw, 7rem);
      object-position: center 63%;
    }

    aside {
      padding: var(--campaign-space-3);
    }
  }
</style>
