import { createSmoothScroll, desktopMotionQuery } from './scroll.ts';

export async function initializeMotion(root: HTMLElement) {
  const [{ gsap }, { ScrollTrigger }, { default: Lenis }] = await Promise.all([
    import('gsap'),
    import('gsap/ScrollTrigger'),
    import('lenis')
  ]);

  gsap.registerPlugin(ScrollTrigger);
  const media = gsap.matchMedia();

  media.add(
    desktopMotionQuery,
    () => {
      const { lenis, destroy } = createSmoothScroll(Lenis, root, false);
      lenis.on('scroll', ScrollTrigger.update);
      const clock = (seconds: number) => lenis.raf(seconds * 1000);
      gsap.ticker.add(clock);

      // Add restrained movement without hiding unenhanced page content.
      gsap.to(root.querySelector('[data-parallax]'), {
        yPercent: 3,
        ease: 'none',
        scrollTrigger: {
          trigger: root.querySelector('#hero'),
          start: 'top top',
          end: 'bottom top',
          scrub: true
        }
      });

      for (const element of root.querySelectorAll('[data-reveal]')) {
        gsap.from(element, {
          y: 14,
          duration: 0.85,
          ease: 'power2.out',
          scrollTrigger: {
            trigger: element,
            start: 'top 92%',
            once: true
          }
        });
      }

      return () => {
        gsap.ticker.remove(clock);
        destroy();
      };
    },
    root
  );

  return () => media.revert();
}
