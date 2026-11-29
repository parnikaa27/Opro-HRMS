import { daysUntil, maldivesToday } from '../../shared/utils/date-time';
import { plural } from '../../shared/utils/text';

// "Submitted today", "Submitted yesterday", "Submitted 3 days ago".
export const submittedAgo = (date: string, today = maldivesToday()) => {
  const days = daysUntil(today, date);
  return days <= 0 ? 'Submitted\u00a0today' : days === 1 ? 'Submitted\u00a0yesterday' : `Submitted ${plural(days, 'day').replace(' ', '\u00a0')}\u00a0ago`;
};
