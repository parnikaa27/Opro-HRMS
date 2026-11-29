import { LeaveRequest } from '../../models/leave';
import { IconName } from '../../shared/ui/icon';
import { dayOfMonth, formatDayMonth, formatFullDate, monthOf, yearOf } from '../../shared/utils/date-time';
import { plural } from '../../shared/utils/text';

const HALF: Record<'first' | 'second', string> = { first: 'Morning', second: 'Afternoon' };

// "4 November 2026", "22 to 24 November 2026", "28 November to 2 December 2026", or two full dates across a year end.
export const describeDates = ({ from, to }: Pick<LeaveRequest, 'from' | 'to'>) => {
  if (from === to) {
    return formatFullDate(from);
  }
  if (monthOf(from) === monthOf(to)) {
    return `${dayOfMonth(from)} to ${formatFullDate(to)}`;
  }
  return yearOf(from) === yearOf(to) ? `${formatDayMonth(from)} to ${formatFullDate(to)}` : `${formatFullDate(from)} to ${formatFullDate(to)}`;
};

export const describeLength = ({ days, halfDay }: Pick<LeaveRequest, 'days' | 'halfDay'>) =>
  halfDay ? `${HALF[halfDay]} only` : plural(days, 'day');

const KIND_LABEL = { amended: 'Changes an earlier request', extended: 'Extends an earlier request' } as const;

// What the paper form's boxes say: amended or extended, and the flight and salary advance ticks.
export const describeExtras = ({ kind, usesFlightEntitlement, wantsSalaryAdvance }: Pick<LeaveRequest, 'kind' | 'usesFlightEntitlement' | 'wantsSalaryAdvance'>) =>
  [kind && kind !== 'initial' && KIND_LABEL[kind], usesFlightEntitlement && 'Uses flight entitlement', wantsSalaryAdvance && 'Salary in advance']
    .filter((part) => typeof part === 'string')
    .join(' · ');

// The icon beside a leave request, from the name HR gave its type, since HR names the types. Anything else gets the calendar.
const LEAVE_ICONS: readonly (readonly [RegExp, IconName])[] = [
  [/sick|medical/i, 'thermometer'],
  [/maternity|paternity|parental/i, 'baby'],
  [/family/i, 'users'],
  [/compensatory|comp off/i, 'timer'],
  [/annual|vacation/i, 'palm'],
];

export const leaveIcon = (typeName: string): IconName => LEAVE_ICONS.find(([pattern]) => pattern.test(typeName))?.[1] ?? 'calendar';
