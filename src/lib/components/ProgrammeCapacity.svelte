<script lang="ts">
  import type { ProgrammeCapacity } from '#lib/application/programme.ts';

  let {
    programme,
    unavailable = false,
    heading = 'h2'
  }: {
    programme?: ProgrammeCapacity;
    unavailable?: boolean;
    heading?: 'h2' | 'h3';
  } = $props();

  const segments = [
    { key: 'completed', label: 'Completed' },
    { key: 'accepted', label: 'Accepted and in progress' },
    { key: 'awaiting', label: 'Awaiting assessment' },
    { key: 'remaining', label: 'Places remaining' }
  ] as const;
  const availability = {
    open: 'Applications open',
    full: 'Applications closed · programme full',
    suspended: 'Applications suspended'
  };
  const format = new Intl.NumberFormat('en-TT').format;
</script>

<section class="capacity" aria-label="Programme capacity">
  <svelte:element this={heading} class="capacity-title">Programme capacity</svelte:element>
  {#if programme}
    <div class="totals">
      <p>
        <strong>{format(programme.occupied)} / {format(programme.capacity)}</strong> places occupied
      </p>
      <p class="availability" class:open={programme.open}>{availability[programme.availability]}</p>
    </div>
    <div class="bar" aria-hidden="true">
      {#each segments as { key } (key)}
        <span class={key} style:width={`${(programme[key] / programme.capacity) * 100}%`}></span>
      {/each}
    </div>
    <dl>
      {#each segments as { key, label } (key)}
        <div>
          <dt><span class={key} aria-hidden="true"></span>{label}</dt>
          <dd>{format(programme[key])}</dd>
        </div>
      {/each}
    </dl>
  {:else}
    <p role="status">
      {unavailable
        ? 'Current capacity is temporarily unavailable.'
        : 'Checking programme capacity…'}
    </p>
  {/if}
</section>

<style>
  .capacity {
    padding: clamp(1rem, 3vw, 1.45rem);
    border-radius: 0.7rem;
    border: 1px solid var(--campaign-rule, #cdc5af);
    background: var(--campaign-paper, #f7f2e7);
    color: var(--forest-deep);
  }

  .capacity .capacity-title {
    margin: 0 0 0.55rem;
    font-family: var(--campaign-display, Georgia);
    font-size: clamp(1.2rem, 2.5vw, 1.6rem);
  }

  .totals {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 0.4rem 1rem;
  }

  p {
    margin: 0;
    font-size: 0.875rem;
  }

  strong {
    font-variant-numeric: tabular-nums;
  }

  .availability {
    border-radius: 20px;
    padding: 0.15rem 0.6rem;
    background: #eee1cc;
    font-weight: 700;
  }

  .availability.open {
    background: #dce8c9;
  }

  .bar {
    display: flex;
    height: 0.85rem;
    margin: 0.9rem 0;
    overflow: hidden;
    border-radius: 8px;
    background: #e0d7c4;
  }

  .bar span {
    flex: none;
  }

  dl {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 15rem), 1fr));
    gap: 0.3rem 1.5rem;
    margin: 0;
    font-size: 0.875rem;
  }

  dl div,
  dt {
    display: flex;
    align-items: baseline;
    gap: 0.55rem;
  }

  dl div {
    justify-content: space-between;
  }

  dt span {
    width: 0.65rem;
    height: 0.65rem;
    flex: none;
    border-radius: 2px;
  }

  dd {
    margin: 0;
    font-weight: 750;
    font-variant-numeric: tabular-nums;
  }

  .completed {
    background: #214c32;
  }
  .accepted {
    background: #86a479;
  }
  .awaiting {
    background: #caa34e;
  }
  .remaining {
    background: #e0d7c4;
  }
</style>
