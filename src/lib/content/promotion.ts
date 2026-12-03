export const campaignPath = '/light-up-trinidad/';

export const promotion = {
  benefits: [
    {
      title: 'A technology consultation',
      description:
        'We look at what your business needs, your current online presence, and where a website could help.'
    },
    {
      title: 'Your first professional website',
      description:
        'A responsive landing website that explains what you do, what makes your business different, and how to reach you. Key policy pages are included.'
    },
    {
      title: 'Deployment and setup',
      description:
        'We set up and deploy your website using Cloudflare Pages on the free tier and connect the services it needs.'
    }
  ],
  eligibility: [
    'A new or early-stage business in Trinidad and Tobago.',
    'A solo founder or a small team, typically 2 to 10 people.',
    'Something already in progress: a product, a service, or active operations.',
    'A need for your first professional web presence.'
  ]
} as const;

export const applicationPath = `${campaignPath}apply/`;

export const programmeDocuments = [
  {
    title: 'Participation Agreement',
    description:
      'Establishes programme terms, ownership arrangements, academic participation preferences and respective responsibilities.'
  },
  {
    title: 'Statement of Work',
    description:
      'Defines the agreed development scope, deliverables, revision allowance and acceptance criteria.'
  },
  {
    title: 'Completion and Handover Certificate',
    description:
      'Confirms formal acceptance, delivery and conclusion of free development obligations.'
  }
] as const;
