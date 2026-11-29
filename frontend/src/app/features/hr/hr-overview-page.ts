import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Session } from '../../core/session';
import { AttendanceStatus } from '../../models/attendance';
import { Avatar } from '../../shared/ui/avatar';
import { Icon } from '../../shared/ui/icon';
import { ListSkeleton } from '../../shared/ui/list-skeleton';
import { WelcomeBanner } from '../../shared/ui/welcome-banner';
import { addDays, dayOfMonth, daysUntil, formatBannerDate, formatMonthLetters, formatWeekday, maldivesHour, maldivesToday, yearOf } from '../../shared/utils/date-time';
import { valueOr } from '../../shared/utils/resource';
import { plural } from '../../shared/utils/text';
import { greetingFor } from '../dashboard/dashboard-page';
import { HolidaysApi } from '../holidays/holidays-api';
import { visaAlertsFor } from '../team/visa-alerts';
import { DocumentsToCollect } from './documents-to-collect';
import { HrApi } from './hr-api';
import { inboxCount } from './inbox-count';
import { OnboardingProgressCard } from '../onboarding/onboarding-progress-card';

const PREVIEW = 4;
const CONFIRM_WINDOW_DAYS = 60;
const IN_OFFICE: readonly AttendanceStatus[] = ['present', 'late', 'half-day', 'incomplete'];

