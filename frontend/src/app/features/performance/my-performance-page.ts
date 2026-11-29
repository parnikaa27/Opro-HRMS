import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Session } from '../../core/session';
import { Appraisal } from '../../models/performance';
import { Dialog } from '../../shared/ui/dialog';
import { ListSkeleton } from '../../shared/ui/list-skeleton';
import { ModalHeading } from '../../shared/ui/modal-heading';
import { StatusPill, Tone } from '../../shared/ui/status-pill';
import { formatFullDate, formatShortDate } from '../../shared/utils/date-time';
import { serverReason } from '../../shared/utils/form-submit';
import { valueOr } from '../../shared/utils/resource';
import { plural } from '../../shared/utils/text';
import { DecisionState } from '../team/decision-state';
import { AppraisalCard } from './appraisal-card';
import { EntriesForm } from './forms/entries-form';
import { GoalsForm } from './forms/goals-form';
import { OUTCOMES, PerformanceApi, PLAN_STATUS } from './performance-api';
import { entriesIn, SectionKey, sectionInfo, SECTIONS } from './plan-sections';
import { PlanView } from './plan-view';

const STATUS_TONE: Record<string, Tone> = { approved: 'ok', rejected: 'danger', draft: 'neutral' };
const FULL_WEIGHT = 100;
const SEND_FAILED = "That didn't send. Try again in a moment.";

