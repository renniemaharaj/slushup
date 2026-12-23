<script lang="ts">
  import { Layers3 } from '@lucide/svelte';
  import { projects, sortByContribution } from '#lib/content/projects.ts';
  import Button from './Button.svelte';
  import ProjectVisual from './ProjectVisual.svelte';

  const featuredProjects = sortByContribution(projects);

  const technologyIcons: Record<string, string> = {
    Go: 'go.svg',
    React: 'react.svg',
    TypeScript: 'typescript.svg',
    PostgreSQL: 'postgresql.svg',
    Redis: 'redis.svg',
    Android: 'android.svg',
    Linux: 'linux.webp',
    Svelte: 'svelte.svg',
    'Docker Compose': 'docker.svg',
    MariaDB: 'mariadb.svg',
    'Java tooling': 'java.svg'
  };
</script>

<section id="work" class="section work" aria-labelledby="work-title">
  <div class="container">
    <div class="section-heading" data-reveal>
      <div>
        <p class="eyebrow">Selected engineering work</p>
        <h2 id="work-title">Different problems.<br /><span class="serif">The same care.</span></h2>
      </div>
      <p class="lead">
        From connected applications to the systems underneath them. A closer look at what I build,
        how it works, and the decisions behind it.
      </p>
    </div>
    <div class="project-list">
      {#each featuredProjects as project, index (project.slug)}
        {@const url = `/projects/${project.slug}/`}
        <article class="project" class:reverse={index % 2 === 1} data-reveal>
          <ProjectVisual {project} />
          <div class="project-story">
            <p class="project-category">
              <Layers3 size={14} aria-hidden="true" />
              {project.category}
            </p>
            <div class="project-title">
              <h3>{project.name}</h3>
              <span class="status">
                {project.status}
              </span>
            </div>
            <p class="project-summary">{project.summary}</p>
            <p class="lead">{project.overview}</p>
            <ul class="tags technology-tags" aria-label={`${project.name} technologies`}>
              {#each project.technologies.slice(0, 5) as technology (technology)}
                {@const icon = technologyIcons[technology]}
                <li>
                  {#if icon}
                    <img
                      src={`/technologies/${icon}`}
                      alt=""
                      width={technology === 'Go' ? 30 : 19}
                      height="19"
                      loading="lazy"
                      decoding="async"
                    />
                  {/if}
                  {technology}
                </li>
              {/each}
            </ul>
            <div class="project-actions">
              <Button href={url} class="project-button">Inside the project</Button>
              {#if project.liveUrl}
                <a class="gallery-link" href={project.liveUrl}>Open live app</a>
              {/if}
              {#if project.media.length}
                <a class="gallery-link" href={`${url}#screenshots`}>Explore the interface</a>
              {/if}
            </div>
          </div>
        </article>
      {/each}
    </div>
  </div>
</section>

<style>
  .work {
    position: relative;
    isolation: isolate;
    overflow: clip;
    background: var(--paper);
  }

  .section-heading .lead {
    max-width: 390px;
  }

  .project-list {
    position: relative;
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: clamp(3rem, 6vw, 6rem);
    margin-top: 4rem;
  }

  .project {
    display: grid;
    grid-template-columns: minmax(0, 1.12fr) minmax(0, 1fr);
    align-items: center;
    gap: clamp(2rem, 6vw, 5.5rem);
  }

  .project-list::before {
    position: absolute;
    z-index: -1;
    inset: -6rem calc((100% - 100vw) / 2) auto;
    height: clamp(34rem, 52vw, 48rem);
    background:
      radial-gradient(ellipse 45rem 36rem at 109% 0%, #dce8cf, #eaf0e2 60%, transparent 60.3%),
      radial-gradient(ellipse 45rem 33rem at -8% 100%, #d8e6c9, #e9f0e1 61%, transparent 61.3%);
    pointer-events: none;
    content: '';
  }

  .project.reverse {
    grid-template-columns: minmax(0, 1fr) minmax(0, 1.12fr);
  }

  .reverse .project-story {
    grid-column: 1;
    grid-row: 1;
  }

  .project-category {
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
    margin-bottom: clamp(0.9rem, 2vw, 1.35rem);
    padding: 0.45rem 0.8rem;
    color: var(--forest);
    background: #e6edda;
    border: 1px solid #dce5d1;
    border-radius: 999px;
    font-size: 0.8rem;
    font-weight: 700;
    line-height: 1.4;
  }

  .project-title h3 {
    color: var(--forest);
    font-size: clamp(2.1rem, 3.55vw, 3.3rem);
    font-weight: 800;
    line-height: 1.05;
    letter-spacing: -0.045em;
    text-wrap: pretty;
  }

  .status {
    display: inline-block;
    margin-top: 0.6rem;
    color: var(--muted);
    font-size: var(--text-small);
    font-weight: 600;
  }

  .project-summary {
    margin-block: 1.55rem 0.8rem;
    color: var(--forest);
    font-size: clamp(1.2rem, 1.8vw, 1.65rem);
    font-weight: 750;
    line-height: 1.24;
    letter-spacing: -0.025em;
  }

  .project-story .lead {
    font-size: clamp(1rem, 1.35vw, 1.18rem);
    line-height: 1.55;
  }

  .technology-tags {
    gap: 0.55rem;
    margin-block: clamp(1.25rem, 2.3vw, 2rem);
  }

  .technology-tags li {
    display: inline-flex;
    align-items: center;
    gap: 0.42rem;
    min-height: 38px;
    padding: 0.45rem 0.72rem;
    color: var(--ink);
    background: #fcfbf7c9;
    font-size: 0.79rem;
    font-weight: 750;
  }

  .technology-tags img {
    flex-shrink: 0;
    object-fit: contain;
  }

  .project-actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.5rem clamp(1.1rem, 3vw, 2.4rem);
  }

  .project-actions :global(.project-button) {
    background: var(--forest-deep);
    box-shadow: 0 6px 14px #0b241c18;
  }

  .project-actions :global(.project-button:hover) {
    background: var(--green-dark);
  }

  .gallery-link {
    display: inline-flex;
    align-items: center;
    min-height: 44px;
    color: var(--forest);
    font-size: var(--text-small);
    font-weight: 750;
    text-decoration: underline;
    text-underline-offset: 5px;
  }

  .gallery-link:hover {
    color: var(--green);
  }

  @media (max-width: 800px) {
    .project,
    .project.reverse {
      grid-template-columns: minmax(0, 1fr);
      gap: 1.7rem;
    }

    .reverse .project-story {
      grid-column: auto;
      grid-row: auto;
    }

    .project-list::before {
      opacity: 0.65;
    }

    .project-list {
      gap: 3.5rem;
      margin-top: 2.5rem;
    }
  }
</style>
