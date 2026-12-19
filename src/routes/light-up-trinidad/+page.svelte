<script lang="ts">
  import '#lib/styles/campaign.css';
  import { onMount } from 'svelte';
  import {
    ArrowDown,
    ArrowUpRight,
    Check,
    Cloud,
    Code2,
    FileText,
    Layers3,
    Minus,
    PackageCheck,
    ShieldCheck,
    Compass,
    MessageSquareText
  } from '@lucide/svelte';
  import CampaignProgress from '#lib/components/CampaignProgress.svelte';
  import CampaignShare from '#lib/components/CampaignShare.svelte';
  import SEO from '#lib/components/SEO.svelte';
  import { trackingPath, type ProgrammeCapacity } from '#lib/application/programme.ts';
  import { campaignGoal } from '#lib/content/campaign-progress.ts';
  import { contacts } from '#lib/content/profile.ts';
  import { applicationPath, programmeDocuments, promotion } from '#lib/content/promotion.ts';

  const stages = [
    {
      title: 'Consultation and planning',
      icon: MessageSquareText,
      text: 'We learn how your business operates, assess what it needs and agree the development scope with you.'
    },
    {
      title: 'Design and development',
      icon: Code2,
      text: 'We design and build a responsive professional website tailored to your business, including applicable policy pages.'
    },
    {
      title: 'Deployment and setup',
      icon: Cloud,
      text: 'We deploy your website through your own Cloudflare account using its free hosting tier.'
    },
    {
      title: 'Handover and independence',
      icon: PackageCheck,
      text: 'You receive complete production-ready files and source code. Formal handover concludes the agreed engagement so you can manage your website independently.'
    }
  ];

  const exclusions = [
    'Optional custom domain registration and renewal.',
    'Backend development and application infrastructure.',
    'Additional development beyond the agreed scope.',
    'Ongoing maintenance and technical support.'
  ];

  const ownership = [
    {
      title: 'Complete files and source code',
      icon: Code2,
      text: 'Keep the production-ready website files and retain ownership of your domain, business assets and intellectual property.'
    },
    {
      title: 'Your Cloudflare account',
      icon: Cloud,
      text: 'Manage your deployment from your own dashboard and revoke our Cloudflare access at any time.'
    },
    {
      title: 'Freedom to move',
      icon: Compass,
      text: 'Engage another developer or move to another hosting provider whenever you choose.'
    },
    {
      title: 'No obligatory fees from us',
      icon: ShieldCheck,
      text: 'The initiative charges no obligatory maintenance or hosting fees.'
    }
  ];

  const faq = [
    {
      question: 'Who can apply, and how are applications assessed?',
      answer:
        'We review your business stage, current operations, need for a first professional website and whether the work fits the programme. Eligible applications proceed as capacity allows. Submitting an application does not guarantee acceptance.'
    },
    {
      question: 'What does free development cover?',
      answer:
        'Free development covers the agreed scope: an initial consultation, a responsive landing website with agreed policy pages, deployment and handover. Your Statement of Work sets out the deliverables and revisions. Further work requires a separate agreement.'
    },
    {
      question: 'Do I need to pay for a domain name?',
      answer:
        'A custom domain is optional. You can use the address Cloudflare provides. If you choose a custom domain, you register and renew it in your own name and pay the registrar directly. We can connect it during the agreed setup.'
    },
    {
      question: 'Who hosts my website, and can I move it?',
      answer:
        'Cloudflare provides the underlying hosting infrastructure under its terms and free-tier conditions. You control the account and can use the production files and source code you receive at handover to move your site.'
    },
    {
      question: 'What does the academic checkbox on the form mean?',
      answer:
        'It gives us permission to contact you about the separate academic initiative. Publication requires explicit consent through the Participation Agreement. Declining either option leaves your eligibility unchanged.'
    },
    {
      question: 'What is published through the academic initiative?',
      answer:
        'With explicit consent, we may publish the freely developed source code under the MIT licence. Each participating site has its own Git branch in the public Light Up Trinidad repository. Customers can see the content you approve for display on your live website. The public source code excludes client assets, proprietary content and confidential information, including website assets supplied by your business. If you decline publication, we deliver your source code privately.'
    },
    {
      question: 'Who owns paid custom development?',
      answer:
        'Newly commissioned paid software transfers to you subject to existing third-party and open-source licences. Paid custom work stays private.'
    },
    {
      question: 'Can I request changes or technical support after handover?',
      answer:
        'Additional development, maintenance and technical support require a separate arrangement. We agree the scope and any fees before that work begins.'
    },
    {
      question: 'When does the free development engagement begin and end?',
      answer:
        'The engagement begins once the Participation Agreement and Statement of Work are agreed. The Completion and Handover Certificate records acceptance and delivery and concludes the free development obligations.'
    },
    {
      question: 'How do I refer a business or check intake?',
      answer:
        'Use a referral button to copy this page’s official link and share it with the business owner so they can apply directly. The intake status above and on the application page shows whether new submissions are being accepted.'
    }
  ];

  let programme = $state<ProgrammeCapacity>();
  let announcement = $state('');
  let unavailable = $state(false);

  onMount(() => {
    function followLegacyLink() {
      if (window.location.hash === '#application') {
        window.location.replace(applicationPath + window.location.search);
      }
    }

    followLegacyLink();
    window.addEventListener('hashchange', followLegacyLink);
    return () => window.removeEventListener('hashchange', followLegacyLink);
  });

  const intakeLabel = $derived.by(() => {
    if (programme) {
      if (programme.availability === 'full') {
        return 'Applications closed · programme full';
      }

      return programme.open ? 'Applications are open' : 'Intake temporarily closed';
    }

    return unavailable
      ? 'Intake status unavailable'
      : 'Check current intake on the application page';
  });
