<script lang="ts">
  import { ArrowDown, ArrowUpRight, Network, Layers3, Route } from '@lucide/svelte';
  import type { Project } from '#lib/content/projects.ts';
  import AxiomPreview from './AxiomPreview.svelte';

  let { project, linked = true }: { project: Project; linked?: boolean } = $props();
  const media = $derived(project.media.find((image) => image.cover) ?? project.media[0]);
  const previews = $derived(project.media.filter((image) => image.featured));
  const framed = $derived(linked && Boolean(media) && project.slug !== 'aircon');
  const icon = $derived(project.slug === 'frappe-docker' ? Layers3 : Route);
</script>

{#snippet screenTop()}
  <div class="screen-top" aria-hidden="true">
    <span></span><span></span><span></span>
    <p>{project.name}</p>
  </div>
{/snippet}

{#snippet visual()}
  <div
    class={`project-visual ${project.accent}`}
    class:phone={project.slug === 'aircon'}
    class:framed
  >
    {#if media}
      {#if project.slug === 'aircon'}
        <div class="phone-pair">
          {#each project.media.slice(0, 2) as image (image.src)}
            <img
              src={image.src}
              srcset={`${image.thumbnail} 270w, ${image.src} ${image.width}w`}
              sizes="(max-width: 700px) 115px, 170px"
              width={image.width}
              height={image.height}
              alt={image.alt}
              loading="lazy"
              decoding="async"
            />
          {/each}
        </div>
        <span class="visual-label"
          ><Network size={15} aria-hidden="true" /> Local connections. Shared Go engine.</span
        >
      {:else}
        <div class="screen-stack">
          <div class="screen-frame" class:with-previews={previews.length > 0}>
            {@render screenTop()}
            <img
              src={media.src}
              srcset={`${media.thumbnail} ${media.width / 2}w, ${media.src} ${media.width}w`}
              sizes={linked ? '(max-width: 800px) 90vw, 600px' : '(max-width: 700px) 75vw, 1000px'}
              alt={media.alt}
              loading={linked ? 'lazy' : 'eager'}
              decoding="async"
              width={media.width}
              height={media.height}
            />
          </div>
        </div>
      {/if}
    {:else}
      {@const Icon = icon}
      <div class="architecture">
        {#if project.logo}
          <img src={project.logo} alt="" width="76" height="76" loading="lazy" decoding="async" />
        {:else}
          <Icon size={32} strokeWidth={1.2} aria-hidden="true" />
        {/if}
        <span class="architecture-heading">{project.name}</span>
        <div class="flow">
          {#each project.flow as item, index}
            <span class="flow-node">{item}</span>
            {#if index < project.flow.length - 1}<ArrowDown size={20} aria-hidden="true" />{/if}
          {/each}
        </div>
        <span class="architecture-caption">Architecture overview</span>
      </div>
    {/if}
    {#if linked && !framed}
      <span class="visual-arrow" aria-hidden="true"><ArrowUpRight size={23} /></span>
    {/if}
  </div>
{/snippet}

{#if linked && project.slug === 'axiom'}
  <div class="project-visual framed">
    <div class="screen-frame">
      {@render screenTop()}
      <AxiomPreview href={`/projects/${project.slug}/`} />
    </div>
  </div>
{:else if linked}
  <div class="visual-group">
    <a
      class="visual-link"
      href={`/projects/${project.slug}/`}
      aria-label={`Explore ${project.name} case study`}
    >
      {@render visual()}
    </a>
    {#if previews.length}
      <div class="screen-previews">
        {#each previews as image (image.src)}
          <a
            href={image.src}
            aria-label={`Open full-size screenshot of ${image.label}`}
            data-sveltekit-reload
          >
            <img
              src={image.thumbnail}
              alt={image.alt}
              width={image.width}
              height={image.height}
              loading="lazy"
              decoding="async"
            />
          </a>
        {/each}
      </div>
    {/if}
  </div>
{:else}
  {@render visual()}
{/if}

<style>
  .visual-group {
    display: grid;
    gap: clamp(0.75rem, 1.7vw, 1.6rem);
    min-width: 0;
  }

  .visual-link {
    display: block;
    min-width: 0;
    border-radius: var(--radius);
  }

  .project-visual {
    position: relative;
    display: flex;
    align-items: center;
    justify-content: center;
    min-height: 390px;
    height: 100%;
    padding: clamp(1.5rem, 3.4vw, 3rem);
    overflow: hidden;
    border-radius: var(--radius);
    background: #dce4d8;
  }

  .mint {
    background: #cddbd1;
  }

  .stone {
    background: #e4dfd5;
  }

  .screen-stack {
    width: 100%;
  }

  .screen-previews {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: clamp(0.55rem, 1.2vw, 0.9rem);
  }

  .screen-previews a {
    display: block;
    overflow: hidden;
    border: 1px solid #213e3133;
    border-radius: clamp(0.45rem, 1vw, 0.85rem);
    box-shadow: 0 6px 14px #0b241c29;
    transition: transform var(--normal);
  }

  .screen-previews a:hover {
    transform: translateY(-3px);
  }

  .screen-previews img {
    width: 100%;
    height: auto;
    aspect-ratio: 1.86;
    object-fit: cover;
    object-position: top;
    background: #101211;
  }

  .screen-frame {
    width: 100%;
    overflow: hidden;
    background: #ffffff;
    border: 1px solid #20372b26;
    border-radius: 0.6rem;
    box-shadow: 0 18px 40px #122b241a;
    transition: transform 700ms var(--ease);
  }

  .visual-link:hover .screen-frame {
    transform: translateY(-6px);
  }

  .screen-top {
    display: flex;
    align-items: center;
    gap: 5px;
    height: 28px;
    padding-inline: 10px;
    background: #fafaf6;
    border-bottom: 1px solid #dcded2;
  }

  .screen-top > span {
    width: 5px;
    height: 5px;
    border-radius: 50%;
    background: #a9b5a9;
  }

  .screen-top p {
    margin: auto;
    padding-right: 25px;
    color: #60645b;
    font-size: 9px;
  }

  .screen-frame > img {
    width: 100%;
    height: auto;
  }

  .project-visual.framed {
    min-height: 0;
    padding: 0;
    overflow: visible;
    background: transparent;
  }

  .framed .screen-frame {
    background: #121617;
    border-color: #20372b4d;
    border-radius: clamp(0.75rem, 1.5vw, 1.1rem);
    box-shadow:
      0 19px 36px #0b241c2b,
      0 3px 11px #0b241c33;
  }

  .framed .screen-top {
    height: clamp(22px, 2.6vw, 29px);
    gap: 6px;
    background: #242d32;
    border-bottom-color: #313b40;
  }

  .framed .screen-top p {
    color: #f1f3f0;
    font-size: 0.66rem;
    font-weight: 700;
  }

  .framed .screen-top > span {
    width: 7px;
    height: 7px;
    background: #f27672;
  }

  .framed .screen-top > span:nth-child(2) {
    background: #edbd5e;
  }

  .framed .screen-top > span:nth-child(3) {
    background: #5ec887;
  }

  .framed .with-previews > img {
    aspect-ratio: 1.48;
    object-fit: cover;
    object-position: top;
  }

  .phone-pair {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 1.3rem;
    padding-bottom: 2.3rem;
  }

  .phone-pair > img {
    width: 36%;
    height: auto;
    max-height: 355px;
    object-fit: contain;
    border: 5px solid #10251d;
    border-radius: 1.1rem;
    box-shadow: 0 12px 28px #09231926;
    transform: rotate(-5deg) translateY(-10px);
    transition: transform 700ms var(--ease);
  }

  .phone-pair > img + img {
    transform: rotate(5deg) translateY(15px);
  }

  .visual-link:hover .phone-pair > img {
    transform: rotate(0) translateY(0);
  }

  .visual-label {
    position: absolute;
    display: flex;
    align-items: center;
    gap: 0.6rem;
    inset: auto auto 1.7rem;
    color: var(--forest);
    font-size: 0.75rem;
  }

  .visual-arrow {
    position: absolute;
    display: grid;
    place-items: center;
    top: 1rem;
    right: 1rem;
    width: 40px;
    height: 40px;
    color: var(--forest);
    background: var(--paper);
    border-radius: 50%;
  }

  .architecture {
    display: grid;
    justify-items: center;
    gap: 0.9rem;
    width: 100%;
    text-align: center;
    color: var(--forest);
  }

  .architecture-heading {
    font-size: 1.3rem;
    font-weight: 600;
    letter-spacing: -0.04em;
  }

  .flow {
    display: grid;
    justify-items: center;
    gap: 0.6rem;
    margin-top: 0.7rem;
    width: 100%;
  }

  .flow-node {
    width: min(100%, 270px);
    padding: 0.9rem;
    background: #fffdf7c7;
    border: 1px solid #082e2220;
    border-radius: 0.7rem;
    font-size: var(--text-small);
    font-weight: 600;
  }

  .architecture-caption {
    margin-top: 0.7rem;
    font-size: 0.75rem;
    color: var(--muted);
  }

  @media (max-width: 700px) {
    .project-visual {
      min-height: 270px;
      padding: 1.8rem;
    }

    .phone {
      min-height: 380px;
    }
  }
</style>
