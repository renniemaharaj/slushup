<script lang="ts">
  import '../lib/styles/global.css';
  import { page } from '$app/state';
  import { applicationPath, campaignPath } from '#lib/content/promotion.ts';
  import Header from '#lib/components/Header.svelte';
  import Footer from '#lib/components/Footer.svelte';
  import BannerStack from '#lib/components/BannerStack.svelte';

  let { children } = $props();
</script>

<BannerStack />
<Header
  campaign={page.url.pathname === campaignPath}
  application={page.url.pathname === applicationPath}
/>
{@render children()}
<Footer />
