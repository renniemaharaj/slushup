import entries from './projects.json' with { type: 'json' };
import contributionSnapshot from './project-contributions.json' with { type: 'json' };

const contributions: Record<string, string | null> = contributionSnapshot;

export function githubRepository(repo: string) {
  return repo.includes('/') ? repo : `renniemaharaj/${repo}`;
}

export function sortByContribution<T extends { repo: string }>(entries: readonly T[]): T[] {
  return [...entries].sort((first, second) => {
    const firstDate = contributions[githubRepository(first.repo)] ?? '';
    const secondDate = contributions[githubRepository(second.repo)] ?? '';

    return secondDate.localeCompare(firstDate);
  });
}

export interface ProjectMedia {
  src: string;
  thumbnail: string;
  width: number;
  height: number;
  label: string;
  alt: string;
  caption: string;
  cover?: boolean;
  featured?: boolean;
}

export interface Project {
  slug: string;
  name: string;
  category: string;
  group: string;
  summary: string;
  overview: string;
  problem: string;
  architecture: string;
  technologies: string[];
  highlights: string[];
  considerations: string;
  repo: string;
  liveUrl?: string;
  status: string;
  license?: string;
  ownership: string;
  repositoryRole?: string;
  upstreamMaintainer?: string;
  seo: { title: string; description: string; imageAlt: string };
  related: string;
  flow: string[];
  media: ProjectMedia[];
  logo?: string;
  docs: { label: string; url: string }[];
  accent: string;
}

export const projects: Project[] = entries;

interface RepositoryProject {
  name: string;
  repo: string;
  category: string;
  description: string;
  status: string;
  technologies: string;
  banner?: { src: string; width: number; height: number };
}

export const additionalProjects: RepositoryProject[] = [
  {
    name: 'Windows VM',
    repo: 'windowsvm',
    category: 'Infrastructure',
    description:
      'QEMU/KVM Windows virtualization on Linux, host integration, shared files, and MCP-based automation.',
    status: 'Virtualization toolkit',
    technologies: 'Linux / QEMU / KVM'
  },
  {
    name: 'Superset Docker',
    repo: 'superset-docker',
    category: 'Infrastructure',
    description:
      'A containerized Apache Superset deployment with PostgreSQL, Redis, Nginx, and BigQuery integration.',
    status: 'Deployment configuration',
    technologies: 'Docker / Superset / PostgreSQL',
    banner: { src: '/projects/superset-banner.webp', width: 720, height: 302 }
  },
  {
    name: 'Google Gemini Pool',
    repo: 'google-gemini-pool',
    category: 'Systems',
    description:
      'Concurrent-safe API key pooling, session queues, history management, and retries for Gemini applications.',
    status: 'Go library',
    technologies: 'Go / Channels / Gemini'
  },
  {
    name: 'News-Go',
    repo: 'news-go',
    category: 'Applications',
    description:
      'An experimental concurrent pipeline that retrieves news and uses local models to evaluate it through a Christian framework.',
    status: 'Experiment',
    technologies: 'Go / Local LLMs / Data pipelines'
  },
  {
    name: 'KJV Bible',
    repo: 'kjv-bible',
    category: 'Systems',
    description:
      'A machine-readable Bible corpus with structural validation, rendering metadata, and deterministic integrity checks.',
    status: 'Data & verification tools',
    technologies: 'Python / JSON / SHA-512'
  }
];
