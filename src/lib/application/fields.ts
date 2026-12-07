export const acknowledgementVersion = '2026-12-04-drafts';
export const applicationAction = 'light_up_trinidad_application';
export const defaultApplicationApiOrigin = 'https://light-up-trinidad-intake.thewriterco.pages.dev';
export const applicationApi = '/api/light-up-trinidad';

type ApplicationField = {
  key: string;
  label: string;
  max: number;
  optional?: true;
  type?: 'email' | 'tel' | 'url';
  autocomplete?: 'name' | 'organization' | 'email' | 'tel';
  multiline?: true;
};

export const applicationFields = [
  { key: 'applicantName', label: 'Applicant name', max: 100, autocomplete: 'name' },
  { key: 'businessName', label: 'Business name', max: 150, autocomplete: 'organization' },
  { key: 'email', label: 'Email address', max: 254, type: 'email', autocomplete: 'email' },
  { key: 'telephone', label: 'Telephone number', max: 40, type: 'tel', autocomplete: 'tel' },
  { key: 'location', label: 'Business location (town or community)', max: 150 },
  { key: 'industry', label: 'Business industry', max: 100 },
  { key: 'description', label: 'Business description', max: 1500, multiline: true },
  { key: 'website', label: 'Existing website', max: 500, type: 'url', optional: true },
  { key: 'social', label: 'Existing social media links or handles', max: 500, optional: true },
  {
    key: 'requirements',
    label: 'What should your website help you do?',
    max: 2000,
    multiline: true
  }
] as const satisfies readonly ApplicationField[];

export const formFields: readonly ApplicationField[] = applicationFields;
export type ApplicationFieldKey = (typeof applicationFields)[number]['key'];
export type FormErrors = Partial<
  Record<
    ApplicationFieldKey | 'acknowledgement' | 'referralSourceId' | 'referralOther' | 'coordinates',
    string
  >
>;
