<script lang="ts">
  import BusinessLocationPicker from './BusinessLocationPicker.svelte';
  import ProgrammeCapacity from './ProgrammeCapacity.svelte';
  import {
    captureDraft,
    draftKey,
    encodeDraft,
    restoreDraft,
    type ApplicationDraft
  } from '#lib/application/draft.ts';
  import type { BusinessLocation } from '#lib/maps/location.ts';
  import {
    confirmationPath,
    receiptStorageKey,
    trackingPath,
    trackingTokenPattern
  } from '#lib/application/programme.ts';
  import { onMount, tick, type Snippet } from 'svelte';
  import { ArrowLeft, ArrowRight, CircleCheck, Clock3 } from '@lucide/svelte';
  import { campaignPath } from '#lib/content/promotion.ts';
  import { applicationEndpoint, fetchIntake, type Intake } from '#lib/application/intake.ts';
  import { normalizeReferralCode, referralDetailsMax } from '#lib/application/referrals.mjs';
  import {
    acknowledgementVersion,
    applicationAction,
    formFields,
    type ApplicationFieldKey,
    type FormErrors
  } from '#lib/application/fields.ts';

  type Turnstile = {
    render(element: HTMLElement, options: Record<string, unknown>): string;
    reset(widget: string): void;
    remove(widget: string): void;
  };

  let { disclosures }: { disclosures: Snippet } = $props();

  const sections = [
    { title: 'About you', keys: ['applicantName', 'email', 'telephone'] },
    { title: 'Your business', keys: ['businessName', 'industry', 'location', 'description'] },
    { title: 'Your online presence', keys: ['website', 'social', 'requirements'] },
    { title: 'Review and submit', keys: [] }
  ];

  const fieldHints: Record<string, string> = {
    telephone: 'Include the area code.',
    industry: 'For example, catering, retail or construction.',
    description: 'Describe what you offer and your current stage of operation.',
    website: 'Include https:// or http://.',
    requirements: 'For example, showcase products, explain your services or take enquiries.'
  };
  let intake = $state<Intake>();
  let referralSourceId = $state('');
  const showReferralDetails = $derived(
    intake?.referralSources?.some(
      ({ id, allowsDetails }) => allowsDetails && String(id) === referralSourceId
    )
  );
  let loading = $state(true);
  let availabilityError = $state('');
  let challengeError = $state('');
  let submitError = $state('');
  let errors = $state<FormErrors>({});
  const fieldErrors = $derived(Object.entries(errors));
  let location = $state<BusinessLocation | null>(null);
  let submitted = false;
  let sending = $state(false);
  let widgetElement = $state<HTMLDivElement>();
  let feedback = $state<HTMLDivElement>();
  let turnstile: Turnstile | undefined;
  let widget: string | undefined;
  let token = $state('');
  let requestId = '';
  let disposed = false;
  let formElement = $state<HTMLFormElement>();
  let draft = $state<ApplicationDraft | null>(null);
  let saveOnDevice = $state(false);
  let draftSaved = $state(false);
  let draftMessage = $state('');

  function storeDraft() {
    if (!saveOnDevice || !draft) {
      return;
    }

    try {
      localStorage.setItem(draftKey, encodeDraft(draft));
      draftSaved = true;
      draftMessage = '';
    } catch {
      draftMessage =
        'This browser could not save the draft. Keep this page open to retain your answers.';
    }
  }

  function saveForm() {
    if (formElement) {
      draft = captureDraft(new FormData(formElement), location);
    }
    storeDraft();
  }

  function toggleDraft(event: Event) {
    saveOnDevice = (event.currentTarget as HTMLInputElement).checked;
    if (saveOnDevice) {
      saveForm();
    } else {
      removeSavedDraft();
    }
  }

  function removeSavedDraft() {
    try {
      localStorage.removeItem(draftKey);
      draftSaved = false;
      saveOnDevice = false;
      draftMessage = '';
    } catch {
      draftMessage =
        'This browser could not remove the saved draft. You can clear it in browser settings.';
    }
  }

  function populateForm(current: ApplicationDraft) {
    if (!formElement) {
      return;
    }

    for (const [name, value] of Object.entries({
      ...current.fields,
      referralOther: current.referralOther
    })) {
      const field = formElement.elements.namedItem(name);
      if (field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement) {
        field.value = value;
      }
    }

    const academic = formElement.elements.namedItem('academicInterest');
    const exact = formElement.elements.namedItem('shareExact');
    if (academic instanceof HTMLInputElement && exact instanceof HTMLInputElement) {
      academic.checked = current.academicInterest;
      exact.checked = current.shareExact;
    }
  }

  onMount(() => {
    try {
      const saved = localStorage.getItem(draftKey);
      draft = restoreDraft(saved);
      draftSaved = Boolean(draft);
      saveOnDevice = draftSaved;
      if (saved && !draft) {
        localStorage.removeItem(draftKey);
      }
    } catch {
      // Draft storage is optional.
    }

    void checkIntake();

    return () => {
      disposed = true;
      if (widget !== undefined) {
        turnstile?.remove(widget);
      }
    };
  });

  async function checkIntake() {
    loading = true;
    availabilityError = '';

    try {
      const code = normalizeReferralCode(new URL(window.location.href).searchParams.get('ref'));
      intake = await fetchIntake(code);
      const savedSource = draft?.referralSourceId;
      referralSourceId = draft
        ? intake.referralSources?.some(({ id }) => String(id) === savedSource)
          ? (savedSource ?? '')
          : ''
        : intake.selectedReferralId == null
          ? ''
          : String(intake.selectedReferralId);

      if (intake.open && draft) {
        location = draft.location;
      }
      loading = false;
      if (intake.open) {
        submitError = '';
        await tick();
        if (draft) {
          populateForm(draft);
        }
        loadChallenge(intake.siteKey);
      }
    } catch {
      availabilityError = 'We could not check intake availability. Please try again.';
    } finally {
      loading = false;
    }
  }

  function loadChallenge(siteKey: string) {
    const browser = window as Window & { turnstile?: Turnstile };

    function render() {
      if (disposed || !widgetElement?.isConnected || widget !== undefined) {
        return;
      }

      turnstile = browser.turnstile;
      try {
        if (!turnstile) {
          throw new Error('Turnstile is unavailable.');
        }

        widget = turnstile.render(widgetElement, {
          sitekey: siteKey,
          action: applicationAction,
          size: widgetElement.clientWidth < 300 ? 'compact' : 'flexible',
          theme: 'light',
          'response-field': false,
          'refresh-expired': 'manual',
          'refresh-timeout': 'manual',
          callback: (value: string) => {
            challengeError = '';
            token = value;
          },
          'expired-callback': () => {
            token = '';
            challengeError = 'The security check expired. Verify again to submit.';
          },
          'timeout-callback': () => {
            token = '';
            challengeError = 'The security check timed out. Verify again to submit.';
          },
          'error-callback': () => {
            token = '';
            challengeError = 'The security check is unavailable. Try again or reload the page.';
          }
        });
      } catch {
        challengeError = 'The security check could not load. Try the security check again.';
      }
    }

    if (browser.turnstile) {
      render();
      return;
    }

    let script = document.querySelector<HTMLScriptElement>('script[data-campaign-turnstile]');
    if (!script) {
      script = document.createElement('script');
      script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      script.async = true;
      script.dataset.campaignTurnstile = '';
      document.head.append(script);
    }

    script.addEventListener('load', render, { once: true });
    script.addEventListener(
      'error',
      () => {
        script.remove();
        challengeError = 'The security check could not load. Try again or reload the page.';
      },
      { once: true }
    );
  }

  function fieldError(control: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement) {
    if (control.name === 'acknowledgement') {
      return control.validity.valueMissing
        ? 'Confirm that you have read the programme terms and privacy notice.'
        : '';
    }

    if (control.required && !control.value.trim()) {
      return 'Complete this field.';
    }

    if (control.type === 'email' && control.validity.typeMismatch) {
      return 'Enter a valid email address.';
    }

    if (control.type === 'url' && control.value.trim()) {
      const address = URL.canParse(control.value) ? new URL(control.value) : undefined;
      if (
        !address ||
        !['https:', 'http:'].includes(address.protocol) ||
        address.username ||
        address.password
      ) {
        return 'Enter a full website address beginning with https:// or http://.';
      }
    }

    if (!(control instanceof HTMLSelectElement) && control.validity.tooLong) {
      return `Use at most ${control.maxLength} characters.`;
    }

    return '';
  }

  function updateFieldError(event: Event) {
    if (saveOnDevice) {
      saveForm();
    }

    const control = event.target;
    if (!(
      control instanceof HTMLInputElement ||
      control instanceof HTMLTextAreaElement ||
      control instanceof HTMLSelectElement
    )) {
      return;
    }

    const key = control.name as keyof FormErrors;
    if (!errors[key]) {
      return;
    }

    const message = fieldError(control);
    if (message) {
      errors[key] = message;
      return;
    }

    delete errors[key];
    if (!Object.keys(errors).length) {
      submitError = '';
    }
  }

  async function submit(event: SubmitEvent) {
    event.preventDefault();
    if (sending) {
      return;
    }

    const form = event.currentTarget as HTMLFormElement;
    const invalid: FormErrors = {};
    const controls = form.querySelectorAll<
      HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
    >('input[id][name], textarea[id][name], select[id][name]');

    for (const control of controls) {
      const message = fieldError(control);
      if (message) {
        invalid[control.name as keyof FormErrors] = message;
      }
    }

    if (!location) {
      invalid.coordinates = 'Select your business location before submitting.';
    }

    errors = invalid;
    submitError = '';

    const firstInvalid = Array.from(controls).find(
      (control) => invalid[control.name as keyof FormErrors]
    );
    if (firstInvalid) {
      await tick();
      firstInvalid.focus();
      return;
    }

    if (!location) {
      await tick();
      document.getElementById('coordinates')?.focus();
      return;
    }

    if (!token) {
      submitError = 'Complete the security check before submitting.';
      await tick();
      feedback?.focus();
      return;
    }

    const data = new FormData(form);
    draft = captureDraft(data, location);
    storeDraft();
    requestId ||= crypto.randomUUID();
    sending = true;

    try {
      const response = await fetch(`${applicationEndpoint}/applications`, {
        method: 'POST',
        credentials: 'omit',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(15000),
        body: JSON.stringify({
          ...Object.fromEntries(formFields.map(({ key }) => [key, data.get(key)])),
          referralSourceId: data.get('referralSourceId'),
          referralOther: data.get('referralOther') ?? undefined,
          acknowledgement: data.has('acknowledgement'),
          acknowledgementVersion,
          academicInterest: data.has('academicInterest'),
          ...location,
          shareExact: data.has('shareExact'),
          requestId,
          token
        })
      });
      const result = await response.json();
      if (response.ok && typeof result.reference === 'string' && result.reference) {
        let trackingToken = '';
        if (typeof result.trackingUrl === 'string' && URL.canParse(result.trackingUrl)) {
          const link = new URL(result.trackingUrl);
          if (link.pathname === trackingPath && trackingTokenPattern.test(link.hash.slice(1))) {
            trackingToken = link.hash;
          }
        }

        try {
          sessionStorage.setItem(receiptStorageKey, result.reference);
        } catch {
          // The tracking link still works with browser storage disabled.
        }
        if (draftSaved) {
          removeSavedDraft();
        }
        submitted = true;
        window.location.assign(confirmationPath + trackingToken);
      } else {
        submitError =
          result.message ?? 'Your application could not be submitted. Please try again.';
        errors = result.errors ?? {};

        if (result.closed && intake) {
          intake = { ...intake, open: false, programme: result.programme };
        }
      }
    } catch {
      submitError = 'We could not confirm receipt. Please try again from this page.';
    } finally {
      sending = false;
      token = '';
      if (widget !== undefined) {
        if (submitted || !intake?.open) {
          turnstile?.remove(widget);
          widget = undefined;
        } else {
          turnstile?.reset(widget);
        }
      }
    }

    await tick();
    feedback?.focus();
  }

  function retryChallenge() {
    challengeError = '';
    if (widget !== undefined) {
      turnstile?.reset(widget);
    } else if (intake) {
      loadChallenge(intake.siteKey);
    }
  }
