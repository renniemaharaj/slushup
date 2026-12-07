<script lang="ts">
  import { onMount } from 'svelte';
  import { axiomOrigin } from '#lib/content/axiom-origin.ts';
  import workspace from '#lib/content/axiom-workspace.json';
  import type { ProjectMedia } from '#lib/content/projects.ts';

  let { image }: { image: ProjectMedia } = $props();
  const origin = axiomOrigin(import.meta.env.VITE_AXIOM_ORIGIN);
  const channel = 'axiom.embed';
  const version = 1;
  let frame: HTMLIFrameElement;
  let ready = $state(false);

  onMount(() => {
    const controller = new AbortController();
    const source = new URL('/embed', origin);
    let requestId: string | undefined;

    window.addEventListener(
      'message',
      (event: MessageEvent) => {
        if (event.source !== frame.contentWindow || event.origin !== origin) return;
        const message = event.data;
        if (message?.channel !== channel || message.version !== version) return;

        if (message.type === 'ready' && typeof message.requestId === 'string') {
          requestId = message.requestId;
          ready = false;
          frame.contentWindow?.postMessage(
            {
              channel,
              version,
              type: 'initialize',
              requestId,
              instructions: JSON.stringify(workspace)
            },
            origin
          );
        } else if (requestId && message.requestId === requestId) {
          if (message.type === 'initialized') ready = true;
          if (message.type === 'error') ready = false;
        }
      },
      { signal: controller.signal }
    );

    source.searchParams.set('parent', location.origin);
    frame.src = source.href;
    return () => controller.abort();
  });
</script>

<div class="axiom-preview" class:ready>
  {#if !ready}
    <img
      src={image.src}
      srcset={`${image.thumbnail} ${image.width / 2}w, ${image.src} ${image.width}w`}
      sizes="(max-width: 700px) 90vw, 70vw"
      width={image.width}
      height={image.height}
      alt={image.alt}
      loading="lazy"
      decoding="async"
    />
  {/if}
  <iframe
    bind:this={frame}
    title="Axiom Math Studio interactive parabola"
    loading="lazy"
    sandbox="allow-scripts allow-same-origin"
    referrerpolicy="no-referrer"
    inert={!ready}
    aria-hidden={!ready}
  ></iframe>
</div>

<style>
  .axiom-preview {
    position: relative;
    width: 100%;
    aspect-ratio: 2 / 1;
    min-height: 215px;
    max-height: 34rem;
    background: var(--paper);
  }

  iframe,
  img {
    position: absolute;
    inset: 0;
    display: block;
    width: 100%;
    height: 100%;
  }

  iframe {
    opacity: 0;
    border: 0;
  }

  .ready iframe {
    opacity: 1;
  }

  img {
    object-fit: contain;
    object-position: center;
  }
</style>
