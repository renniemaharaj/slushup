import type Lenis from 'lenis';

export const desktopMotionQuery = '(min-width: 901px) and (prefers-reduced-motion: no-preference)';

export function createSmoothScroll(
  Scroll: typeof Lenis,
  root: HTMLElement | Document,
  autoRaf: boolean
) {
  const lenis = new Scroll({
    autoRaf,
    duration: 0.85,
    smoothWheel: true,
    anchors: false,
    prevent: (node) => node.closest('[role="dialog"], [data-banner-scroll], textarea') !== null
  });

  // Cancel wheel inertia before SvelteKit handles links or the browser moves focus.
  function releaseScroll() {
    if (lenis.isScrolling === 'smooth') {
      lenis.scrollTo(window.scrollY, { immediate: true });
    }
  }

  function followLink(event: Event) {
    if (event.target instanceof Element && event.target.closest('a[href]')) {
      releaseScroll();
    }
  }

  root.addEventListener('click', followLink, true);
  root.addEventListener('focusin', releaseScroll);

  return {
    lenis,
    destroy() {
      root.removeEventListener('click', followLink, true);
      root.removeEventListener('focusin', releaseScroll);
      lenis.destroy();
    }
  };
}

export function mountDesktopSmoothScroll() {
  const media = window.matchMedia(desktopMotionQuery);
  let scroll: ReturnType<typeof createSmoothScroll> | undefined;
  let disposed = false;

  async function update() {
    if (!media.matches) {
      scroll?.destroy();
      scroll = undefined;
      return;
    }

    try {
      const { default: Scroll } = await import('lenis');
      if (!disposed && media.matches && !scroll) {
        scroll = createSmoothScroll(Scroll, document, true);
      }
    } catch {
      // Native scrolling remains available if the enhancement cannot load.
    }
  }

  media.addEventListener('change', update);
  void update();

  return () => {
    disposed = true;
    media.removeEventListener('change', update);
    scroll?.destroy();
  };
}
