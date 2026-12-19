export const profile = {
  name: 'Rennie Maharaj',
  role: 'Software Engineer & Integrations Consultant',
  origin: 'https://thewriterco.com',
  telephone: '+18683799523',
  telephoneDisplay: '+1 (868) 379-9523',
  github: 'https://github.com/renniemaharaj',
  linkedin: 'https://linkedin.com/in/renniemaharaj',
  location: 'Trinidad & Tobago'
} as const;

export const contacts = {
  personal: {
    label: 'Personal & Professional',
    email: 'rmaharaj@thewriterco.com',
    description: 'Direct correspondence, professional opportunities and partnerships.'
  },
  business: {
    label: 'Business | TheWriterCo',
    email: 'sales@thewriterco.com',
    description: 'Product inquiries, enterprise solutions and commercial engagements.'
  },
  support: {
    label: 'Support',
    email: 'support@thewriterco.com',
    description: 'Technical support and existing customer inquiries.'
  }
} as const;

export const navigation = [
  { href: '/#work', label: 'Selected work' },
  { href: '/#expertise', label: 'Expertise' },
  { href: '/#services', label: 'Services' },
  { href: '/#about', label: 'About' }
] as const;
