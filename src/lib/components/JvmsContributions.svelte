<script lang="ts">
  const upstream = 'https://github.com/ystyle/jvms';
  const milestones = [
    {
      date: '2025-10-16',
      label: 'October 16, 2025',
      title: 'First merged contribution',
      detail: 'Organized the CLI commands and added the use command.',
      source: 'Pull request #58',
      path: 'pull/58'
    },
    {
      date: '2026-07-04',
      label: 'July 4, 2026',
      title: 'Terminal UI and catalog caching',
      detail: 'Added interactive JDK installation and switching with a cached catalog.',
      source: 'Pull request #75',
      path: 'pull/75'
    },
    {
      date: '2026-07-05',
      label: 'July 5, 2026',
      title: 'Cache invalidation',
      detail: 'Coordinated a catalog refresh with the background preload.',
      source: 'Pull request #76',
      path: 'pull/76'
    },
    {
      date: '2026-07-23',
      label: 'July 23, 2026',
      title: 'JDK provider standardization',
      detail:
        'Gave catalog providers a shared implementation pattern with streaming and error propagation.',
      source: 'Pull request #77',
      path: 'pull/77'
    },
    {
      date: '2026-10-09',
      label: 'October 9, 2026',
      title: 'Platform refactor shipped in v2.1.20',
      detail:
        'Separated platform operations from the command interface and added regression coverage.',
      source: 'v2.1.20 release notes',
      path: 'releases/tag/v2.1.20'
    },
    {
      date: '2026-10-09',
      label: 'October 9, 2026',
      title: 'Official repository collaborator',
      detail: 'Accepted the invitation and received upstream write access.',
      source: 'Write access confirmation',
      path: 'issues/79#issuecomment-6078748275'
    }
  ];
</script>

<section class="recognition" aria-labelledby="recognition-heading">
  <h2 id="recognition-heading">Recognized for sustained engineering contributions</h2>
  <p>
    On October 9, 2026, JVMS owner ystyle invited me to become an official collaborator. The
    invitation credited my work on the terminal UI, caching, provider standardization, and the
    platform refactor.
    <a href={upstream + '/issues/79'}>Read the collaborator invitation</a>.
  </p>
  <dl class="milestone-stats">
    <div>
      <dt>Pull requests</dt>
      <dd>10</dd>
    </div>
    <div>
      <dt>Commits</dt>
      <dd>38</dd>
    </div>
    <div>
      <dt>Recognition at appointment</dt>
      <dd>Most active contributor</dd>
    </div>
  </dl>
  <p>
    Ystyle reported these figures for the year leading up to the appointment. He confirmed my write
    access that day. I can push feature branches upstream, run CI, review contributions, and merge
    pull requests. Changes to the protected <code>new</code> branch go through pull requests. Ystyle
    owns JVMS and handles official tags and GitHub releases.
    <a href={upstream + '/issues/79#issuecomment-6078514329'}>See the upstream workflow</a>.
  </p>

  <h3>Upstream maintainer reviews</h3>
  <figure>
    <blockquote>“Good direction overall (TUI, caching, cleanup)”</blockquote>
    <figcaption>
      ystyle, July 4, 2026.
      <a href={upstream + '/pull/75#issuecomment-4880765065'}>Terminal UI and cache review</a>.
    </figcaption>
  </figure>
  <figure>
    <blockquote>“the layering is a clear improvement.”</blockquote>
    <figcaption>
      ystyle, September 24, 2026.
      <a href={upstream + '/pull/78#pullrequestreview-5299168987'}>Platform refactor review</a>.
    </figcaption>
  </figure>

  <h3>Contribution timeline</h3>
  <ol class="timeline">
    {#each milestones as milestone (milestone.path)}
      <li>
        <time datetime={milestone.date}>{milestone.label}</time>
        <h4>{milestone.title}</h4>
        <p>{milestone.detail} <a href={upstream + '/' + milestone.path}>{milestone.source}</a>.</p>
      </li>
    {/each}
  </ol>
</section>

<style>
  h2 {
    font-size: 1.7rem;
    font-weight: 500;
    margin-bottom: 1rem;
  }

  h3 {
    font-size: 1.2rem;
    margin-block: 1.8rem 0.75rem;
  }

  p,
  figcaption,
  dt,
  time {
    color: var(--muted);
  }

  a {
    text-decoration: underline;
    text-underline-offset: 0.18em;
  }

  .milestone-stats {
    display: flex;
    flex-wrap: wrap;
    gap: 1rem 2rem;
    margin-block: 1.2rem;
    padding-block: 1.1rem;
    border-block: 1px solid var(--line);
  }

  .milestone-stats div {
    display: flex;
    flex-direction: column-reverse;
  }

  dt,
  time,
  figcaption {
    font-size: var(--text-small);
  }

  dd {
    margin: 0;
    font-size: 1.08rem;
    font-weight: 650;
  }

  figure {
    margin: 0 0 0.9rem;
    padding-inline-start: 0.85rem;
    border-inline-start: 2px solid var(--line);
  }

  blockquote {
    margin: 0 0 0.2rem;
    font-weight: 550;
  }

  .timeline {
    display: grid;
    gap: 0.95rem;
    margin: 0;
    padding-inline-start: 1.4rem;
  }

  .timeline h4 {
    margin-block: 0.18rem;
    font-size: 1rem;
    font-weight: 650;
  }
</style>
