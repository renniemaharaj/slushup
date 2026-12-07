<script lang="ts">
  import '#lib/styles/campaign.css';
  import { onMount } from 'svelte';
  import { ArrowLeft, ArrowRight, Check, Copy } from '@lucide/svelte';
  import { campaignPath } from '#lib/content/promotion.ts';
  import { applicationEndpoint, fetchApplicationProgress } from '#lib/application/intake.ts';
  import {
    applicationReferencePattern,
    receiptStorageKey,
    trackingPath,
    trackingTokenPattern,
    type ApplicationProgress
  } from '#lib/application/programme.ts';
  import ProgrammeCapacity from './ProgrammeCapacity.svelte';

  let { confirmation = false }: { confirmation?: boolean } = $props();

  const milestones = [
    { title: 'Submitted', statuses: ['Submitted', 'Awaiting assessment', 'Waitlisted'] },
    { title: 'Assessment', statuses: ['Under review'] },
    { title: 'Accepted', statuses: ['Approved', 'Accepted'] },
    { title: 'Consultation', statuses: ['In consultation'] },
    { title: 'Development', statuses: ['In development', 'Awaiting acceptance'] },
    { title: 'Deployment', statuses: ['Completed'] }
  ];

  const nextSteps: Record<string, string> = {
    'Awaiting assessment':
      'We’ll review your application and contact you by email about the outcome. You can return here to check your queue position.',
    'Under review':
      'We’re assessing your application. We’ll email you if we need more information or have an outcome to share.',
    Accepted:
      'Your business is in the development queue. We’ll contact you to arrange a consultation.',
    'In consultation':
      'We’ll work with you to agree the scope and gather the details needed for your website.',
    'In development':
      'We’re working on your website. We’ll contact you when it’s ready for review.',
    'Awaiting acceptance':
      'Review the website with the programme team so we can confirm deployment and handover.',
    Completed: 'Your website has been deployed. Keep this link for your records.',
    Rejected:
      'Your application is closed. Refer to any correspondence from the programme team for details.',
    Withdrawn: 'Your application has been withdrawn. You can keep this link for your records.'
  };

  let token = $state('');
  let trackingLink = $state('');
  let reference = $state('');
  let progress = $state<ApplicationProgress | null>(null);
  let loading = $state(true);
  let unavailable = $state(false);
  let loadError = $state(false);
  let copyMessage = $state('');
  let recovering = $state(false);
  let recoveryMessage = $state('');
  let recoveryError = $state(false);
  let refreshId = 0;
  const terminal = $derived(
    ['Completed', 'Rejected', 'Withdrawn'].includes(progress?.status ?? '')
  );
  const currentStep = $derived.by(() => {
    if (terminal) {
      return -1;
    }
    if (progress?.status === 'Awaiting assessment') {
      return 1;
    }

    return milestones.findIndex(({ statuses }) => statuses.includes(progress?.status ?? ''));
  });
  const lastStep = $derived(
    progress?.history.reduce((furthest, { status }) => {
      const index = milestones.findIndex(({ statuses }) => statuses.includes(status));
      return Math.max(furthest, index);
    }, 0) ?? 0
  );
  const title = $derived(confirmation && reference ? 'Application received' : 'Your application');

  onMount(() => {
    function readLink() {
      const fragment = window.location.hash.slice(1);
      token = trackingTokenPattern.test(fragment) ? fragment : '';
      trackingLink = token ? new URL(trackingPath + '#' + token, window.location.origin).href : '';
      progress = null;
      reference = '';
      if (confirmation) {
        try {
          const saved = sessionStorage.getItem(receiptStorageKey);
          if (saved && applicationReferencePattern.test(saved)) {
            reference = saved;
          }
        } catch {
          // Browser storage is optional.
        }
      }
      void refresh();
      if (fragment && !token) {
        unavailable = true;
      }
    }

    readLink();
    window.addEventListener('hashchange', readLink);
    const timer = window.setInterval(() => {
      if (!confirmation && token && !document.hidden && progress) {
        void refresh(false);
      }
    }, 45000);

    return () => {
      refreshId++;
      window.clearInterval(timer);
      window.removeEventListener('hashchange', readLink);
    };
  });

  async function refresh(showLoading = true) {
    const id = ++refreshId;
    unavailable = false;
    loadError = false;
    if (!token) {
      loading = false;
      return;
    }
    if (showLoading) {
      loading = true;
    }

    try {
      const result = await fetchApplicationProgress(token);
      if (id === refreshId) {
        progress = result;
        unavailable = !result;
        if (result) {
          reference = result.reference;
        }
      }
    } catch {
      if (id === refreshId) {
        loadError = true;
      }
    } finally {
      if (id === refreshId) {
        loading = false;
      }
    }
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(trackingLink);
      copyMessage = 'Tracking link copied.';
    } catch {
      copyMessage = 'Select the tracking link to copy it manually.';
    }
  }

  async function recover(event: SubmitEvent) {
    event.preventDefault();
    if (recovering) {
      return;
    }

    const data = new FormData(event.currentTarget as HTMLFormElement);
    recovering = true;
    recoveryError = false;
    recoveryMessage = '';

    try {
      const response = await fetch(`${applicationEndpoint}/recover`, {
        method: 'POST',
        credentials: 'omit',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(8000),
        body: JSON.stringify({ reference: data.get('reference'), email: data.get('email') })
      });
      const result = await response.json();
      recoveryError = !response.ok;
      recoveryMessage = result.message;
    } catch {
      recoveryError = true;
      recoveryMessage = 'We could not request a tracking email. Please try again.';
    } finally {
      recovering = false;
    }
  }
