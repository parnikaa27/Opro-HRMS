import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { COMPANY, WEEKEND_DAYS } from '../../core/config';
import { Session } from '../../core/session';
import { Icon } from '../../shared/ui/icon';
import { addDays, addMonths, datesBetween, dayOfMonth, formatMonth, formatShortDate, formatWeekday, maldivesToday, monthOf, weekdayOf, yearOf } from '../../shared/utils/date-time';
import { valueOr } from '../../shared/utils/resource';
import { HolidaysApi } from '../holidays/holidays-api';
import { TeamApi, ViewScope } from '../team/team-api';
import { ListSkeleton } from '../../shared/ui/list-skeleton';

const WEEKDAYS = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
const DAYS_PER_WEEK = 7;
const UPCOMING_COUNT = 3;
const MONTH_LETTERS = 3;
const DAY_OF_MONTH_START = 8;
const WEEKDAYS_OFF: ReadonlySet<number> = new Set(WEEKEND_DAYS);

type CalendarKind = 'holiday' | 'tentative' | 'event' | 'leave' | 'pending';

const KIND_WORDS: Record<CalendarKind, string> = {
  holiday: 'Public holiday',
  tentative: 'Tentative date',
  event: 'Company event',
  leave: 'On leave',
  pending: 'Waiting for approval',
};

interface CalendarItem {
  from: string;
  to: string;
  text: string;
  kind: CalendarKind;
}

interface CalendarCell {
  date: string;
  isInMonth: boolean;
  labels: { text: string; kind: CalendarKind; title: string }[];
}

const isLeave = (kind: CalendarKind) => kind === 'leave' || kind === 'pending';
const monthShort = (date: string) => formatShortDate(date).split(' ')[1].slice(0, MONTH_LETTERS).toUpperCase();

