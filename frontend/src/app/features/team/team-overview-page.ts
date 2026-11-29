import { ChangeDetectionStrategy, Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { interval } from 'rxjs';
import { RouterLink } from '@angular/router';
import { WEEKEND_DAYS } from '../../core/config';
import { Session } from '../../core/session';
import { AttendanceStatus } from '../../models/attendance';
import { LeaveRequest } from '../../models/leave';
import { Avatar } from '../../shared/ui/avatar';
import { Dialog } from '../../shared/ui/dialog';
import { Icon } from '../../shared/ui/icon';
import { ListSkeleton } from '../../shared/ui/list-skeleton';
import { StatusPill } from '../../shared/ui/status-pill';
import { WelcomeBanner } from '../../shared/ui/welcome-banner';
import { statusToday } from '../../shared/utils/attendance-status';
import { downloadCsv } from '../../shared/utils/csv';
import { addDays, addMonths, datesBetween, formatBannerDate, formatClock, formatShortDate, maldivesHour, maldivesToday, monthOf, weekdayOf } from '../../shared/utils/date-time';
import { valueOr } from '../../shared/utils/resource';
import { plural } from '../../shared/utils/text';
import { summarise } from '../attendance/attendance-summary';
import { greetingFor } from '../dashboard/dashboard-page';
import { LeaveApi } from '../leave/leave-api';
import { describeDates, describeLength } from '../leave/leave-format';
import { DecisionState } from './decision-state';
import { DeclineForm } from './decline-form';
import { TeamApi, TeamMember } from './team-api';
import { visaAlertsFor } from './visa-alerts';
import { waitingForYou } from './waiting-for-you';
import { TeamOnboardingCard } from '../onboarding/team-onboarding-card';

const PREVIEW_COUNT = 3;
const TEAM_PREVIEW = 4;
// Team today says Live, so it asks again every minute.
const LIVE_MS = 60_000;
const PERCENT = 100;
const CHART_SECTIONS = 3;
const IN_OFFICE: readonly AttendanceStatus[] = ['present', 'late', 'half-day', 'incomplete'];
const OFF: readonly AttendanceStatus[] = ['weekend', 'holiday'];

const statusOf = (member: TeamMember): AttendanceStatus => member.today?.status ?? 'not-in-yet';
const ATTENTION: Record<AttendanceStatus, number> = { absent: 0, incomplete: 1, 'not-in-yet': 2, late: 3, 'half-day': 4, 'on-leave': 5, present: 6, holiday: 7, weekend: 8 };

@Component({
  selector: 'app-team-overview-page',
  imports: [Avatar, DeclineForm, Dialog, Icon, ListSkeleton, RouterLink, StatusPill, TeamOnboardingCard, WelcomeBanner],
  template: `
    <app-welcome-banner [dateLabel]="dateLabel" [heading]="greeting + ', ' + firstName() + '.'" [line]="line()" />

    <!-- Figures the server never sent would only be zeros, so the strip stays away when the team didn't load. -->
    @if (!hasTeamFailed()) {
      <div class="manager-stats" [class.is-loading]="isTeamLoading()" [attr.aria-busy]="isTeamLoading()">
        <div class="stat-card">
          <div>
            <span>Team members</span>
            <strong data-testid="stat-members">{{ members().length }}</strong>
            <small>{{ teamNote() }}</small>
          </div>
        </div>
        <div class="stat-card">
          <div>
            <span>Pending requests</span>
            <strong data-testid="stat-pending">{{ pendingCount() }}</strong>
            <small data-testid="pending-kinds">{{ pendingCount() ? pendingKinds() : 'All caught up' }}</small>
          </div>
        </div>
        <div class="stat-card">
          <div>
            <span>Attendance this month</span>
            <strong data-testid="stat-attendance">{{ thisMonthPercent() }}%</strong>
            <small>{{ changeLabel() }}</small>
          </div>
        </div>
        <div class="stat-card">
          <div>
            <span>Out of office</span>
            <strong data-testid="stat-away">{{ awayCount() }}</strong>
            <small>Today</small>
          </div>
        </div>
      </div>
    }

    <div class="manager-grid">
      <section class="card requests-section">
        <div class="card-heading">
          <div>
            <h2>Leave requests</h2>
          </div>
          <a routerLink="/team/approvals" class="text-link">View all <app-icon name="arrow" [size]="15" /></a>
        </div>
        <div class="request-list">
          @for (request of preview(); track request.id) {
            <div class="request-item" data-testid="pending-leave">
              <app-avatar [name]="request.employeeName ?? ''" />
              <div class="request-person">
                <strong>{{ request.employeeName }}</strong>
                <span>{{ typeName(request.type) }} · {{ request.reason }}</span>
              </div>
              <div class="request-dates">
                <strong>{{ describeDates(request) }}</strong>
                <span>{{ describeLength(request) }}</span>
              </div>
              <div class="request-actions">
                <button type="button" class="decline" title="Decline" [attr.aria-label]="'Decline ' + request.employeeName + '’s request'" [disabled]="decisions.isBusy(request.id)" (click)="declining.set(request)" data-testid="reject"><app-icon name="x" [size]="17" /></button>
                <button type="button" class="approve" title="Approve" [attr.aria-label]="'Approve ' + request.employeeName + '’s request'" [disabled]="decisions.isBusy(request.id)" [attr.aria-busy]="decisions.isBusy(request.id)" (click)="approve(request)" data-testid="approve"><app-icon name="check" [size]="17" /></button>
              </div>
            </div>
            @if (decisions.failedId() === request.id) {
              <p class="row-error" role="alert">That didn't save. Try again in a moment.</p>
            }
          } @empty {
            @if (isLeaveLoading()) {
              <app-list-skeleton />
            } @else if (hasLeaveFailed()) {
              <p class="attendance-off" role="alert">Requests didn't load. Refresh the page to try again.</p>
            } @else {
              <p class="attendance-off">Nothing waiting for you.</p>
            }
          }
        </div>
      </section>

      <section class="card team-section">
        <div class="card-heading">
          <div>
            <h2>Team today</h2>
          </div>
          <span class="live-dot"><i></i> Live</span>
        </div>
        <div class="team-list">
          @for (member of teamPreview(); track member.id) {
            <div data-testid="team-member">
              <app-avatar [name]="member.fullName" />
              <div>
                <strong>{{ member.fullName }}</strong>
                <span>{{ member.designation }}</span>
              </div>
              <div class="team-status">
                <app-status-pill [tone]="info(member).tone">{{ info(member).label }}</app-status-pill>
                <small>{{ timeNote(member) }}</small>
              </div>
            </div>
          } @empty {
            @if (isTeamLoading()) {
              <app-list-skeleton />
            } @else if (hasTeamFailed()) {
              <p class="attendance-off" role="alert">Your team didn't load. Refresh the page to try again.</p>
            } @else {
              <p class="attendance-off">Nobody reports to you yet.</p>
            }
          }
        </div>
        <a routerLink="/team/people" class="secondary-button">View all team members</a>
      </section>
    </div>

    <div class="manager-grid bottom">
      <section class="card team-attendance">
        <div class="card-heading">
          <div>
            <h2>Attendance overview</h2>
          </div>
          <button type="button" class="download-button" (click)="exportReport()" data-testid="export-report"><app-icon name="download" [size]="16" /> Export report</button>
        </div>
        <div class="chart-area" role="img" [attr.aria-label]="'Daily attendance this month, averaging ' + thisMonthPercent() + '%'">
          @for (bar of bars(); track bar.date) {
            <i [style.height.%]="bar.isFuture ? 4 : bar.percent" [class.today]="bar.date === today" [class.future]="bar.isFuture" [attr.data-tip]="formatShortDate(bar.date) + (bar.isFuture ? '' : ': ' + bar.percent + '%')"></i>
          }
        </div>
        <div class="chart-labels" aria-hidden="true" [style.--bars]="bars().length">
          @for (label of chartLabels(); track label.index) {
            <span [style.grid-column]="label.index + 1">{{ label.text }}</span>
          }
        </div>
      </section>

      <section class="card visa-alerts">
        <div class="card-heading">
          <div>
            <h2>Visa alerts</h2>
          </div>
          @if (visaAlerts().length) {
            <span class="alert-count">{{ visaAlerts().length }}</span>
          }
        </div>
        @for (alert of visaAlerts(); track alert.id) {
          <a class="visa-alert" [routerLink]="['/team', alert.employeeId]" data-testid="visa-alert">
            <app-avatar [name]="alert.name" />
            <div>
              <strong>{{ alert.name }}</strong>
              <span>{{ alert.detail }}</span>
            </div>
            <b [class.expiring]="alert.daysLeft >= 0">{{ alert.days }}</b>
          </a>
        } @empty {
          @if (isTeamLoading()) {
            <app-list-skeleton />
          } @else if (hasTeamFailed()) {
            <p class="attendance-off" role="alert">Your team didn't load. Refresh the page to try again.</p>
          } @else {
            <p class="attendance-off">No visas or passports need attention.</p>
          }
        }
      </section>
    </div>

    <app-team-onboarding-card />

    <app-dialog heading="Decline request" [isOpen]="declining() !== undefined" (isOpenChange)="$event || declining.set(undefined)">
      @if (declining(); as request) {
        <app-decline-form [name]="request.employeeName ?? ''" [summary]="typeName(request.type) + ', ' + describeDates(request)" (declined)="decline(request, $event)" (cancelled)="declining.set(undefined)" />
      }
    </app-dialog>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TeamOverviewPage {
  private readonly session = inject(Session);
  private readonly api = inject(TeamApi);
  protected readonly today = maldivesToday();

  private readonly team = this.api.members();
  private readonly tick = toSignal(interval(LIVE_MS));
  private readonly waiting = waitingForYou();
  private readonly pendingLeave = this.waiting.leave;
  private readonly thisMonth = this.api.attendance(() => monthOf(this.today));
  private readonly lastMonth = this.api.attendance(() => addMonths(monthOf(this.today), -1));
  private readonly types = inject(LeaveApi).types();
  protected readonly decisions = new DecisionState();
  protected readonly declining = signal<LeaveRequest | undefined>(undefined);

  protected readonly greeting = greetingFor(maldivesHour());
  protected readonly dateLabel = formatBannerDate(this.today);
  protected readonly firstName = computed(() => this.session.user()?.fullName.split(' ')[0] ?? '');

  // While the first answer is on its way the page shows placeholders, never "nobody" or a row of zeros.
  protected readonly isTeamLoading = computed(() => this.team.isLoading() && valueOr(this.team, []).length === 0);
  protected readonly hasTeamFailed = computed(() => !!this.team.error());
  protected readonly hasLeaveFailed = computed(() => !!this.pendingLeave.error());
  protected readonly isLeaveLoading = computed(() => this.pendingLeave.isLoading() && valueOr(this.pendingLeave, []).length === 0);

  protected readonly members = computed(() => [...valueOr(this.team, [])].sort((first, second) => first.fullName.localeCompare(second.fullName)));
  protected readonly checkedIn = computed(() => this.members().filter((member) => IN_OFFICE.includes(statusOf(member))).length);
  // What the greeting doesn't say: who came in late and who isn't in yet.
  protected readonly teamNote = computed(() => {
    const count = (statuses: readonly AttendanceStatus[]) => this.members().filter((member) => statuses.includes(statusOf(member))).length;
    const late = count(['late']);
    const notIn = count(['not-in-yet', 'absent']);
    return [late && `${late} late`, notIn && `${notIn} not in yet`].filter(Boolean).join(', ') || 'Everyone’s on time';
  });
  protected readonly awayCount = computed(() => this.members().filter((member) => statusOf(member) === 'on-leave').length);
  protected readonly line = computed(() => {
    if (this.isTeamLoading()) {
      return 'Checking who’s in today.';
    }
    if (this.hasTeamFailed()) {
      return 'Your team didn’t load. Refresh the page to try again.';
    }
    const total = this.members().length;
    if (total > 0 && this.members().every((member) => OFF.includes(statusOf(member)))) {
      return 'Nobody’s expected in today.';
    }
    return `${this.checkedIn()} of ${plural(total, 'person', 'people')} on your team ${this.checkedIn() === 1 ? 'is' : 'are'} checked in.`;
  });

  // Leave the HOD has already passed on to HR isn't theirs to approve again.
  private readonly leaveWaiting = computed(() => [...this.waiting.openLeave()].sort((first, second) => first.appliedOn.localeCompare(second.appliedOn)));
  protected readonly preview = computed(() => this.leaveWaiting().slice(0, PREVIEW_COUNT));
  protected readonly pendingCount = this.waiting.count;
  protected readonly pendingKinds = this.waiting.summary;
  // Who needs a look comes first: not in, missing a punch, late. Then everyone else by name.
  protected readonly teamPreview = computed(() =>
    [...this.members()].sort((first, second) => ATTENTION[statusOf(first)] - ATTENTION[statusOf(second)] || first.fullName.localeCompare(second.fullName)).slice(0, TEAM_PREVIEW),
  );

  protected readonly thisMonthPercent = computed(
    () => summarise(valueOr(this.thisMonth, []).filter(({ date }) => date <= this.today)).attendancePercent,
  );
  protected readonly changeLabel = computed(() => {
    const change = this.thisMonthPercent() - summarise(valueOr(this.lastMonth, [])).attendancePercent;
    return change === 0 ? 'Same as last month' : `${plural(Math.abs(change), 'point')} ${change > 0 ? 'up' : 'down'} on last month`;
  });

  // Every working day of the month, so the labels line up. Days still to come are faint placeholders.
  protected readonly bars = computed(() => {
    const total = this.members().length;
    const month = monthOf(this.today);
    const days = valueOr(this.thisMonth, []);
    const holidays = new Set(days.filter(({ status }) => status === 'holiday').map(({ date }) => date));
    const workdays = datesBetween(`${month}-01`, addDays(`${addMonths(month, 1)}-01`, -1)).filter((date) => !WEEKEND_DAYS.includes(weekdayOf(date)) && !holidays.has(date));
    return workdays.map((date) => {
      const present = days.filter((day) => day.date === date && IN_OFFICE.includes(day.status)).length;
      return { date, present, isFuture: date > this.today, percent: total > 0 && date <= this.today ? Math.round((present / total) * PERCENT) : 0 };
    });
  });
  // Each label sits under its own bar: the first, every third of the month, and the last.
  protected readonly chartLabels = computed(() => {
    const bars = this.bars();
    const step = Math.floor(bars.length / CHART_SECTIONS);
    const indexes = bars.length ? new Set([...Array.from({ length: CHART_SECTIONS }, (_, section) => section * step), bars.length - 1]) : [];
    return [...indexes].map((index) => ({ index, text: formatShortDate(bars[index].date) }));
  });

  protected readonly visaAlerts = computed(() => visaAlertsFor(this.members(), this.today));

  protected readonly info = (member: TeamMember) => statusToday(member.today);
  protected readonly timeNote = ({ today }: TeamMember) => {
    if (today?.status === 'on-leave') {
      return 'All day';
    }
    const first = today?.punches[0];
    return first ? formatClock(first.at) : '';
  };
  protected readonly typeName = (code: string) => valueOr(this.types, []).find((type) => type.code === code)?.name ?? code;
  protected readonly describeDates = describeDates;
  protected readonly describeLength = describeLength;
  protected readonly formatShortDate = formatShortDate;

  constructor() {
    effect(() => {
      if (this.tick() !== undefined) {
        untracked(() => this.team.reload());
      }
    });
  }

  protected approve({ id }: LeaveRequest) {
    return this.decisions.run(id, () => this.api.decideLeave(id, { decision: 'approved' }), () => this.pendingLeave.reload());
  }

  protected decline({ id }: LeaveRequest, note: string) {
    this.declining.set(undefined);
    return this.decisions.run(id, () => this.api.decideLeave(id, { decision: 'rejected', note }), () => this.pendingLeave.reload());
  }

  protected exportReport() {
    downloadCsv(`team-attendance-${monthOf(this.today)}.csv`, [
      ['Date', 'People in', 'Team size', 'Attendance %'],
      ...this.bars()
        .filter(({ isFuture }) => !isFuture)
        .map(({ date, present, percent }) => [date, present, this.members().length, percent]),
    ]);
  }
}