</script>

<svelte:head>
  <title
    >{confirmation ? 'Application confirmation' : 'Track your application'} | Light Up Trinidad 2028</title
  >
  <meta name="robots" content="noindex, nofollow" />
  <meta name="referrer" content="no-referrer" />
</svelte:head>

<main id="main" class="campaign portal" tabindex="-1">
  <div class="container tracking">
    <a href={campaignPath} class="campaign-link back">
      <ArrowLeft size={16} aria-hidden="true" /> Back to the programme
    </a>

    <header>
      <div>
        <p class="eyebrow">Light Up Trinidad 2028</p>
        <h1>{title}</h1>
        {#if confirmation && reference}
          <p>We’ve received your application. Keep your reference and private tracking link.</p>
        {/if}
      </div>
      {#if reference}
        <div class="reference">
          <p>Application reference</p>
          <strong>{reference}</strong>
        </div>
      {/if}
    </header>

    <noscript
      ><p>Enable JavaScript to check your application or request a tracking email.</p></noscript
    >

    {#if loading}
      <p class="requires-script" role="status">Checking your application status…</p>
    {:else if unavailable}
      <p role="status">
        This tracking link is unavailable. You can request your active link below.
      </p>
    {:else if loadError}
      <div class="notice" role="status">
        <p>
          Application status is temporarily unavailable.{progress
            ? ' Showing the last update.'
            : ''}
        </p>
        <button type="button" class="campaign-link" onclick={() => refresh()}>Check again</button>
      </div>
    {/if}

    {#if progress}
      {#if !confirmation}
        <section class="timeline" aria-labelledby="progress-heading">
          <h2 id="progress-heading">Application progress</h2>
          <ol>
            {#each milestones as { title: label, statuses }, index (label)}
              {@const entry = progress.history.findLast(({ status }) => statuses.includes(status))}
              {@const done = index <= Math.max(lastStep, currentStep - 1) && index !== currentStep}
              <li
                class:done
                class:active={index === currentStep}
                aria-current={index === currentStep ? 'step' : undefined}
              >
                <span class="dot" aria-hidden="true"
                  >{#if done}<Check size={15} />{/if}</span
                >
                <strong>{label}</strong>
                <span class="step-state">
                  {#if index === currentStep}
                    {progress.status === 'Awaiting assessment' ? 'Awaiting review' : 'Current step'}
                  {:else if done}
                    Complete
                  {:else}
                    {terminal ? 'Skipped' : 'Upcoming'}
                  {/if}
                </span>
                {#if entry}
                  <time datetime={entry.at}
                    >{new Date(entry.at).toLocaleDateString('en-TT', {
                      dateStyle: 'medium',
                      timeZone: 'America/Port_of_Spain'
                    })}</time
                  >
                {/if}
              </li>
            {/each}
          </ol>
        </section>
      {/if}

      <div class="status-layout" class:confirmation>
        <section class="status-card" aria-labelledby="status-title">
          <h2 id="status-title">Application status</h2>
          <p class="status-label" class:assessment={progress.queue === 'assessment'}>
            {progress.status}
          </p>
          {#if progress.queue && progress.position !== null}
            <p>
              {progress.queue === 'assessment'
                ? 'Assessment queue position'
                : 'Development queue position'}
            </p>
            <strong class="position">#{progress.position}</strong>
            <p>
              {progress.position - 1}
              {progress.queue === 'assessment'
                ? progress.position === 2
                  ? 'application'
                  : 'applications'
                : progress.position === 2
                  ? 'business'
                  : 'businesses'} ahead of yours.
            </p>
          {/if}
        </section>
        {#if !confirmation}<ProgrammeCapacity programme={progress.programme} />{/if}
      </div>

      <section class="notice" aria-labelledby="next-heading">
        <h2 id="next-heading">What happens next?</h2>
        <p>{nextSteps[progress.status]}</p>
      </section>
    {:else if confirmation && reference}
      <section class="notice" aria-labelledby="next-heading">
        <h2 id="next-heading">What happens next?</h2>
        <p>
          We’ll email your confirmation and assess the application. You can use your tracking link
          to check for updates.
        </p>
      </section>
    {/if}

    {#if confirmation && trackingLink && !unavailable}
      <section class="link-area" aria-label="Private tracking link">
        <label for="tracking-url">Your private tracking link</label>
        <input id="tracking-url" type="url" readonly value={trackingLink} />
        <div class="actions">
          <button type="button" class="campaign-button secondary" onclick={copyLink}>
            <Copy size={16} aria-hidden="true" /> Copy link
          </button>
          <a class="campaign-button" href={trackingPath + '#' + token}>
            Track application <ArrowRight size={16} aria-hidden="true" />
          </a>
          <span role="status">{copyMessage}</span>
        </div>
      </section>
    {/if}

    {#if !confirmation || !trackingLink || unavailable}
      <section class="recovery requires-script" aria-labelledby="recovery-heading">
        <h2 id="recovery-heading">Recover your tracking link</h2>
        <p>
          Enter the reference and email address from your original application. We’ll send the link
          to that address.
        </p>
        <form method="post" onsubmit={recover}>
          <label
            >Application reference <input
              name="reference"
              autocapitalize="characters"
              spellcheck="false"
              required
              maxlength="38"
              value={reference}
            /></label
          >
          <label
            >Email address <input
              type="email"
              name="email"
              autocomplete="email"
              required
              maxlength="254"
            /></label
          >
          <button type="submit" class="campaign-button secondary" disabled={recovering}>
            {recovering ? 'Requesting link…' : 'Email my tracking link'}
          </button>
        </form>
        {#if recoveryMessage}<p role={recoveryError ? 'alert' : 'status'}>{recoveryMessage}</p>{/if}
      </section>
    {/if}
  </div>
</main>

<style>
  .tracking {
    max-width: 66rem;
    padding-block: clamp(2rem, 6vw, 4.5rem);
    display: grid;
    gap: 1.4rem;
  }

  .back {
    display: inline-flex;
    gap: 0.5rem;
    align-items: center;
    width: fit-content;
  }

  header {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: start;
    gap: 1rem 1.5rem;
  }

  h1 {
    margin: 0.3rem 0;
    font-size: clamp(2rem, 5vw, 3.5rem);
  }

  p {
    margin: 0;
  }

  h2 {
    margin: 0 0 0.45rem;
    font-size: clamp(1.2rem, 3vw, 1.55rem);
  }

  .reference {
    max-width: 100%;
    padding: 0.5rem 0.75rem;
    border-radius: var(--campaign-radius);
    background: var(--campaign-panel);
    font-size: var(--campaign-meta);
    overflow-wrap: anywhere;
  }

  .reference strong {
    font-family: ui-monospace, monospace;
    user-select: all;
  }

  .timeline {
    padding: 1rem 0;
    border-block: var(--campaign-border);
  }

  .timeline ol {
    display: grid;
    grid-template-columns: repeat(6, minmax(0, 1fr));
    gap: 0.5rem;
    padding: 0;
    margin: 1rem 0 0;
    list-style: none;
    text-align: center;
  }

  .timeline li {
    position: relative;
    display: grid;
    align-content: start;
    justify-items: center;
    gap: 0.2rem;
    font-size: var(--campaign-small);
  }

  .timeline li + li::before {
    position: absolute;
    top: 0.8rem;
    right: 50%;
    width: calc(100% + 0.5rem);
    border-top: 2px solid var(--campaign-rule);
    content: '';
  }

  .timeline li:is(.done, .active)::before {
    border-color: #608253;
  }

  .dot {
    z-index: 1;
    display: grid;
    place-items: center;
    width: 1.7rem;
    height: 1.7rem;
    border: 2px solid #9b9b82;
    border-radius: 50%;
    background: var(--campaign-paper);
  }

  .done .dot {
    border-color: var(--forest);
    background: var(--forest);
    color: white;
  }

  .active .dot {
    border-color: var(--forest);
    background: #dce8c9;
  }

  .step-state,
  time {
    color: var(--campaign-ink-muted);
    font-size: var(--campaign-meta);
  }

  .status-layout {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1.8fr);
    gap: 1rem;
  }

  .status-layout.confirmation {
    grid-template-columns: minmax(0, 1fr);
    max-width: 28rem;
  }

  .status-card {
    padding: clamp(1rem, 3vw, 1.45rem);
    border: var(--campaign-border);
    border-radius: 0.7rem;
  }

  .status-label {
    display: inline-block;
    padding: 0.15rem 0.65rem;
    margin-bottom: 0.6rem;
    border-radius: 20px;
    background: var(--campaign-panel);
    font-weight: 750;
  }

  .status-label.assessment {
    background: #eed9a7;
  }

  .position {
    display: block;
    font-size: clamp(2rem, 6vw, 3.15rem);
    line-height: 1.15;
    font-variant-numeric: tabular-nums;
  }

  .notice {
    padding: 1rem;
    border-radius: var(--campaign-radius);
    background: var(--campaign-positive);
  }

  .actions,
  form {
    display: flex;
    flex-wrap: wrap;
    align-items: end;
    gap: 0.65rem;
  }

  .link-area {
    display: grid;
    gap: 0.4rem;
  }

  label {
    display: grid;
    font-size: var(--campaign-small);
    font-weight: 700;
  }

  input {
    min-width: 0;
    max-width: 100%;
    min-height: 44px;
    border: 1px solid var(--campaign-input-border);
    border-radius: var(--campaign-radius-small);
    padding: 0.45rem 0.6rem;
    background: var(--paper);
    color: var(--forest-deep);
    font: inherit;
  }

  .recovery {
    border-top: var(--campaign-border);
    padding-top: 1rem;
  }

  form {
    margin: 0.75rem 0;
  }

  form label {
    flex: 1 1 12rem;
  }

  @media (scripting: none) {
    .requires-script {
      display: none;
    }
  }

  @media (max-width: 700px) {
    .status-layout {
      grid-template-columns: minmax(0, 1fr);
    }

    .timeline ol {
      grid-template-columns: 1fr;
      gap: 0.65rem;
      text-align: left;
    }

    .timeline li {
      grid-template-columns: 1.7rem 1fr;
      justify-items: start;
      column-gap: 0.65rem;
    }

    .timeline li + li::before {
      display: none;
    }

    .dot {
      grid-row: 1 / span 3;
    }

    .step-state,
    time {
      grid-column: 2;
    }
  }
</style>