</script>

<SEO
  title="Light Up Trinidad 2028 | TheWriterCo"
  description="Professional websites for qualifying businesses in Trinidad and Tobago through 2028. Explore the programme, check intake and refer a business."
  name="Light Up Trinidad 2028"
  shareImage={{
    src: '/campaign/trinidad-social.jpg',
    alt: 'Illustrated Trinidad coastline, mountains, historic architecture and hibiscus'
  }}
/>

<main id="main" class="campaign" tabindex="-1">
  <section class="container hero" aria-labelledby="promotion-title">
    <div class="hero-copy">
      <p class="eyebrow">Business website initiative</p>
      <h1 id="promotion-title">Light Up <span>Trinidad <em>2028</em></span></h1>
      <p class="hero-lead">
        Professional websites for up to {(programme?.capacity ?? campaignGoal).toLocaleString(
          'en-TT'
        )} qualifying businesses in Trinidad and Tobago through 2028.
      </p>
      <p>Give your business a place online to show what you do and help customers find you.</p>
      <div class="actions">
        <a class="campaign-button" href={applicationPath}>
          {programme?.open === false ? 'View application portal' : 'Apply now'}
          <ArrowUpRight class="campaign-icon" aria-hidden="true" />
        </a>
        <CampaignShare />
      </div>
      <p class="intake-label" role="status">
        <span class:open={programme?.open} aria-hidden="true"></span>{intakeLabel}
      </p>
    </div>
    <div class="hero-art">
      <img
        src="/campaign/light-up-trinidad-flyer.webp"
        width="1024"
        height="1536"
        alt="Light Up Trinidad 2028 flyer. From November 2026 to December 2028, qualifying businesses can receive a free technology consultation, a frontend website, and Cloudflare Pages deployment."
        fetchpriority="high"
      />
    </div>
  </section>

  <nav class="container jump-links" aria-label="Programme sections">
    <a href="#businesses"
      ><ArrowDown class="campaign-icon" aria-hidden="true" /> Businesses online</a
    >
    <a href="#programme">How it works</a>
    <a href="#eligibility">Eligibility</a>
    <a href="#programme-terms">Programme terms and FAQ</a>
    <a href={trackingPath}>Track an application</a>
  </nav>

  <div class="container section-space" id="businesses">
    <CampaignProgress
      standalone
      onProgramme={(result) => {
        programme = result?.programme;
        announcement = result?.announcement ?? '';
        unavailable = !result;
      }}
    />
  </div>

  <div class="container editorial-pair section-space">
    <section id="programme" aria-labelledby="programme-title">
      <h2 id="programme-title">From consultation to ownership.</h2>
      <p class="section-intro">
        Qualifying businesses pay no initial development fees for work within the agreed scope.
      </p>
      <ol class="editorial-list">
        {#each stages as stage (stage.title)}
          <li>
            <stage.icon class="campaign-icon feature" aria-hidden="true" />
            <div>
              <h3>{stage.title}</h3>
              <p>{stage.text}</p>
            </div>
          </li>
        {/each}
      </ol>
    </section>

    <section id="eligibility" aria-labelledby="eligibility-title">
      <h2 id="eligibility-title">Built for businesses getting started.</h2>
      <div class="eligibility-lists">
        <div>
          <h3>Who should apply</h3>
          <ul>
            {#each promotion.eligibility as criterion (criterion)}
              <li><Check class="campaign-icon" aria-hidden="true" />{criterion}</li>
            {/each}
          </ul>
        </div>
        <div>
          <h3>Outside the free programme</h3>
          <ul>
            {#each exclusions as exclusion (exclusion)}
              <li><Minus class="campaign-icon" aria-hidden="true" />{exclusion}</li>
            {/each}
          </ul>
        </div>
      </div>
      <p class="scope-note">
        Additional services are available separately on a paid basis. There is no obligation to
        purchase them.
      </p>
    </section>
  </div>

  <section class="ownership dark section-space" aria-labelledby="ownership-title">
    <div class="container ownership-layout">
      <div>
        <p class="eyebrow">Ownership and independence</p>
        <h2 id="ownership-title">Your business.<br />Your website.</h2>
        <p class="ownership-lead">We build it. You control it.</p>
      </div>
      <ul>
        {#each ownership as benefit (benefit.title)}
          <li>
            <benefit.icon class="campaign-icon feature" aria-hidden="true" />
            <div>
              <h3>{benefit.title}</h3>
              <p>{benefit.text}</p>
            </div>
          </li>
        {/each}
      </ul>
      <p class="hosting-note">
        We manage initial deployment through your own Cloudflare account. Cloudflare is responsible
        for the underlying hosting infrastructure, subject to its terms and free-tier conditions.
      </p>
    </div>
  </section>

  <section class="container academic section-space" id="academic" aria-labelledby="academic-title">
    <figure>
      <img src="/campaign/developer-study.webp" width="900" height="600" alt="" loading="lazy" />
    </figure>
    <div>
      <p class="eyebrow">Separate academic initiative</p>
      <h2 id="academic-title">Help aspiring developers learn.</h2>
      <p>
        If you choose to take part, your project can help aspiring developers learn how a business
        website is built. Your choice has no effect on eligibility.
      </p>
      <p>
        The application only asks for permission to contact you. We seek separate, explicit consent
        before publishing the free website code. Customers can see content you approve for your live
        website. Your business assets, proprietary content and confidential information are excluded
        from the shared code, and paid custom work stays private.
      </p>
    </div>
  </section>

  <section
    class="container documents section-space"
    id="engagement"
    aria-labelledby="documents-title"
  >
    <h2 id="documents-title">Clear commitments. Defined responsibilities.</h2>
    <p class="section-intro">Three documents govern each accepted development engagement.</p>
    <ol>
      {#each programmeDocuments as document, index (document.title)}
        {@const Icon = [FileText, Layers3, PackageCheck][index]}
        <li>
          <Icon class="campaign-icon feature" aria-hidden="true" />
          <h3>{document.title}</h3>
          <p>{document.description}</p>
        </li>
      {/each}
    </ol>
    <p>
      Subsequent development, maintenance and technical support require separate arrangements and
      may incur charges.
    </p>
  </section>

  <section class="container faq section-space" id="programme-terms" aria-labelledby="faq-title">
    <div>
      <h2 id="faq-title">Frequently asked questions</h2>
      <p class="section-intro">
        For application follow-ups, include your reference when you <a
          class="campaign-link"
          href={`mailto:${contacts.support.email}`}>contact us</a
        >.
      </p>
    </div>
    <div class="faq-items">
      {#each faq as item (item.question)}
        <details>
          <summary>{item.question}</summary>
          <p>{item.answer}</p>
        </details>
      {/each}
    </div>
  </section>

  <section class="closing section-space" id="application" aria-labelledby="closing-title">
    <div class="container closing-layout">
      <div>
        <p class="eyebrow">Applications and referrals</p>
        <h2 id="closing-title">Let's light up your business.</h2>
        <p>
          Apply for your first professional website or share the programme with a business owner.
        </p>
      </div>
      <div class="closing-actions">
        <p class="intake-label" role="status">
          <span class:open={programme?.open} aria-hidden="true"></span>{intakeLabel}
        </p>
        {#if announcement}<p>{announcement}</p>{/if}
        <div class="actions">
          <a href={applicationPath} class="campaign-button">
            {programme?.open === false ? 'View application portal' : 'Apply now'}
            <ArrowUpRight class="campaign-icon" aria-hidden="true" />
          </a>
          <CampaignShare />
        </div>
      </div>
    </div>
  </section>
</main>

<style>
  .hero {
    position: relative;
    display: grid;
    grid-template-columns: 0.95fr 1fr;
    align-items: center;
    gap: clamp(1.25rem, 3vw, 3rem);
    padding-block: var(--campaign-space-3) var(--campaign-space-4);
  }

  .hero-copy {
    padding-block: 1.2rem;
  }

  .hero h1 {
    font-size: clamp(2.8rem, 5.3vw, 5.75rem);
    text-wrap: wrap;
  }

  .hero h1 span {
    display: block;
  }

  .hero h1 em {
    color: var(--campaign-red);
    white-space: nowrap;
  }

  .hero-lead {
    max-width: 33ch;
    margin-top: 1.35rem;
    font-size: clamp(1.05rem, 1.7vw, 1.38rem);
    font-weight: 700;
  }

  .hero-lead + p {
    max-width: 43ch;
    margin-top: 0.65rem;
  }

  .hero .actions {
    margin-top: 1.55rem;
  }

  .hero-art {
    width: min(100%, 24rem);
    justify-self: center;
  }

  .hero-art img {
    display: block;
    width: 100%;
    height: auto;
    border-radius: var(--campaign-radius);
  }

  .intake-label {
    display: flex;
    align-items: center;
    gap: var(--campaign-space-1);
    margin-top: 0.85rem;
    font-size: var(--campaign-meta);
    font-weight: var(--campaign-label-weight);
  }

  .intake-label span {
    width: 0.56rem;
    height: 0.56rem;
    flex: none;
    border-radius: 50%;
    background: #a4662e;
  }

  .intake-label span.open {
    background: var(--campaign-olive);
  }

  .jump-links {
    display: flex;
    flex-wrap: wrap;
    gap: 0 1.5rem;
    padding-block: 0.25rem;
    border-block: var(--campaign-border);
  }

  .jump-links a {
    display: inline-flex;
    min-height: 44px;
    align-items: center;
    gap: 0.4rem;
    font-size: var(--campaign-meta);
    font-weight: var(--campaign-label-weight);
  }

  .jump-links a:hover {
    text-decoration: underline;
  }

  .section-space {
    margin-top: var(--campaign-space);
  }

  .editorial-pair {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: clamp(1.8rem, 5vw, 5rem);
  }

  :is(.editorial-pair, .academic, .ownership, .faq, .closing) h2 {
    font-size: var(--campaign-heading-column);
  }

  .section-intro {
    margin-top: 0.8rem;
  }

  .editorial-list,
  .eligibility-lists ul,
  .ownership ul,
  .documents ol {
    padding: 0;
    list-style: none;
  }

  .editorial-list {
    margin: 1.4rem 0 0;
  }

  .editorial-list li {
    display: grid;
    grid-template-columns: var(--campaign-icon-feature) 1fr;
    align-items: start;
    gap: 0.85rem;
    padding-block: 1rem;
    border-top: var(--campaign-border);
  }

  .editorial-list li > :global(svg) {
    color: var(--campaign-olive);
  }

  .campaign h3 {
    margin-bottom: var(--campaign-space-1);
  }

  .eligibility-lists {
    display: grid;
    gap: var(--campaign-space-4);
    margin-top: var(--campaign-space-4);
  }

  .eligibility-lists > div {
    padding-top: var(--campaign-space-2);
    border-top: var(--campaign-border);
  }

  .eligibility-lists h3 {
    color: var(--campaign-olive);
  }

  .eligibility-lists > div + div h3 {
    color: var(--campaign-red);
  }

  .eligibility-lists ul {
    display: grid;
    gap: 0.5rem;
    margin: 0.75rem 0 0;
  }

  .eligibility-lists li {
    display: flex;
    align-items: baseline;
    gap: 0.65rem;
  }

  .eligibility-lists li :global(svg) {
    flex: none;
    align-self: start;
    margin-top: 0.15rem;
    color: var(--campaign-olive);
  }

  .eligibility-lists > div + div :global(svg) {
    color: var(--campaign-red);
  }

  .scope-note {
    margin-top: 1.35rem;
    padding-top: 0.85rem;
    border-top: var(--campaign-border);
    font-size: 0.9rem;
  }

  .ownership {
    padding-block: var(--campaign-space);
    color: var(--ivory);
  }

  .ownership-layout {
    display: grid;
    grid-template-columns: 0.82fr 1.18fr;
    gap: 2.25rem;
  }

  .ownership .eyebrow,
  .ownership li :global(svg) {
    color: var(--lime);
  }

  .ownership-lead {
    margin-top: 0.9rem;
    font-size: 1.2rem;
  }

  .ownership ul {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 1.25rem;
    margin: 0;
  }

  .ownership li {
    display: flex;
    align-items: start;
    gap: 0.75rem;
  }

  .ownership li :global(svg) {
    flex: none;
  }

  .ownership li p,
  .hosting-note {
    color: var(--on-dark);
    font-size: 0.9rem;
  }

  .hosting-note {
    grid-column: 1 / -1;
    padding-top: 1rem;
    border-top: 1px solid #637963;
  }

  .academic {
    display: grid;
    grid-template-columns: 0.95fr 1.05fr;
    align-items: center;
    gap: clamp(1.5rem, 5vw, 5rem);
  }

  .academic figure {
    margin: 0;
  }

  .academic img {
    width: 100%;
    height: auto;
    border-radius: var(--campaign-radius) var(--campaign-radius) 30% var(--campaign-radius);
  }

  .academic h2 ~ p {
    margin-top: 0.9rem;
  }

  .documents ol {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 1.25rem;
    margin-block: 1.5rem;
  }

  .documents li {
    padding-top: 1rem;
    border-top: var(--campaign-border);
  }

  .documents li :global(svg) {
    display: inline-block;
    margin-right: 0.55rem;
    color: var(--campaign-red);
    vertical-align: middle;
  }

  .documents li h3 {
    margin-top: 0.65rem;
  }

  .faq {
    display: grid;
    grid-template-columns: minmax(0, 0.6fr) minmax(0, 1.4fr);
    gap: clamp(1.5rem, 5vw, 5rem);
  }

  .faq-items {
    border-top: var(--campaign-border);
  }

  .faq details {
    border-bottom: var(--campaign-border);
  }

  .faq details p {
    max-width: 66ch;
    padding-block: var(--campaign-space-1) var(--campaign-space-3);
    color: var(--campaign-ink-muted);
  }

  .closing {
    padding-block: var(--campaign-space);
    border-top: var(--campaign-border);
    background: var(--campaign-panel);
  }

  .closing-layout {
    display: grid;
    grid-template-columns: 1fr 0.8fr;
    align-items: center;
    gap: 1.5rem;
  }

  .closing h2 + p,
  .closing .actions {
    margin-top: 0.85rem;
  }

  @media (max-width: 740px) {
    .hero,
    .editorial-pair,
    .ownership-layout,
    .academic,
    .faq,
    .closing-layout,
    .documents ol {
      grid-template-columns: minmax(0, 1fr);
    }

    .hero {
      padding-top: 0.85rem;
    }

    .hero h1 {
      font-size: clamp(2.35rem, 10vw, 4.4rem);
    }

    .academic figure {
      order: 1;
    }
  }

  @media (max-width: 480px) {
    .ownership ul {
      grid-template-columns: minmax(0, 1fr);
    }
  }
</style>
