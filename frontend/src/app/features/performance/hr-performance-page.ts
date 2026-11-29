import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Session } from '../../core/session';
import { Avatar } from '../../shared/ui/avatar';
import { ConfirmButton } from '../../shared/ui/confirm-button';
import { ListSkeleton } from '../../shared/ui/list-skeleton';
import { formatFullDate, formatShortDate } from '../../shared/utils/date-time';
import { valueOr } from '../../shared/utils/resource';
import { CycleForm } from './forms/cycle-form';
import { PlanDecisionForm } from './forms/plan-decision-form';
import { Dialog } from '../../shared/ui/dialog';
import { HrPerformanceRow, Appraisal } from '../../models/performance';
import { StatusPill, Tone } from '../../shared/ui/status-pill';
import { OUTCOMES, PerformanceApi, PLAN_STATUS, RATINGS } from './performance-api';

// Where a plan stands, as a status: amber while it's HR's turn, as on the HOD's page.
const PLAN_TONE: Record<keyof typeof PLAN_STATUS, Tone> = { draft: 'neutral', submitted: 'neutral', 'hod-approved': 'late', approved: 'ok', rejected: 'danger' };
const OUTCOME_TONE: Record<keyof typeof OUTCOMES, Tone> = { confirmed: 'ok', extended: 'late', 'not-confirmed': 'danger' };