// Your plan for the open cycle in five numbered sections, each opened on its own, sent to your HOD in one go. Then your
// appraisals to accept, and any probation review.
@Component({
  selector: 'app-my-performance-page',
  imports: [AppraisalCard, Dialog, EntriesForm, GoalsForm, ListSkeleton, ModalHeading, PlanView, StatusPill],
  template: `
    <div class="page-view">
      <div class="page-title">
        <div>
          <h1>Performance</h1>
          <p>{{ intro() }}</p>
        </div>
      </div>
      @if (mine.error()) {
        <p class="attendance-off">Your performance didn't load. Refresh the page to try again.</p>
      } @else if (mine.isLoading() && !performance()) {
        <app-list-skeleton [count]="3" />
      } @else {
        @for (appraisal of currentAppraisals(); track appraisal.id) {
          <app-appraisal-card [appraisal]="appraisal" [isBusy]="decisions.isBusy(appraisal.id)" [hasFailed]="decisions.failedId() === appraisal.id" (accepted)="accept(appraisal)" />
        }
        @if (performance()?.cycle && !hasHod()) {
          <section class="card card-pad">
            <p class="attendance-off" data-testid="no-hod">{{ performance()?.cycle?.name }} is for people with an HOD. You don't have one, so there's no plan for you to write.</p>
          </section>
        } @else if (performance()?.cycle; as cycle) {
          <section class="card card-pad plan-status" data-testid="plan-status">
            <div class="card-heading">
              <div><h2>Your plan for {{ cycle.name }}</h2></div>
              <app-status-pill [tone]="statusTone()" data-testid="plan-status-pill">{{ statusText() }}</app-status-pill>
            </div>
            <p class="card-text" data-testid="plan-next">{{ nextStep() }}</p>
            @if (form()?.status === 'rejected' && form()?.note) {
              <p class="card-note" data-testid="plan-note-shown">{{ form()?.decidedByName }} sent it back: “{{ form()?.note }}”</p>
            }
            @if (canEdit()) {
              <div class="plan-send">
                <button type="button" class="primary-button" [disabled]="!hasGoals() || isSending()" (click)="send()" data-testid="send-plan">Send to my HOD</button>
                <small>{{ hasGoals() ? 'Once sent, it stays as it is unless it comes back to you.' : 'Add your goals first. The other sections can wait.' }}</small>
              </div>
            }
            @if (sendFailure()) {
              <p class="row-error" role="alert">{{ sendFailure() }}</p>
            }
          </section>

          <ol class="plan-sections" aria-label="Your plan">
            @for (section of sections; track section.key; let index = $index) {
              <li>
                <button type="button" class="plan-tile" (click)="opened.set(section.key)" [attr.data-testid]="'plan-tile-' + section.key">
                  <span class="plan-number" aria-hidden="true">{{ index + 1 }}</span>
                  <span class="plan-tile-text">
                    <strong>{{ section.title }}</strong>
                    <small>{{ section.ask }}</small>
                    <span class="plan-count" [class.is-empty]="isEmpty(section.key)" data-testid="plan-count">{{ countLine(section.key) }}</span>
                  </span>
                  <span class="plan-action">{{ actionFor(section.key) }}</span>
                </button>
              </li>
            }
          </ol>
        } @else {
          <section class="card card-pad">
            <p class="attendance-off">No appraisal cycle is open right now. HR opens one each year, and you'll be told.</p>
          </section>
        }
        @for (appraisal of pastAppraisals(); track appraisal.id) {
          <app-appraisal-card [appraisal]="appraisal" [isBusy]="decisions.isBusy(appraisal.id)" [hasFailed]="decisions.failedId() === appraisal.id" (accepted)="accept(appraisal)" />
        }
        @for (review of performance()?.probationReviews; track review.id) {
          <section class="card card-pad" data-testid="my-probation">
            <div class="card-heading"><div><h2>Probation: {{ outcomes[review.outcome] }}{{ review.extendedTo ? ' until ' + formatFullDate(review.extendedTo) : '' }}</h2></div></div>
            <p class="card-text">“{{ review.comments }}” {{ review.reviewedByName }}, {{ formatFullDate(review.reviewedOn) }}</p>
          </section>
        }
      }
    </div>

    <app-dialog [heading]="dialogHeading()" [isOpen]="opened() !== undefined" (isOpenChange)="$event || opened.set(undefined)">
      @if (opened(); as key) {
        @if (!canEdit()) {
          <app-modal-heading [heading]="dialogHeading()" [intro]="sectionAsk()" />
          <app-plan-view [goals]="performance()?.goals ?? []" [entries]="performance()?.entries ?? []" [only]="key" />
          <div class="modal-actions"><button type="button" class="secondary-button" (click)="opened.set(undefined)">Close</button></div>
        } @else if (key === 'goals') {
          <app-goals-form [goals]="performance()?.goals ?? []" (saved)="saved()" (cancelled)="opened.set(undefined)" />
        } @else {
          <app-entries-form [section]="key" [entries]="performance()?.entries ?? []" (saved)="saved()" (cancelled)="opened.set(undefined)" />
        }
      }
    </app-dialog>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MyPerformancePage {
  private readonly api = inject(PerformanceApi);
  private readonly session = inject(Session);
  protected readonly mine = this.api.mine();
  // A plan goes to an HOD. Someone without one (a super admin) has nobody to send it to, and the server refuses it.
  protected readonly hasHod = computed(() => !!this.session.user()?.managerId);
  protected readonly intro = computed(() =>
    !this.hasHod() ? 'Your appraisals and probation reviews.' : this.canEdit() ? 'Your plan for the year has five parts. Open each one to add what fits, then send the whole plan to your HOD.' : 'Your plan for the year, your appraisals and any probation review.',
  );
  protected readonly performance = computed(() => valueOr(this.mine, undefined));
  protected readonly form = computed(() => this.performance()?.form);
  // This cycle's appraisal comes first, above the plan it rates, and stays there once accepted, as does any still to
  // accept. Accepted ones from earlier cycles follow the plan.
  private readonly isCurrent = ({ cycleId, acceptedOn }: Appraisal) => cycleId === this.performance()?.cycle?.id || !acceptedOn;
  protected readonly currentAppraisals = computed(() => (this.performance()?.appraisals ?? []).filter(this.isCurrent));
  protected readonly pastAppraisals = computed(() => (this.performance()?.appraisals ?? []).filter((appraisal) => !this.isCurrent(appraisal)));
  private readonly status = computed(() => this.form()?.status ?? 'draft');
  private readonly isAppraised = computed(() => this.performance()?.appraisals.some(({ cycleId }) => cycleId === this.performance()?.cycle?.id) ?? false);
  protected readonly canEdit = computed(() => ['draft', 'rejected'].includes(this.status()) && !this.isAppraised());
  protected readonly hasGoals = computed(() => (this.performance()?.goals.length ?? 0) > 0);
  protected readonly statusText = computed(() => (this.isAppraised() ? 'Appraised' : PLAN_STATUS[this.status()]));
  protected readonly statusTone = computed(() => (this.isAppraised() ? 'ok' : (STATUS_TONE[this.status()] ?? 'late')));
  // What happens next, in one line, so nobody has to work it out from the pill.
  protected readonly nextStep = computed(() => {
    const form = this.form();
    const due = this.performance()?.cycle?.dueOn;
    if (this.isAppraised()) {
      return 'Your HOD appraised you against this plan.';
    }
    switch (form?.status) {
      case 'submitted':
        return `Sent on ${formatShortDate(form.submittedOn ?? '')}. Your HOD approves it, then HR.`;
      case 'hod-approved':
        return `${form.hodApprovedByName} approved it on ${formatShortDate(form.hodApprovedOn ?? '')}. It's with HR now.`;
      case 'approved':
        // Plans approved before approvers were recorded have no name.
        return form.decidedByName
          ? `Approved by ${form.decidedByName}${form.decidedOn ? ` on ${formatShortDate(form.decidedOn)}` : ''}. Your HOD appraises you against it at the end of the cycle.`
          : 'Your HOD appraises you against it at the end of the cycle.';
      case 'rejected':
        return 'Change what was asked, then send it again.';
      default:
        return `Fill in each section, then send it to your HOD${due ? ` before ${formatFullDate(due)}` : ''}.`;
    }
  });
  protected readonly opened = signal<SectionKey | undefined>(undefined);
  protected readonly dialogHeading = computed(() => sectionInfo(this.opened() ?? 'goals').title);
  protected readonly sectionAsk = computed(() => sectionInfo(this.opened() ?? 'goals').ask);
  protected readonly isSending = signal(false);
  protected readonly sendFailure = signal<string | undefined>(undefined);
  protected readonly decisions = new DecisionState();
  protected readonly sections = SECTIONS;
  protected readonly outcomes = OUTCOMES;
  protected readonly formatFullDate = formatFullDate;

  protected isEmpty(key: SectionKey) {
    return entriesIn(key, this.performance()?.goals ?? [], this.performance()?.entries ?? []).length === 0;
  }

  protected countLine(key: SectionKey) {
    const performance = this.performance();
    const titles = entriesIn(key, performance?.goals ?? [], performance?.entries ?? []);
    if (!titles.length) {
      return 'Nothing added yet';
    }
    const weight = (performance?.goals ?? []).reduce((sum, { weight: each }) => sum + each, 0);
    return key === 'goals' && weight !== FULL_WEIGHT ? `${plural(titles.length, 'goal')}, weights at ${weight}%` : `${titles.length} added: ${titles.join(', ')}`;
  }

  protected actionFor(key: SectionKey) {
    if (!this.canEdit()) {
      return 'View';
    }
    return entriesIn(key, this.performance()?.goals ?? [], this.performance()?.entries ?? []).length ? 'Edit' : 'Add';
  }

  protected async send() {
    this.isSending.set(true);
    this.sendFailure.set(undefined);
    try {
      await this.api.submit();
      this.mine.reload();
    } catch (error) {
      console.error('Sending a plan failed', error);
      this.sendFailure.set(serverReason(error) ?? SEND_FAILED);
    } finally {
      this.isSending.set(false);
    }
  }

  protected accept({ id }: Appraisal) {
    return this.decisions.run(id, () => this.api.accept(id), () => this.mine.reload());
  }

  protected saved() {
    this.opened.set(undefined);
    this.mine.reload();
  }
}
