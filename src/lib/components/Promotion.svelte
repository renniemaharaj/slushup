<script lang="ts">
  import { ArrowUpRight, Check } from '@lucide/svelte';
  import { applicationPath, promotion } from '#lib/content/promotion.ts';
  import CampaignProgress from './CampaignProgress.svelte';
  import { campaignGoal } from '#lib/content/campaign-progress.ts';
  import type { ProgrammeCapacity } from '#lib/application/programme.ts';
  import RemainingSpots from './RemainingSpots.svelte';

  let { standalone = false }: { standalone?: boolean } = $props();
  let programme = $state<ProgrammeCapacity>();
  const goal = $derived(programme?.capacity ?? campaignGoal);
  const heading = $derived(standalone ? 'h1' : 'h2');
  const sectionHeading = $derived(standalone ? 'h2' : 'h3');
  const itemHeading = $derived(standalone ? 'h3' : 'h4');
</script>

<section
  id="light-up-trinidad"
  class="section promotion"
  class:standalone
  aria-labelledby="promotion-title"
>
  <div class="container">
    <div class="campaign-meta">
      <p>A TheWriterCo initiative · Trinidad &amp; Tobago</p>
      <p>November 2026 to December 2028</p>
    </div>

    <div class="campaign-intro">
      <div>
        <p class="eyebrow">A little help getting started</p>
        <svelte:element this={heading} id="promotion-title" class="campaign-title">
          Light Up<br />Trinidad <span class="serif">2028.</span>
        </svelte:element>
        <p class="campaign-description">
          Starting a business takes a lot. Getting your first website should be one less thing to
          figure out.
        </p>
      </div>
      <div class="campaign-offer">
        <p class="places">
          <strong
            ><RemainingSpots
              {goal}
              remaining={programme ? programme.capacity - programme.completed : undefined}
            /></strong
          > websites left to reach our goal.
        </p>
        <p>
          We’re helping new and emerging businesses across Trinidad and Tobago get online with
          practical advice and a professional website.
        </p>
        <p class="cost">
          Up to {goal.toLocaleString('en-TT')} qualifying businesses receive free website development
          through 2028.
        </p>
        <a class="apply-link" href={applicationPath}>
          Apply for a spot <ArrowUpRight size={20} aria-hidden="true" />
        </a>
        <p class="application-note">Check intake availability and apply online.</p>
      </div>
    </div>

    <CampaignProgress {standalone} onProgramme={(result) => (programme = result?.programme)} />

    <div class="campaign-details">
      <div>
        <svelte:element this={sectionHeading} class="detail-heading">What’s included</svelte:element
        >
        <ol class="benefits">
          {#each promotion.benefits as benefit, index}
            <li>
              <span class="benefit-number" aria-hidden="true">0{index + 1}</span>
              <div>
                <svelte:element this={itemHeading} class="item-heading"
                  >{benefit.title}</svelte:element
                >
                <p>{benefit.description}</p>
              </div>
            </li>
          {/each}
        </ol>
      </div>
      <div class="eligibility">
        <svelte:element this={sectionHeading} class="detail-heading"
          >Is this for you?</svelte:element
        >
        <p>We’re looking for:</p>
        <ul>
          {#each promotion.eligibility as requirement}
            <li>
              <Check size={18} aria-hidden="true" />
              <span>{requirement}</span>
            </li>
          {/each}
        </ul>
        <div class="scope-note">
          <svelte:element this={itemHeading} class="item-heading"
            >Need something more involved?</svelte:element
          >
          <p>
            Backend development and application infrastructure are outside this offer. We can
            discuss that work separately, billed hourly based on the scope and effort.
          </p>
        </div>
      </div>
    </div>

    <div class="campaign-terms">
      <p><strong>Before you apply</strong></p>
      <ul>
        <li>Applying does not guarantee approval.</li>
        <li>Approved work is queued and delivered as capacity allows.</li>
        <li>Domain registration is not included.</li>
      </ul>
    </div>
  </div>
</section>

<style>
  .promotion {
    --campaign-red: #a02f27;
    background: #eee9df;
    border-block: 1px solid #d9d1c5;
  }

  .promotion.standalone {
    padding-top: clamp(6.5rem, 10vw, 9.5rem);
  }

  .campaign-meta {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    gap: 0.5rem 2rem;
    padding-bottom: 1.2rem;
    border-bottom: 1px solid #cec7bb;
    color: var(--muted);
    font-size: 0.8rem;
  }

  .campaign-intro {
    display: grid;
    grid-template-columns: 1.2fr 1fr;
    gap: clamp(2.5rem, 7vw, 7rem);
    align-items: center;
    padding-block: 3.5rem 4rem;
  }

  .eyebrow {
    color: var(--campaign-red);
  }

  .campaign-title {
    font-size: clamp(3.5rem, 6.3vw, 6rem);
    font-weight: 500;
    line-height: 1.03;
    letter-spacing: -0.065em;
  }

  .campaign-title span {
    color: var(--campaign-red);
    white-space: nowrap;
  }

  .campaign-description {
    max-width: 450px;
    margin-top: 1.6rem;
    color: var(--muted);
    font-size: var(--text-lead);
  }

  .campaign-offer > p {
    max-width: 410px;
  }

  .places {
    margin-bottom: 1.3rem;
    font-size: var(--text-small);
  }

  .places strong {
    display: block;
    margin-bottom: 0.5rem;
    color: var(--campaign-red);
    font-size: clamp(3rem, 5vw, 4.25rem);
    font-weight: 500;
    line-height: 1;
    letter-spacing: -0.07em;
  }

  .cost {
    margin-top: 1rem;
    font-size: var(--text-small);
  }

  .apply-link {
    display: inline-flex;
    align-items: center;
    justify-content: space-between;
    gap: 2.5rem;
    min-height: 50px;
    margin-top: 1.6rem;
    padding: 0.85rem 1.4rem;
    border: 1px solid var(--campaign-red);
    border-radius: 0.35rem;
    color: var(--paper);
    background: var(--campaign-red);
    font-size: var(--text-small);
    font-weight: 700;
    transition: background var(--fast);
  }

  .apply-link:hover {
    background: #81251f;
  }

  .application-note {
    margin-top: 0.7rem;
    color: var(--muted);
    font-size: 0.75rem;
  }

  .campaign-details {
    display: grid;
    grid-template-columns: 1.2fr 1fr;
    gap: clamp(2.5rem, 7vw, 7rem);
    padding-top: 2.5rem;
    border-top: 1px solid #cec7bb;
  }

  .detail-heading {
    margin-bottom: 1.5rem;
    font-size: 1.4rem;
    font-weight: 600;
    line-height: 1.3;
    letter-spacing: -0.03em;
  }

  .item-heading {
    margin: 0 0 0.5rem;
    font-size: 1rem;
    font-weight: 700;
    line-height: inherit;
    letter-spacing: inherit;
  }

  .benefits,
  .eligibility ul {
    padding: 0;
    margin: 0;
    list-style: none;
  }

  .benefits li {
    display: flex;
    gap: 1.5rem;
    padding-block: 1.5rem;
    border-bottom: 1px solid #d9d1c5;
  }

  .benefits li:first-child {
    padding-top: 0;
  }

  .benefits li:last-child {
    padding-bottom: 0;
    border-bottom: 0;
  }

  .benefit-number {
    padding-top: 0.15rem;
    color: var(--campaign-red);
    font-size: 0.8rem;
    font-weight: 700;
  }

  .campaign-details p,
  .eligibility li {
    color: var(--muted);
    font-size: var(--text-small);
  }

  .eligibility ul {
    margin-top: 1.3rem;
  }

  .eligibility li {
    display: flex;
    gap: 0.8rem;
    margin-block: 0.9rem;
    line-height: 1.7;
  }

  .eligibility li :global(svg) {
    flex-shrink: 0;
    margin-top: 0.2rem;
    color: var(--campaign-red);
  }

  .scope-note {
    margin-top: 2rem;
    padding-left: 1.2rem;
    border-left: 2px solid #b5aa99;
  }

  .campaign-terms {
    display: grid;
    grid-template-columns: 1fr 3fr;
    gap: 1rem 2rem;
    margin-top: 3rem;
    padding-top: 1.5rem;
    border-top: 1px solid #cec7bb;
    font-size: 0.75rem;
  }

  .campaign-terms ul {
    display: flex;
    flex-wrap: wrap;
    gap: 0.6rem 2rem;
    margin: 0;
    padding-left: 1rem;
    color: var(--muted);
    line-height: 1.75;
  }

  @media (max-width: 800px) {
    .campaign-title {
      font-size: clamp(2.75rem, 10vw, 3.5rem);
    }

    .campaign-intro,
    .campaign-details {
      grid-template-columns: 1fr;
      gap: 2.5rem;
    }

    .campaign-intro {
      padding-block: 2.5rem;
    }

    .campaign-offer {
      padding-left: 1.5rem;
      border-left: 2px solid var(--campaign-red);
    }

    .places strong {
      font-size: 4rem;
    }

    .campaign-terms {
      grid-template-columns: 1fr;
      gap: 0.7rem;
    }
  }
</style>
