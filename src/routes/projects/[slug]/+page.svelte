<script lang="ts">
  import AxiomPreview from '#lib/components/AxiomPreview.svelte';
  import Github from '#lib/components/GithubIcon.svelte';
  import { ArrowUpRight, Check } from '@lucide/svelte';
  import SEO from '#lib/components/SEO.svelte';
  import ProjectShowcase from '#lib/components/ProjectShowcase.svelte';
  import ProjectVisual from '#lib/components/ProjectVisual.svelte';
  import ProjectExplorer from '#lib/components/ProjectExplorer.svelte';
  import JvmsContributions from '#lib/components/JvmsContributions.svelte';
  import Button from '#lib/components/Button.svelte';
  import { profile } from '#lib/content/profile.ts';
  import { projects, type Project, type ProjectMedia } from '#lib/content/projects.ts';
  import { author } from '#lib/content/seo.ts';

  let { data }: { data: { project: Project } } = $props();
  const project = $derived(data.project);
  const source = $derived(`https://github.com/${project.repo}`);
  const related = $derived(projects.find((entry) => entry.slug === project.related));
  const projectSchema = $derived({
    '@type': 'SoftwareSourceCode',
    '@id': source,
    name: project.seo.title,
    description: project.overview,
    url: source,
    codeRepository: source,
    ...(project.upstreamMaintainer
      ? {
          contributor: author,
          maintainer: [
            {
              '@type': 'Person',
              name: project.upstreamMaintainer,
              url: `https://github.com/${project.upstreamMaintainer}`
            },
            author
          ]
        }
      : { creator: author })
  });
</script>

<SEO
  title={`${project.seo.title} | ${profile.name}`}
  name={project.name}
  description={project.seo.description}
  shareImage={{ src: `/social/${project.slug}.jpg`, alt: project.seo.imageAlt }}
  project={projectSchema}
