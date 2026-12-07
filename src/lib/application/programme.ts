export const receiptStorageKey = 'light-up-trinidad-receipt';
export const trackingPath = '/light-up-trinidad/track/';
export const confirmationPath = '/light-up-trinidad/apply/confirmation/';
export const trackingTokenPattern = /^[a-f0-9]{64}$/;
export const applicationReferencePattern = /^LUT28-[0-9A-F]{32}$/;

export type ProgrammeCapacity = {
  capacity: number;
  occupied: number;
  remaining: number;
  completed: number;
  accepted: number;
  awaiting: number;
  open: boolean;
  availability: 'open' | 'full' | 'suspended';
};

export type ApplicationProgress = {
  reference: string;
  status: string;
  queue: 'assessment' | 'development' | null;
  position: number | null;
  history: { status: string; at: string }[];
  programme: ProgrammeCapacity;
};
