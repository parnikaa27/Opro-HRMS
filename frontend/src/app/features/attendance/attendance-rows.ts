import { AttendanceDay, WorkMode } from '../../models/attendance';
import { ATTENDANCE_STATUS } from '../../shared/utils/attendance-status';
import { addDays, formatClock, formatHours, formatShortDate, formatWeekday, minutesWorkedSoFar } from '../../shared/utils/date-time';
import { AttendanceRow, EMPTY_CELL } from './attendance-table';

const EMPTY = EMPTY_CELL;
const WEEKDAY_LETTERS = 3;

const dayName = (date: string, today: string) =>
  date === today ? 'Today' : date === addDays(today, -1) ? 'Yesterday' : formatWeekday(date);

const WORKING_NOW: Record<WorkMode, string> = { office: 'In office', resort: 'At a resort', home: 'Working from home' };

const HOME_NOTE: Record<NonNullable<AttendanceDay['homeStatus']>, string> = {
  pending: 'From home, waiting for approval',
  approved: 'From home',
  rejected: 'From home, not approved',
};

// Someone still punched in reads where they are, and keeps what the server says about the day: "Late, in office".
const workingNow = (day: AttendanceDay) => {
  const where = WORKING_NOW[day.workMode ?? 'office'];
  const status = ATTENDANCE_STATUS[day.status];
  return day.status === 'present' ? { label: where, tone: status.tone } : { ...status, label: `${status.label}, ${where.toLowerCase()}` };
};

// One table row per day, the way the design words it: "Today", "08:56 AM", "06h 14m", "In office".
export const toAttendanceRow = (day: AttendanceDay, today: string, now = new Date()): AttendanceRow => {
  const first = day.punches[0];
  const last = day.punches.at(-1);
  // A declined home day counts as absent, so it never shows as someone at work.
  const isDeclined = day.homeStatus === 'rejected';
  const isWorkingNow = day.date === today && last?.direction === 'in' && !isDeclined;
  const isHome = day.workMode === 'home';
  return {
    date: day.date,
    day: dayName(day.date, today),
    dateLabel: day.date === today || day.date === addDays(today, -1) ? `${formatShortDate(day.date)}, ${formatWeekday(day.date).slice(0, WEEKDAY_LETTERS)}` : formatShortDate(day.date),
    punchIn: first ? formatClock(first.at) : EMPTY,
    punchOut: last?.direction === 'out' ? formatClock(last.at) : isWorkingNow ? 'Not yet' : EMPTY,
    hours: day.punches.length === 0 || (day.status === 'incomplete' && !isWorkingNow) ? EMPTY : formatHours(day.date === today && !isDeclined ? minutesWorkedSoFar(day.punches, now) : day.workedMinutes),
    status: isWorkingNow ? workingNow(day) : ATTENDANCE_STATUS[day.status],
    isEdited: day.isCorrected ?? false,
    homeNote: isHome && day.homeStatus ? HOME_NOTE[day.homeStatus] : undefined,
  };
};
