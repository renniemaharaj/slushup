<script lang="ts">
  import '../lib/styles/global.css';
  import Header from '#lib/components/Header.svelte';
  import Footer from '#lib/components/Footer.svelte';
  import BannerStack from '#lib/components/BannerStack.svelte';

  let { children } = $props();
</script>

<BannerStack />
<Header />
{@render children()}
<Footer />
