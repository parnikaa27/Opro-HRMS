import { BankAccount, Experience } from '../../models/record';
import { Tone } from '../../shared/ui/status-pill';
import { formatFullDate } from '../../shared/utils/date-time';

const BANK_STATUS: Record<BankAccount['status'], { label: string; tone: Tone }> = {
  pending: { label: 'Waiting for HR', tone: 'late' },
  verified: { label: 'Verified', tone: 'ok' },
  rejected: { label: 'Sent back', tone: 'danger' },
};

export const bankStatus = ({ status }: BankAccount) => BANK_STATUS[status];

// "1 July 2016 to 30 November 2023", or "From 1 July 2016" for a job they held until they joined.
export const describeExperience = ({ from, to }: Experience) => (to ? `${formatFullDate(from)} to ${formatFullDate(to)}` : `From ${formatFullDate(from)}`);
