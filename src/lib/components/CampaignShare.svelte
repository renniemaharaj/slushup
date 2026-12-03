<script lang="ts">
  import { Link2 } from '@lucide/svelte';
  import { tick } from 'svelte';
  import { campaignPath } from '#lib/content/promotion.ts';
  import { profile } from '#lib/content/profile.ts';

  const officialUrl = new URL(campaignPath, profile.origin).href;
  let message = $state('');
  let showLink = $state(false);
  let linkField = $state<HTMLInputElement>();

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(officialUrl);
      message = 'Programme link copied.';
      showLink = false;
    } catch {
      message = 'Select and copy the official programme link.';
      showLink = true;
      await tick();
      linkField?.focus();
      linkField?.select();
    }
  }
</script>

<div class="share">
  <button type="button" class="campaign-button secondary" onclick={copyLink}>
    <Link2 class="campaign-icon" aria-hidden="true" /> Copy referral link
  </button>
  <div class="share-feedback" role="status">{message}</div>
  {#if showLink}
    <input aria-label="Official programme URL" value={officialUrl} readonly bind:this={linkField} />
  {/if}
</div>

<style>
  .share {
    position: relative;
    max-width: 100%;
  }

  .share-feedback:not(:empty) {
    max-width: 24rem;
    margin-top: 0.35rem;
    font-size: var(--campaign-meta);
  }

  input {
    width: 100%;
    margin-top: 0.35rem;
    padding: 0.45rem;
    border: var(--campaign-border);
    border-radius: var(--campaign-radius-small);
    color: var(--forest);
    background: var(--paper);
  }
</style>