/>
<main id="main" class="case-study" tabindex="-1">
  <div class="container">
    <nav class="case-navigation" aria-label="Breadcrumb">
      <ol>
        <li><a href="/">Home</a></li>
        <li aria-current="page">{project.name}</li>
      </ol>
    </nav>
    <div class="case-heading">
      <div>
        <p class="eyebrow">{project.category}</p>
        <h1>{project.name}</h1>
        <p class="case-summary">{project.summary}</p>
      </div>
      <div class="case-meta">
        <span>{project.repositoryRole ?? project.ownership}</span>
        {#if !project.repositoryRole}
          <span>{project.status}</span>
        {/if}
        {#if project.license}
          <span>{project.license} license</span>
        {/if}
      </div>
    </div>
    {#if project.media.length}
      {#key project.slug}
        {#snippet interactivePreview(image: ProjectMedia)}
          <AxiomPreview {image} />
        {/snippet}
        <ProjectShowcase
          images={project.media}
          mapCredit={project.slug === 'chronicle'}
          preview={project.slug === 'axiom' ? interactivePreview : undefined}
        />
      {/key}
    {:else}
      <ProjectVisual {project} linked={false} />
    {/if}
    <div class="case-content">
      <aside>
        <p class="eyebrow">At a glance</p>
        <ul class="tags">
          {#each project.technologies as technology}<li>{technology}</li>{/each}
        </ul>
        <div class="case-actions">
          {#if project.liveUrl}
            <Button href={project.liveUrl}>Open live app</Button>
          {/if}
          <Button href={source} leading={Github} variant="outline">View source</Button>
        </div>
        <a class="text-link" href="/credits/">
          Sources &amp; media credits <ArrowUpRight size={16} aria-hidden="true" />
        </a>
      </aside>
      <div class="case-narrative">
        <section aria-labelledby="overview">
          <h2 id="overview">The overview</h2>
          <p>{project.overview}</p>
        </section>
        {#if project.slug === 'jvms'}
          <JvmsContributions />
        {/if}
        <section aria-labelledby="problem">
          <h2 id="problem">The problem</h2>
          <p>{project.problem}</p>
        </section>
        <section aria-labelledby="architecture">
          <h2 id="architecture">How it fits together</h2>
          <p>{project.architecture}</p>
          <ol class="architecture-flow">
            {#each project.flow as step}<li>{step}</li>{/each}
          </ol>
        </section>
        <section aria-labelledby="implementation">
          <h2 id="implementation">Implementation highlights</h2>
          <ul class="highlights">
            {#each project.highlights as highlight}<li>
                <Check size={19} aria-hidden="true" />
                <p>{highlight}</p>
              </li>{/each}
          </ul>
        </section>
        <section aria-labelledby="considerations">
          <h2 id="considerations">Engineering considerations</h2>
          <p>{project.considerations}</p>
        </section>
        <section aria-labelledby="documentation">
          <h2 id="documentation">Go deeper</h2>
          <div class="documentation">
            <a href={source}>Source repository<ArrowUpRight size={18} aria-hidden="true" /></a
            >{#each project.docs as doc}<a href={doc.url}
                >{doc.label}<ArrowUpRight size={18} aria-hidden="true" /></a
              >{/each}
          </div>
        </section>
        {#if related}
          <section aria-labelledby="related">
            <h2 id="related">Related engineering work</h2>
            <div class="documentation">
              <a href={`/projects/${related.slug}/`}>
                {related.seo.title}
                <ArrowUpRight size={18} aria-hidden="true" />
              </a>
              <a href="/#expertise">
                Engineering capabilities
                <ArrowUpRight size={18} aria-hidden="true" />
              </a>
            </div>
          </section>
        {/if}
      </div>
    </div>
    <ProjectExplorer currentSlug={project.slug} />
  </div>
</main>

<style>
  .case-study {
    padding-block: 9rem 4rem;
    background: var(--paper);
  }

  .case-navigation ol {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.7rem;
    padding: 0;
    margin: 0;
    list-style: none;
    color: var(--muted);
    font-size: var(--text-small);
  }

  .case-navigation li + li::before {
    content: '/';
    margin-inline-end: 0.7rem;
  }

  .case-navigation a {
    text-decoration: underline;
    text-underline-offset: 0.2em;
  }

  .case-heading {
    display: flex;
    justify-content: space-between;
    gap: 2rem;
    padding-block: 3rem;
    align-items: end;
  }

  h1 {
    font-size: clamp(3rem, 6vw, 5.8rem);
    font-weight: 500;
  }

  .case-summary {
    margin-top: 1.2rem;
    max-width: 620px;
    color: var(--muted);
    font-size: clamp(1.1rem, 1.7vw, 1.4rem);
  }

  .case-meta {
    display: grid;
    gap: 0.65rem;
    padding-bottom: 0.6rem;
    flex-shrink: 0;
    max-width: 18rem;
    color: var(--muted);
    font-size: var(--text-small);
  }

  .case-study :global(.project-visual) {
    max-height: 700px;
    padding: clamp(1.5rem, 4vw, 4rem) 8%;
  }

  .case-content {
    display: grid;
    grid-template-columns: minmax(0, 0.7fr) minmax(0, 1.7fr);
    gap: clamp(2rem, 7vw, 7rem);
    padding-block: 4rem;
  }

  aside {
    position: sticky;
    top: 9rem;
    align-self: start;
  }

  aside .tags {
    margin-bottom: 1.7rem;
  }

  .case-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 0.75rem;
  }

  aside > a {
    margin-top: 1.2rem;
    font-size: 0.75rem;
  }

  .case-narrative {
    display: grid;
    gap: 2.7rem;
    max-width: 760px;
  }

  .case-narrative h2 {
    font-size: 1.7rem;
    font-weight: 500;
    margin-bottom: 1rem;
  }

  .case-narrative p {
    color: var(--muted);
  }

  .architecture-flow {
    display: flex;
    flex-wrap: wrap;
    gap: 0.6rem;
    margin: 1.3rem 0 0;
    padding: 0;
    list-style-position: inside;
  }

  .architecture-flow li {
    padding: 0.8rem;
    border: 1px solid var(--line);
    border-radius: 0.5rem;
    font-size: var(--text-small);
  }

  .highlights {
    display: grid;
    gap: 1rem;
    list-style: none;
    padding: 0;
  }

  .highlights li {
    display: flex;
    align-items: start;
    gap: 0.75rem;
  }

  .highlights :global(svg) {
    flex-shrink: 0;
    color: var(--green-dark);
    margin-top: 0.35rem;
  }

  .documentation {
    display: grid;
  }

  .documentation a {
    display: flex;
    justify-content: space-between;
    gap: 1rem;
    padding-block: 1rem;
    border-bottom: 1px solid var(--line);
    font-size: var(--text-small);
  }

  @media (max-width: 700px) {
    .case-study {
      padding-top: 7rem;
    }

    .case-heading {
      display: grid;
      padding-block: 2rem;
    }

    .case-meta {
      display: flex;
      flex-wrap: wrap;
      font-size: 0.75rem;
    }

    .case-meta span + span::before {
      content: '·';
      margin-right: 0.6rem;
    }

    .case-content {
      grid-template-columns: 1fr;
      padding-top: 2.5rem;
    }

    aside {
      position: static;
    }
  }
</style>
