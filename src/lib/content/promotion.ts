import { profile } from './profile.ts';

export const campaignPath = '/light-up-trinidad/';

const applicationSubject = 'Light Up Trinidad 2028 application';
const applicationBody = [
  'Hi Rennie, I would like to apply for Light Up Trinidad 2028.',
  '',
  'My name:',
  'Business name:',
  'Location in Trinidad and Tobago:',
  'What the business does:',
  'Team size:',
  'Current website or social page (if any):',
  'What I need help with:',
  '',
  'Thank you.'
].join('\n');

export const promotion = {
  applicationHref: `mailto:${profile.email}?subject=${encodeURIComponent(applicationSubject)}&body=${encodeURIComponent(applicationBody)}`,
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
