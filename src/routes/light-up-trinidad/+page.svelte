<script lang="ts">
  import Promotion from '#lib/components/Promotion.svelte';
  import SEO from '#lib/components/SEO.svelte';
  import { campaignPath } from '#lib/content/promotion.ts';
</script>

<SEO
  title="Light Up Trinidad 2028 | TheWriterCo"
  description="Apply for a free technology consultation, your first business website, and Cloudflare Pages deployment for qualifying businesses in Trinidad and Tobago."
  path={campaignPath}
/>

<main id="main" tabindex="-1">
  <Promotion standalone />
</main>