</script>

<section id="application" aria-label="Application form">
  <div class="availability scripting-disabled">
    <p>Enable JavaScript to check intake availability and complete the security check.</p>
    <a href={campaignPath} class="campaign-link">Back to the programme</a>
  </div>

  {#if intake && !loading}
    <ProgrammeCapacity programme={intake.programme} unavailable={!intake.programme} />
  {/if}
  <p class="tracking-link">
    Already applied? <a class="campaign-link" href={trackingPath}>Recover your tracking link</a>
  </p>

  {#if !loading && (draft || intake?.open)}
    <div class="draft-options">
      <label class="choice">
        <input type="checkbox" checked={saveOnDevice} onchange={toggleDraft} disabled={sending} />
        <span>Save draft on this device</span>
      </label>
      <p class="hint">
        Use this on a device you trust. This browser can restore your answers and business pin for
        30 days after the last save.
      </p>
      {#if draftSaved}
        <p class="hint">Your draft is saved on this device.</p>
        <button type="button" class="campaign-link" onclick={removeSavedDraft} disabled={sending}
          >Remove saved draft</button
        >
      {/if}
      {#if draftMessage}<p class="hint" role="status">{draftMessage}</p>{/if}
    </div>
  {/if}

  {#if loading}
    <p class="pending" role="status">Checking intake availability…</p>
  {:else if availabilityError}
    <div class="availability unavailable" role="status">
      <h2>Intake status unavailable</h2>
      <p>{availabilityError}</p>
      <button type="button" class="campaign-button secondary" onclick={checkIntake}
        >Check again</button
      >
    </div>
  {:else if intake?.open}
    <div class="intake-status" role="status">
      <p>
        <CircleCheck class="campaign-icon" aria-hidden="true" />
        <strong>Applications are open.</strong>
      </p>
      {#if intake.announcement}<p>{intake.announcement}</p>{/if}
    </div>

    <div class="form-intro">
      <h2>Application details</h2>
      <p>Fields are required unless marked optional.</p>
    </div>

    {#if submitError || fieldErrors.length}
      <div
        class="feedback"
        role={submitError ? 'alert' : undefined}
        tabindex="-1"
        bind:this={feedback}
      >
        <h3>
          {fieldErrors.length ? 'Check the highlighted fields' : 'Submission needs attention'}
        </h3>
        {#if submitError}<p>{submitError}</p>{/if}
        {#if fieldErrors.length}
          <ul>
            {#each fieldErrors as [key, error] (key)}
              {@const label =
                formFields.find((field) => field.key === key)?.label ??
                (key === 'coordinates' ? 'Business location pin' : 'Review and submit')}
              <li>
                <a
                  href={`#${key}`}
                  class="campaign-link"
                  onclick={(event) => {
                    const control = document.getElementById(key);
                    if (control) {
                      event.preventDefault();
                      control.focus();
                    }
                  }}>{label}</a
                >
                <span>{error}</span>
              </li>
            {/each}
          </ul>
        {/if}
      </div>
    {/if}

    <form
      method="post"
      bind:this={formElement}
      onsubmit={submit}
      oninput={updateFieldError}
      novalidate
    >
      {#each sections as section, index (section.title)}
        <fieldset disabled={sending}>
          <legend><span aria-hidden="true">0{index + 1}</span> {section.title}</legend>
          <div class="fields">
            {#each formFields.filter( (field) => section.keys.includes(field.key) ) as field (field.key)}
              {@const error = errors[field.key as ApplicationFieldKey]}
              {@const hint = fieldHints[field.key]}
              {@const describedBy =
                [hint && `${field.key}-hint`, error && `${field.key}-error`]
                  .filter(Boolean)
                  .join(' ') || undefined}
              <div class:wide={field.multiline || field.key === 'location'}>
                <label for={field.key}>
                  {field.label}
                  {#if field.optional}<span class="optional">(optional)</span>{/if}
                </label>
                {#if field.multiline}
                  <textarea
                    id={field.key}
                    name={field.key}
                    maxlength={field.max}
                    required={!field.optional}
                    rows="4"
                    aria-invalid={error ? 'true' : undefined}
                    aria-describedby={describedBy}></textarea>
                {:else}
                  <input
                    id={field.key}
                    name={field.key}
                    type={field.type ?? 'text'}
                    autocomplete={field.autocomplete}
                    maxlength={field.max}
                    required={!field.optional}
                    aria-invalid={error ? 'true' : undefined}
                    aria-describedby={describedBy}
                  />
                {/if}
                <div class="field-notes">
                  {#if hint}<p class="hint" id={`${field.key}-hint`}>{hint}</p>{/if}
                  {#if error}<p id={`${field.key}-error`} class="error">{error}</p>{/if}
                </div>
              </div>
              {#if field.key === 'location'}
                <div class="wide">
                  <BusinessLocationPicker
                    bind:location
                    error={errors.coordinates}
                    onChange={() => {
                      if (location) {
                        delete errors.coordinates;
                      }
                      if (saveOnDevice) {
                        saveForm();
                      }
                    }}
                  />
                  <label class="choice">
                    <input type="checkbox" name="shareExact" />
                    <span
                      >Allow the programme to show this exact pin after my site is deployed and
                      approved for publication.</span
                    >
                  </label>
                  <p class="hint">
                    By default, your pin stays private and only your general community can be shown.
                  </p>
                </div>
              {/if}
            {/each}
            {#if index === 3}
              <div class="wide">
                <label for="referralSourceId">
                  How did you hear about this initiative? <span class="optional">(optional)</span>
                </label>
                <select
                  id="referralSourceId"
                  name="referralSourceId"
                  bind:value={referralSourceId}
                  aria-invalid={errors.referralSourceId ? 'true' : undefined}
                  aria-describedby={errors.referralSourceId ? 'referral-source-error' : undefined}
                >
                  <option value="">Select a source</option>
                  {#each intake.referralSources ?? [] as source (source.id)}
                    <option value={String(source.id)}>{source.name}</option>
                  {/each}
                </select>
                {#if errors.referralSourceId}
                  <p class="error" id="referral-source-error">{errors.referralSourceId}</p>
                {/if}
              </div>
              {#if showReferralDetails}
                <div class="wide">
                  <label for="referralOther">
                    Specify the source <span class="optional">(optional)</span>
                  </label>
                  <input
                    id="referralOther"
                    name="referralOther"
                    type="text"
                    maxlength={referralDetailsMax}
                    aria-invalid={errors.referralOther ? 'true' : undefined}
                    aria-describedby={errors.referralOther ? 'referral-other-error' : undefined}
                  />
                  {#if errors.referralOther}
                    <p class="error" id="referral-other-error">{errors.referralOther}</p>
                  {/if}
                </div>
              {/if}
            {/if}
          </div>
          {#if index === 3}
            <label class="choice">
              <input type="checkbox" name="academicInterest" />
              <span
                >You may contact me about the separate academic initiative <span class="optional"
                  >(optional)</span
                >.</span
              >
            </label>
            <p class="notice">
              Submitting an application does not guarantee acceptance or constitute a development
              agreement.
            </p>
            {@render disclosures()}
            <label class="choice">
              <input
                id="acknowledgement"
                type="checkbox"
                name="acknowledgement"
                required
                aria-invalid={errors.acknowledgement ? 'true' : undefined}
                aria-describedby={errors.acknowledgement ? 'acknowledgement-error' : undefined}
              />
              <span>I have read the programme terms and the application privacy notice.</span>
            </label>
            {#if errors.acknowledgement}
              <p id="acknowledgement-error" class="error">{errors.acknowledgement}</p>
            {/if}
          {/if}
        </fieldset>
      {/each}
      <div class="verification">
        <div class="challenge" bind:this={widgetElement}></div>
        <p class="error challenge-error" role="status">{challengeError}</p>
        {#if challengeError}
          <button class="campaign-button secondary" type="button" onclick={retryChallenge}
            >Retry security check</button
          >
        {/if}
      </div>
      <button class="campaign-button submit" type="submit" disabled={sending}>
        {sending ? 'Submitting…' : 'Submit application'}
        {#if !sending}<ArrowRight class="campaign-icon" aria-hidden="true" />{/if}
      </button>
      <span class="sr-only" role="status">{sending ? 'Submitting your application.' : ''}</span>
    </form>
  {:else if intake}
    <div class="availability unavailable" role="status" tabindex="-1" bind:this={feedback}>
      <h2>
        <Clock3 class="campaign-icon feature" aria-hidden="true" />
        {intake.programme?.availability === 'full'
          ? 'Programme currently full'
          : 'Intake temporarily closed'}
      </h2>
      <p>{submitError || 'Please check back and try again when applications reopen.'}</p>
      {#if intake.announcement}<p>{intake.announcement}</p>{/if}
      {#if draft && !draftSaved}
        <p>
          Save your draft on this device to return later, or leave this page open to keep your
          answers.
        </p>
      {/if}
      <button type="button" class="campaign-button secondary" onclick={checkIntake}
        >Check availability</button
      >
      <a href={campaignPath} class="campaign-button secondary">
        <ArrowLeft class="campaign-icon" aria-hidden="true" /> Back to the programme
      </a>
    </div>
  {/if}
  {#if !intake?.open}
    {@render disclosures()}
  {/if}
</section>

<style>
  .draft-options {
    margin-block: 0.8rem;
    padding: 0.6rem 0.9rem;
    border: var(--campaign-border);
    border-radius: var(--campaign-radius);
  }

  .draft-options .choice {
    margin-block: 0;
  }

  .tracking-link {
    margin: 0.7rem 0 1.35rem;
    font-size: var(--campaign-small);
  }

  .availability {
    padding: var(--campaign-space-3);
    border-radius: var(--campaign-radius);
    background: var(--campaign-notice);
  }

  .availability h2 {
    display: flex;
    align-items: center;
    gap: var(--campaign-space-2);
    font-size: var(--campaign-heading-column);
  }

  .availability h2 :global(svg) {
    color: var(--campaign-red);
  }

  .availability p {
    margin-top: var(--campaign-space-2);
  }

  .availability .campaign-button {
    margin-top: var(--campaign-space-3);
  }

  .intake-status {
    background: var(--campaign-positive);
  }

  .intake-status :global(svg) {
    color: var(--campaign-olive);
  }

  .intake-status {
    padding: var(--campaign-space-2) var(--campaign-space-3);
    border-radius: var(--campaign-radius-small);
    font-size: var(--campaign-small);
    overflow-wrap: anywhere;
  }

  .intake-status p:first-child {
    display: flex;
    align-items: center;
    gap: var(--campaign-space-1);
  }

  .intake-status p + p {
    margin-top: var(--campaign-space-1);
  }

  .pending {
    padding-block: var(--campaign-space-2);
    color: var(--campaign-ink-muted);
    font-size: var(--campaign-small);
  }

  .form-intro {
    margin-block: var(--campaign-space-4);
  }

  .form-intro h2 {
    font-size: var(--campaign-heading-column);
  }

  .form-intro p {
    margin-top: var(--campaign-space-1);
    color: var(--campaign-ink-muted);
    font-size: var(--campaign-small);
  }

  fieldset {
    min-width: 0;
    padding: 0;
    margin: 0 0 var(--portal-section-space);
    border: 0;
  }

  legend {
    display: flex;
    width: 100%;
    align-items: center;
    gap: var(--campaign-space-2);
    padding: 0 0 var(--campaign-space-2);
    border-bottom: var(--campaign-border);
    font-size: var(--campaign-subheading);
    font-weight: var(--campaign-label-weight);
    line-height: 1.35;
  }

  legend span {
    display: inline-grid;
    width: 1.65rem;
    height: 1.65rem;
    flex: none;
    place-items: center;
    border-radius: 50%;
    color: var(--campaign-red);
    background: var(--campaign-notice);
    font-size: var(--campaign-meta);
    font-variant-numeric: tabular-nums;
  }

  .fields {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--campaign-space-2) var(--campaign-space-3);
    margin-top: var(--campaign-space-3);
  }

  .fields > div {
    display: grid;
    grid-row: span 3;
    grid-template-rows: subgrid;
    row-gap: var(--campaign-space-1);
    min-width: 0;
  }

  .wide {
    grid-column: 1 / -1;
  }

  label {
    align-self: end;
    font-size: var(--campaign-small);
    font-weight: var(--campaign-label-weight);
    line-height: var(--campaign-small-leading);
  }

  .optional,
  .hint,
  .notice,
  .error {
    font-size: var(--campaign-meta);
    font-weight: 500;
    line-height: var(--campaign-small-leading);
  }

  .optional,
  .hint,
  .notice {
    color: var(--campaign-ink-muted);
  }

  .error {
    color: var(--campaign-red);
    font-weight: 650;
  }

  :is(input:not([type='checkbox']), textarea, select) {
    width: 100%;
    min-height: 44px;
    padding: var(--campaign-space-1) var(--campaign-space-2);
    border: 1px solid var(--campaign-input-border);
    border-radius: var(--campaign-radius-small);
    background: var(--paper);
    color: var(--forest-deep);
  }

  :is(input, textarea, select)[aria-invalid='true'] {
    border-color: var(--campaign-red);
  }

  textarea {
    resize: vertical;
  }

  .choice {
    display: flex;
    min-height: 44px;
    align-items: start;
    gap: var(--campaign-space-2);
    padding-block: var(--campaign-space-2);
    font-weight: 650;
  }

  .choice input {
    width: 1.2rem;
    height: 1.2rem;
    flex: none;
    margin: 0.05rem 0 0;
    accent-color: var(--campaign-olive);
  }

  .notice {
    margin-top: var(--campaign-space-2);
  }

  .challenge {
    min-height: 68px;
  }

  .challenge-error:not(:empty) {
    margin-block: var(--campaign-space-2);
  }

  .submit {
    min-width: min(100%, 14rem);
    margin-top: var(--campaign-space-3);
    border-color: var(--campaign-red);
    border-radius: var(--campaign-radius);
    background: var(--campaign-red);
  }

  .submit:hover:not(:disabled) {
    background: #72241b;
  }

  .submit:disabled {
    background: #72241b;
    cursor: wait;
  }

  .feedback {
    margin-bottom: var(--campaign-space-4);
    padding: var(--campaign-space-3);
    border-left: 3px solid var(--campaign-red);
    border-radius: 0 var(--campaign-radius-small) var(--campaign-radius-small) 0;
    color: var(--campaign-red);
    background: var(--campaign-error);
    font-size: var(--campaign-small);
    overflow-wrap: anywhere;
  }

  .feedback ul {
    display: grid;
    gap: var(--campaign-space-1);
    margin-block: var(--campaign-space-2) 0;
    padding-left: 1.2rem;
  }

  .feedback li span {
    display: block;
  }

  .scripting-disabled {
    display: none;
  }

  @media (max-width: 550px) {
    .fields {
      grid-template-columns: minmax(0, 1fr);
    }

    .submit {
      width: 100%;
    }
  }

  @media (scripting: none) {
    .scripting-disabled {
      display: block;
    }

    .pending {
      display: none;
    }
  }
</style>