// HR opens and closes appraisal cycles, follows how far the latest one has got, and sees every probation review.
@Component({
  selector: 'app-hr-performance-page',
  imports: [Avatar, ConfirmButton, CycleForm, Dialog, ListSkeleton, PlanDecisionForm, RouterLink, StatusPill],
  template: `
    <div class="page-view">
      <div class="page-title">
        <div>
          <h1>Performance</h1>
          <p>People write a plan, their HOD approves it, then you. HODs appraise their own people, and their promotion and increment recommendations show in the table.</p>
        </div>
      </div>
      @if (overview.error()) {
        <p class="attendance-off">Performance didn't load. Refresh the page to try again.</p>
      } @else if (overview.isLoading() && !data()) {
        <app-list-skeleton [count]="4" />
      } @else {
        <section class="card card-pad" data-testid="cycle-card">
          <div class="card-heading">
            <div><h2>{{ cycle()?.name ?? 'Open an appraisal cycle' }}</h2></div>
            @if (cycle() && !cycle()?.closedOn) {
              <app-confirm-button label="Close cycle" [question]="'Close ' + cycle()?.name + '? Appraisals not done stay undone.'" yes="Yes, close it" testId="close-cycle" (confirmed)="close()" />
            }
          </div>
          @if (cycle(); as current) {
            <p class="card-text" data-testid="cycle-progress">{{ done() }} of {{ rows().length }} appraised. {{ current.closedOn ? 'Closed on ' + formatFullDate(current.closedOn) + '. Open the next one when you’re ready.' : 'Due ' + formatFullDate(current.dueOn) + '.' }}</p>
          } @else {
            <p class="card-text">Opening one asks everyone with an HOD for their plan, and every HOD to approve and appraise it.</p>
          }
          @if (!cycle() || cycle()?.closedOn) {
            <app-cycle-form (opened)="overview.reload()" />
          }
          @if (closeFailed()) {
            <p class="row-error" role="alert">That didn't close. Try again in a moment.</p>
          }
        </section>
        <section class="card all-requests" data-testid="plans-for-hr">
          <div class="card-heading"><div><h2>Plans waiting for you</h2></div></div>
          @for (row of plansForHr(); track row.employeeId) {
            <div class="large-request plan-row" data-testid="plan-for-hr-row">
              <app-avatar [name]="row.fullName" />
              <div><strong>{{ row.fullName }}</strong><span>{{ row.department }}</span></div>
              <div><small>Approved by</small><strong>{{ row.form?.hodApprovedByName }}, {{ formatShortDate(row.form?.hodApprovedOn ?? '') }}</strong></div>
              <div class="request-actions labeled">
                <button type="button" class="approve" (click)="deciding.set(row)" data-testid="review-plan">Review plan</button>
              </div>
            </div>
          } @empty {
            <p class="attendance-off">No plans waiting for HR. They arrive here once an HOD approves one.</p>
          }
        </section>
        @if (rows().length) {
          <section class="card full-table">
            <div class="card-heading"><div><h2>Where each plan stands</h2></div></div>
            <div class="table-wrap">
              <table class="stacks">
                <thead><tr><th scope="col">NAME</th><th scope="col">HOD</th><th scope="col">PLAN</th><th scope="col">RATING</th><th scope="col">HOD RECOMMENDS</th><th scope="col">ACCEPTED</th></tr></thead>
                <tbody>
                  @for (row of rows(); track row.employeeId) {
                    <tr data-testid="hr-appraisal-row">
                      <td><a [routerLink]="['/hr/people', row.employeeId]" class="person-cell"><strong>{{ row.fullName }}</strong></a><span>{{ row.department }}</span></td>
                      <td data-label="HOD">{{ row.managerName }}</td>
                      <td data-label="Plan"><app-status-pill [tone]="planTone[row.form?.status ?? 'draft']">{{ planStatus[row.form?.status ?? 'draft'] }}</app-status-pill></td>
                      <td data-label="Rating">{{ row.appraisal ? row.appraisal.rating + ', ' + ratings[row.appraisal.rating] : 'Not yet' }}</td>
                      <td data-label="HOD recommends">{{ recommends(row.appraisal) }}</td>
                      <td data-label="Accepted">{{ acceptedOn(row.appraisal) }}</td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          </section>
        }
        <section class="card all-requests" data-testid="probation-reviews">
          <div class="card-heading"><div><h2>Probation reviews</h2></div></div>
          @for (review of data()?.probationReviews; track review.id) {
            <div class="large-request" data-testid="probation-review">
              <app-avatar [name]="review.employeeName ?? ''" />
              <div><strong>{{ review.employeeName }}</strong><span>by {{ review.reviewedByName }}, {{ formatShortDate(review.reviewedOn) }}</span></div>
              <div><small>Comments</small><strong>{{ review.comments }}</strong></div>
              <app-status-pill [tone]="outcomeTone[review.outcome]">{{ outcomes[review.outcome] }}{{ review.extendedTo ? ' to ' + formatShortDate(review.extendedTo) : '' }}</app-status-pill>
            </div>
          } @empty {
            <p class="attendance-off">No probation reviews yet. HODs review their people before probation ends.</p>
          }
        </section>
      }
    </div>

    <app-dialog heading="Their plan" [isOpen]="deciding() !== undefined" (isOpenChange)="$event || deciding.set(undefined)">
      @if (deciding(); as row) {
        <app-plan-decision-form [employeeId]="row.employeeId" [name]="row.fullName" [goals]="row.goals" [entries]="row.entries" step="hr" (decided)="decided()" />
      }
    </app-dialog>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HrPerformancePage {
  private readonly api = inject(PerformanceApi);
  private readonly session = inject(Session);
  protected readonly overview = this.api.hrOverview();
  protected readonly closeFailed = signal(false);
  protected readonly data = computed(() => valueOr(this.overview, undefined));
  protected readonly cycle = computed(() => this.data()?.cycles[0]);
  protected readonly rows = computed(() => this.data()?.people ?? []);
  protected readonly done = computed(() => this.rows().filter(({ appraisal }) => appraisal).length);
  protected readonly ratings = RATINGS;
  protected readonly outcomes = OUTCOMES;
  protected readonly formatFullDate = formatFullDate;
  protected readonly formatShortDate = formatShortDate;
  protected readonly planStatus = PLAN_STATUS;
  protected readonly planTone = PLAN_TONE;
  protected readonly outcomeTone = OUTCOME_TONE;
  protected readonly deciding = signal<HrPerformanceRow | undefined>(undefined);
  // Plans their HOD approved, for HR's step. Never HR's own: another HR person approves those.
  protected readonly plansForHr = computed(() => this.rows().filter(({ form, employeeId }) => form?.status === 'hod-approved' && employeeId !== this.myId()));
  private readonly myId = computed(() => this.session.user()?.id);
  protected readonly acceptedOn = (appraisal?: Appraisal) => (appraisal?.acceptedOn ? formatShortDate(appraisal.acceptedOn) : 'Not yet');
  // Every cell says something, so a phone never shows a heading with nothing under it.
  protected readonly recommends = (appraisal?: Appraisal) =>
    !appraisal
      ? 'Not yet'
      : [appraisal.recommendsPromotion ? 'Promotion' : '', appraisal.incrementPercent ? `${appraisal.incrementPercent}% increment` : ''].filter(Boolean).join(', ') || 'None';

  protected decided() {
    this.deciding.set(undefined);
    this.overview.reload();
  }

  protected async close() {
    const cycle = this.cycle();
    if (!cycle) {
      return;
    }
    this.closeFailed.set(false);
    try {
      await this.api.closeCycle(cycle.id);
      this.overview.reload();
    } catch (error) {
      console.error('Closing a cycle failed', error);
      this.closeFailed.set(true);
    }
  }
}