@Component({
  selector: 'app-calendar-page',
  imports: [Icon, ListSkeleton],
  template: `
    <div class="page-view">
      <div class="page-title">
        <div>
          <h1>Holidays &amp; events</h1>
          <p>{{ showsTeamLeave() ? 'Public holidays, company dates and who ' + (scope() === 'company' ? 'at Opro' : 'on your team') + ' is away.' : 'Public holidays and company events.' }}</p>
        </div>
        <div class="calendar-nav">
          <button type="button" [attr.aria-label]="'Show ' + formatMonth(previous())" (click)="month.set(previous())" data-testid="previous-month"><app-icon name="chevronLeft" /></button>
          <strong class="month-label" aria-live="polite" data-testid="month-label">{{ formatMonth(month()) }}</strong>
          <button type="button" [attr.aria-label]="'Show ' + formatMonth(next())" (click)="month.set(next())" data-testid="next-month"><app-icon name="chevronRight" /></button>
        </div>
      </div>

      <div class="calendar-layout">
        <section class="card month-calendar" aria-label="Month calendar">
          <div class="weekdays" aria-hidden="true">
            @for (day of weekdays; track day) {
              <span>{{ day }}</span>
            }
          </div>
          <div class="calendar-days">
            @for (cell of cells(); track cell.date) {
              <div [class.muted]="!cell.isInMonth" [class.today]="cell.date === today" [attr.data-testid]="cell.isInMonth ? 'calendar-day' : null" [attr.aria-label]="formatWeekday(cell.date) + ' ' + formatShortDate(cell.date)">
                <span>{{ dayOfMonth(cell.date) }}</span>
                @for (label of cell.labels; track label.text) {
                  <small [class]="label.kind" [title]="label.title">{{ label.text }}</small>
                }
              </div>
            }
          </div>
          <p class="calendar-key" data-testid="calendar-key">
            <small class="holiday">{{ kindWords.holiday }}</small>
            <small class="tentative">{{ kindWords.tentative }}</small>
            <small class="event">{{ kindWords.event }}</small>
            @if (showsTeamLeave()) {
              <small class="leave">{{ kindWords.leave }}</small>
              <small class="pending">{{ kindWords.pending }}</small>
            }
          </p>
          <ul class="month-agenda" [attr.aria-label]="'On the calendar in ' + formatMonth(month())">
            @for (item of agenda(); track item.kind + item.from + item.text) {
              <li class="holiday-list-item" data-testid="agenda-item">
                <div class="date-box" [class]="item.kind">
                  <b>{{ item.day }}</b>
                  <span>{{ item.month }}</span>
                </div>
                <div>
                  <strong>{{ item.text }}</strong>
                  <span>{{ item.when }} · {{ item.note }}</span>
                </div>
              </li>
            } @empty {
              <li>
                @if (isMonthLoading()) {
                  <app-list-skeleton />
                } @else if (hasMonthFailed()) {
                  <p class="attendance-off" role="alert">This month's holidays and events didn't load. Refresh the page to try again.</p>
                } @else {
                  <p class="attendance-off" data-testid="agenda-empty">Nothing on the calendar in {{ formatMonth(month()) }}.</p>
                }
              </li>
            }
          </ul>
        </section>

        <aside class="calendar-side">
          <section class="card">
            <div class="card-heading">
              <div>
                <h2>Upcoming holidays</h2>
              </div>
            </div>
            @for (holiday of upcoming(); track holiday.date) {
              <div class="holiday-list-item" data-testid="upcoming-holiday">
                <div class="date-box">
                  <b>{{ holiday.date.slice(dayStart) }}</b>
                  <span>{{ monthShort(holiday.date) }}</span>
                </div>
                <div>
                  <strong>{{ holiday.name }}</strong>
                  <span>{{ formatWeekday(holiday.date) }} · {{ holiday.isTentative ? kindWords.tentative : kindWords.holiday }}</span>
                </div>
              </div>
            } @empty {
              @if (isUpcomingLoading()) {
                <app-list-skeleton />
              } @else if (hasUpcomingFailed()) {
                <p class="attendance-off" role="alert">The holiday calendar didn't load. Refresh the page to try again.</p>
              } @else {
                <p class="attendance-off">No more holidays on the calendar yet.</p>
              }
            }
          </section>
          <section class="card holiday-policy">
            <div class="policy-icon"><app-icon name="palm" /></div>
            <h3>Holiday policy</h3>
            <p>If a public holiday falls on your rest day, a replacement day will be scheduled.</p>
            <a class="text-link" [href]="company.policiesUrl">Read policy <app-icon name="arrow" [size]="15" /></a>
          </section>
        </aside>
      </div>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CalendarPage {
  private readonly api = inject(HolidaysApi);
  private readonly session = inject(Session);

  // Set from route data on the HOD's and the super admin's calendars.
  readonly showsTeamLeave = input(false);
  readonly scope = input<ViewScope>('team');

  protected readonly today = maldivesToday();
  protected readonly month = signal(monthOf(this.today));
  protected readonly previous = computed(() => addMonths(this.month(), -1));
  protected readonly next = computed(() => addMonths(this.month(), 1));
  private readonly monthStart = computed(() => `${this.month()}-01`);
  private readonly monthEnd = computed(() => addDays(`${this.next()}-01`, -1));

  private readonly shownYear = computed(() => String(yearOf(this.month())));
  private readonly holidays = this.api.forYear(this.shownYear);
  private readonly events = this.api.eventsForYear(this.shownYear);
  private readonly thisYearHolidays = this.api.forYear(() => String(yearOf(this.today)));
  private readonly nextYearHolidays = this.api.forYear(() => String(yearOf(this.today) + 1));
  private readonly teamLeave = inject(TeamApi).leaveRequests({
    isEnabled: () => this.showsTeamLeave() && (this.scope() === 'company' ? this.session.isSuperAdmin() : this.session.isManager()),
    scope: this.scope,
  });

  // Holidays, then events, then leave, so a day's chips keep that order.
  private readonly items = computed(() => [
    ...valueOr(this.holidays, []).map(({ date, name, isTentative }): CalendarItem => ({ from: date, to: date, text: name, kind: isTentative ? 'tentative' : 'holiday' })),
    ...valueOr(this.events, []).map(({ date, name }): CalendarItem => ({ from: date, to: date, text: name, kind: 'event' })),
    ...valueOr(this.teamLeave, [])
      .filter(({ status }) => status === 'approved' || status === 'pending')
      .map(({ from, to, employeeName, employeeId, status }): CalendarItem => ({ from, to, text: employeeName ?? employeeId, kind: status === 'pending' ? 'pending' : 'leave' })),
  ]);

  protected readonly cells = computed<CalendarCell[]>(() => {
    const first = this.monthStart();
    const last = this.monthEnd();
    const start = addDays(first, -weekdayOf(first));
    const end = addDays(last, DAYS_PER_WEEK - 1 - weekdayOf(last));
    return datesBetween(start, end).map((date) => ({
      date,
      isInMonth: date >= first && date <= last,
      labels: this.items()
        .filter(({ from, to, kind }) => from <= date && to >= date && !(isLeave(kind) && WEEKDAYS_OFF.has(weekdayOf(date))))
        .map(({ text, kind }) => ({ text, kind, title: `${text}, ${KIND_WORDS[kind].toLowerCase()}` })),
    }));
  });

  // Phones only have room for a dot per chip, so the month is also listed under the grid, in words.
  protected readonly agenda = computed(() =>
    this.items()
      .filter(({ from, to }) => from <= this.monthEnd() && to >= this.monthStart())
      .sort((first, second) => first.from.localeCompare(second.from))
      .map((item) => ({
        ...item,
        day: item.from.slice(DAY_OF_MONTH_START),
        month: monthShort(item.from),
        when: item.from === item.to ? formatWeekday(item.from) : `${formatShortDate(item.from)} to ${formatShortDate(item.to)}`,
        note: KIND_WORDS[item.kind],
      })),
  );

  protected readonly isMonthLoading = computed(() => this.holidays.isLoading() || this.events.isLoading() || this.teamLeave.isLoading());
  protected readonly hasMonthFailed = computed(() => !!this.holidays.error() || !!this.events.error() || !!this.teamLeave.error());

  protected readonly upcoming = computed(() =>
    [...valueOr(this.thisYearHolidays, []), ...valueOr(this.nextYearHolidays, [])]
      .filter(({ date }) => date >= this.today)
      .sort((first, second) => first.date.localeCompare(second.date))
      .slice(0, UPCOMING_COUNT),
  );

  protected readonly hasUpcomingFailed = computed(() => !!this.thisYearHolidays.error() || !!this.nextYearHolidays.error());
  protected readonly isUpcomingLoading = computed(() => this.thisYearHolidays.isLoading() && this.upcoming().length === 0);

  protected readonly company = COMPANY;
  protected readonly weekdays = WEEKDAYS;
  protected readonly kindWords = KIND_WORDS;
  protected readonly dayStart = DAY_OF_MONTH_START;
  protected readonly monthShort = monthShort;
  protected readonly formatMonth = formatMonth;
  protected readonly formatWeekday = formatWeekday;
  protected readonly formatShortDate = formatShortDate;
  protected readonly dayOfMonth = dayOfMonth;
}
