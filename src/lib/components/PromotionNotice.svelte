<script lang="ts">
  import { ArrowRight } from '@lucide/svelte';
</script>

<aside class="promotion-notice" aria-label="Light Up Trinidad promotion">
  <div class="container notice-inner">
    <p>
      <strong>Light Up Trinidad 2028</strong>
      <span>A first website for 1,000 new and emerging businesses in T&amp;T.</span>
    </p>
    <a href="/#light-up-trinidad">
      Explore the offer
      <ArrowRight size={18} aria-hidden="true" />
    </a>
  </div>
</aside>

<style>
  .promotion-notice {
    background: #ece6dc;
    border-block: 1px solid #d9d1c5;
  }

  .notice-inner,
  p,
  a {
    display: flex;
    align-items: center;
    gap: 0.7rem 1.5rem;
  }

  .notice-inner {
    justify-content: space-between;
    padding-block: 1.3rem;
    font-size: var(--text-small);
  }

  p {
    flex-wrap: wrap;
    gap: 0.15rem 1.5rem;
  }

  strong {
    color: #a02f27;
    font-weight: 800;
  }

  a {
    flex-shrink: 0;
    gap: 0.7rem;
    min-height: 44px;
    font-weight: 700;
  }

  a:hover {
    text-decoration: underline;
    text-underline-offset: 5px;
  }

  @media (max-width: 700px) {
    .notice-inner {
      align-items: start;
      flex-direction: column;
      gap: 0.5rem;
    }
  }
</style>
