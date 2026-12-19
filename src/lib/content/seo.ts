import { contacts, profile } from './profile.ts';

export const siteName = 'TheWriterCo';
const websiteId = `${profile.origin}/#website`;
const personId = `${profile.origin}/#rennie-maharaj`;

export const author = { '@id': personId };

const person = {
  '@type': 'Person',
  '@id': personId,
  name: profile.name,
  url: `${profile.origin}/`,
  image: `${profile.origin}/projects/rennie-maharaj.webp`,
  jobTitle: profile.role,
  email: contacts.personal.email,
  telephone: profile.telephone,
  sameAs: [profile.github, profile.linkedin],
  homeLocation: { '@type': 'Country', name: 'Trinidad and Tobago' },
  knowsAbout: [
    'Go',
    'Backend engineering',
    'Software architecture',
    'Enterprise systems integration'
  ]
};

const website = {
  '@type': 'WebSite',
  '@id': websiteId,
  name: siteName,
  url: `${profile.origin}/`,
  publisher: author,
  inLanguage: 'en-TT'
};

export function pageSchema({
  canonical,
  name,
  description,
  image,
  project
}: {
  canonical: string;
  name: string;
  description: string;
  image: string;
  project?: Record<string, unknown>;
}) {
  const home = canonical === `${profile.origin}/`;
  const breadcrumbId = `${canonical}#breadcrumb`;
  const page = {
    '@type': home ? 'ProfilePage' : 'WebPage',
    '@id': `${canonical}#webpage`,
    url: canonical,
    name,
    description,
    primaryImageOfPage: { '@type': 'ImageObject', url: image },
    isPartOf: { '@id': websiteId },
    inLanguage: 'en-TT',
    author,
    ...(home && { mainEntity: author }),
    ...(project && { mainEntity: { '@id': project['@id'] }, breadcrumb: { '@id': breadcrumbId } })
  };
  const graph: Record<string, unknown>[] = [person, website, page];

  if (project) {
    graph.push(project, {
      '@type': 'BreadcrumbList',
      '@id': breadcrumbId,
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: `${profile.origin}/` },
        { '@type': 'ListItem', position: 2, name, item: canonical }
      ]
    });
  }

  return { '@context': 'https://schema.org', '@graph': graph };
}
