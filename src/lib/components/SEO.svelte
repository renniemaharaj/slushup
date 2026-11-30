<script lang="ts">
  import { page } from '$app/state';
  import { profile } from '#lib/content/profile.ts';
  import { pageSchema, siteName } from '#lib/content/seo.ts';

  let {
    title = 'Rennie Maharaj | Software Engineer & Integrations Consultant',
    name = profile.name,
    description = 'Rennie Maharaj is a software engineer and integrations consultant in Trinidad and Tobago, building Go backends, developer tools, and enterprise integrations.',
    shareImage = {
      src: '/og-rennie.jpg',
      alt: 'Rennie Maharaj, Software Engineer & Integrations Consultant'
    },
    project
  }: {
    title?: string;
    name?: string;
    description?: string;
    shareImage?: { src: string; alt: string };
    project?: Record<string, unknown>;
  } = $props();

  const canonical = $derived(new URL(page.url.pathname, profile.origin).href);
  const image = $derived(new URL(shareImage.src, profile.origin).href);
  const ogType = $derived(project ? 'article' : 'website');
  const schema = $derived(pageSchema({ canonical, name, description, image, project }));
  const jsonLd = $derived(JSON.stringify(schema).replace(/</g, '\\u003c'));

  const googleVerification = import.meta.env.VITE_GOOGLE_SITE_VERIFICATION;
  const bingVerification = import.meta.env.VITE_BING_SITE_VERIFICATION;
</script>

<svelte:head>
  <title>{title}</title>
  <meta name="description" content={description} />
  <meta name="author" content={profile.name} />
  <meta name="robots" content="index, follow, max-image-preview:large" />
  <link rel="canonical" href={canonical} />
  {#if page.url.pathname === '/'}
    {#if googleVerification}
      <meta name="google-site-verification" content={googleVerification} />
    {/if}
    {#if bingVerification}
      <meta name="msvalidate.01" content={bingVerification} />
    {/if}
  {/if}
  <link
    rel="preload"
    href="/fonts/manrope-latin-variable.woff2"
    as="font"
    type="font/woff2"
    crossorigin="anonymous"
  />
  <meta property="og:type" content={ogType} />
  <meta property="og:site_name" content={siteName} />
  <meta property="og:locale" content="en_TT" />
  <meta property="og:title" content={title} />
  <meta property="og:description" content={description} />
  <meta property="og:url" content={canonical} />
  <meta property="og:image" content={image} />
  <meta property="og:image:type" content="image/jpeg" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta property="og:image:alt" content={shareImage.alt} />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content={title} />
  <meta name="twitter:description" content={description} />
  <meta name="twitter:image" content={image} />
  <meta name="twitter:image:alt" content={shareImage.alt} />
  {@html `<script type="application/ld+json">${jsonLd}</script>`}
</svelte:head>