@Component({
  selector: 'app-hr-overview-page',
  imports: [Avatar, DocumentsToCollect, Icon, ListSkeleton, OnboardingProgressCard, RouterLink, WelcomeBanner],
  template: `
    <app-welcome-banner [dateLabel]="dateLabel" [heading]="greeting + ', ' + firstName() + '.'" [line]="line()" />

    <!-- Figures the server never sent would only be zeros, so the strip stays away when people didn't load. -->
    @if (!hasFailed()) {
      <div class="manager-stats" [class.is-loading]="isLoading()" [attr.aria-busy]="isLoading()">
        <a class="stat-card" routerLink="/hr/people">
          <div>
            <span>People</span>
            <strong data-testid="stat-people">{{ people().length }}</strong>
            <small>{{ inToday() }} in today</small>
          </div>
        </a>
        <a class="stat-card" routerLink="/hr/people">
          <div>
            <span>On leave today</span>
            <strong data-testid="stat-on-leave">{{ onLeave().length }}</strong>
            <small>Approved by their HODs</small>
          </div>
        </a>
        <a class="stat-card" routerLink="/hr/visas">
          <div>
            <span>Visas to act on</span>
            <strong data-testid="stat-visas">{{ visaAlerts().length }}</strong>
            <small>Expiring or expired</small>
          </div>
        </a>
        <a class="stat-card" routerLink="/hr/inbox">
          <div>
            <span>Inbox</span>
            <strong data-testid="stat-inbox">{{ inbox.count() }}</strong>
            <small>Waiting for you</small>
          </div>
        </a>
      </div>
    }

    <!-- Two short cards share the first cell, so neither leaves a tall empty space beside the visa alerts. -->
    <div class="manager-grid hr-grid">
      <div class="main-column">
        <section class="card requests-section">
          <div class="card-heading">
            <div>
              <h2>On leave today</h2>
            </div>
            <a routerLink="/hr/people" class="text-link">People <app-icon name="arrow" [size]="15" /></a>
          </div>
          <div class="request-list">
            @for (person of onLeave().slice(0, preview); track person.id) {
              <a class="request-item" [routerLink]="['/hr/people', person.id]" data-testid="on-leave">
                <app-avatar [name]="person.fullName" [photoUrl]="person.photoUrl" />
                <div class="request-person">
                  <strong>{{ person.fullName }}</strong>
                  <span>{{ person.designation }}</span>
                </div>
              </a>
            } @empty {
              @if (isLoading()) {
                <app-list-skeleton />
              } @else if (hasFailed()) {
                <p class="attendance-off" role="alert">People didn't load. Refresh the page to try again.</p>
              } @else {
                <p class="attendance-off">Nobody's on leave today.</p>
              }
            }
          </div>
        </section>
        <section class="card card-pad hr-confirm">
          <div class="card-heading">
            <div>
              <h2>Holiday dates to confirm</h2>
            </div>
            <a routerLink="/hr/calendar" class="text-link">Holiday calendar <app-icon name="arrow" [size]="15" /></a>
          </div>
          @for (holiday of toConfirm(); track holiday.id) {
            <div class="history-row" data-testid="to-confirm">
              <div class="date-box tentative">
                <b>{{ dayOfMonth(holiday.date) }}</b>
                <span>{{ formatMonthLetters(holiday.date) }}</span>
              </div>
              <div>
                <strong>{{ holiday.name }}</strong>
                <span>Tentatively {{ formatWeekday(holiday.date) }}</span>
              </div>
              <span>in {{ plural(daysUntil(holiday.date, today), 'day') }}</span>
              <span></span>
            </div>
          } @empty {
            @if (isCalendarLoading()) {
              <app-list-skeleton />
            } @else if (hasCalendarFailed()) {
              <p class="attendance-off" role="alert">The holiday calendar didn't load. Refresh the page to try again.</p>
            } @else {
              <p class="attendance-off">No tentative holidays in the next two months.</p>
            }
          }
        </section>
      </div>

      <section class="card visa-alerts">
        <div class="card-heading">
          <div>
            <h2>Visa alerts</h2>
          </div>
          @if (visaAlerts().length) {
            <span class="alert-count">{{ visaAlerts().length }}</span>
          }
        </div>
        @for (alert of visaAlerts().slice(0, preview); track alert.id) {
          <a class="visa-alert" [routerLink]="['/hr/people', alert.employeeId]" data-testid="visa-alert">
            <app-avatar [name]="alert.name" />
            <div>
              <strong>{{ alert.name }}</strong>
              <span>{{ alert.detail }}</span>
            </div>
            <b [class.expiring]="alert.daysLeft >= 0">{{ alert.days }}</b>
          </a>
        } @empty {
          @if (isLoading()) {
            <app-list-skeleton />
          } @else if (hasFailed()) {
            <p class="attendance-off" role="alert">People didn't load. Refresh the page to try again.</p>
          } @else {
            <p class="attendance-off">Every visa and passport is in date.</p>
          }
        }
        <a routerLink="/hr/visas" class="text-link">All visas <app-icon name="arrow" [size]="15" /></a>
      </section>
    </div>

    <app-onboarding-progress-card />
    <app-documents-to-collect />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HrOverviewPage {
  private readonly session = inject(Session);
  private readonly hr = inject(HrApi);
  private readonly holidaysApi = inject(HolidaysApi);
  protected readonly today = maldivesToday();

  private readonly everyone = this.hr.employees();
  private readonly thisYear = this.holidaysApi.forYear(() => String(yearOf(this.today)));
  private readonly nextYear = this.holidaysApi.forYear(() => String(yearOf(this.today) + 1));

  protected readonly greeting = greetingFor(maldivesHour());
  protected readonly dateLabel = formatBannerDate(this.today);
  protected readonly firstName = computed(() => this.session.user()?.fullName.split(' ')[0] ?? '');
  protected readonly preview = PREVIEW;

  protected readonly people = computed(() => valueOr(this.everyone, []));
  // While the first answer is on its way the page shows placeholders, never "nobody" or a row of zeros.
  protected readonly isLoading = computed(() => this.everyone.isLoading() && this.people().length === 0);
  protected readonly hasFailed = computed(() => !!this.everyone.error());
  protected readonly hasCalendarFailed = computed(() => !!this.thisYear.error() || !!this.nextYear.error());
  protected readonly isCalendarLoading = computed(() => this.thisYear.isLoading() && valueOr(this.thisYear, []).length === 0);
  protected readonly inToday = computed(() => this.people().filter(({ today }) => today && IN_OFFICE.includes(today.status)).length);
  // The line under the greeting names what needs HR most, rather than repeating the figures right under it.
  protected readonly line = computed(() => {
    if (this.isLoading()) {
      return 'Checking who’s in today.';
    }
    if (this.hasFailed()) {
      return 'People didn’t load. Refresh the page to try again.';
    }
    const [soonest] = this.visaAlerts();
    const waiting = this.inbox.count();
    const papers = soonest ? `${soonest.name}’s ${soonest.detail.charAt(0).toLowerCase()}${soonest.detail.slice(1)}` : '';
    const inbox = waiting ? `${plural(waiting, 'request')} ${waiting === 1 ? 'is' : 'are'} waiting in your inbox` : '';
    if (papers && inbox) {
      return `${papers}, and ${inbox}.`;
    }
    return papers || inbox ? `${papers || inbox}.` : 'Your inbox is empty, and every visa and passport is in date.';
  });
  protected readonly onLeave = computed(() => this.people().filter(({ today }) => today?.status === 'on-leave'));
  protected readonly inbox = inboxCount();
  protected readonly visaAlerts = computed(() => visaAlertsFor(this.people(), this.today));
  protected readonly toConfirm = computed(() => {
    const until = addDays(this.today, CONFIRM_WINDOW_DAYS);
    return [...valueOr(this.thisYear, []), ...valueOr(this.nextYear, [])]
      .filter(({ isTentative, date }) => isTentative && date >= this.today && date <= until)
      .sort((first, second) => first.date.localeCompare(second.date));
  });

  protected readonly dayOfMonth = dayOfMonth;
  protected readonly formatMonthLetters = formatMonthLetters;
  protected readonly formatWeekday = formatWeekday;
  protected readonly daysUntil = daysUntil;
  protected readonly plural = plural;
}
