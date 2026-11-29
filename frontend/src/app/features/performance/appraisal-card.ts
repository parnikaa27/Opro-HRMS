import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { Appraisal } from '../../models/performance';
import { formatFullDate } from '../../shared/utils/date-time';
import { RATINGS } from './performance-api';

// One appraisal on the person's own Performance page: the rating in words first, the HOD's comments, each goal, and
// the button to accept it until they have.
@Component({
  selector: 'app-appraisal-card',
  template: `
    <section class="card card-pad" [class.needs-you]="!appraisal().acceptedOn" data-testid="my-appraisal">
      <div class="card-heading">
        <div><h2>{{ appraisal().cycleName }}: {{ ratings[appraisal().rating] }}, {{ appraisal().rating }} out of 5</h2></div>
        @if (appraisal().acceptedOn; as acceptedOn) {
          <span class="card-note">Accepted on {{ formatFullDate(acceptedOn) }}</span>
        } @else {
          <button type="button" class="primary-button compact" [disabled]="isBusy()" (click)="accepted.emit()" data-testid="accept-rating">Accept my rating</button>
        }
      </div>
      @if (!appraisal().acceptedOn) {
        <p class="card-note" data-testid="accept-needed">Read it, then accept your rating. That's how your appraisal is finished.</p>
      }
      <p class="card-text">“{{ appraisal().comments }}” {{ appraisal().appraisedByName }}, {{ formatFullDate(appraisal().appraisedOn) }}</p>
      @for (goal of appraisal().goals; track goal.id) {
        <div class="goal-line">
          <strong>{{ goal.title }}</strong>
          <span>{{ ratings[goal.rating ?? 0] }} ({{ goal.rating }} of 5){{ goal.comment ? ' · ' + goal.comment : '' }}</span>
        </div>
      }
      @if (appraisal().selfReviewComment; as comment) {
        <p class="card-text" data-testid="self-review-comment-shown">On your plan: “{{ comment }}”</p>
      }
      @if (hasFailed()) {
        <p class="row-error" role="alert">That didn't save. Try again in a moment.</p>
      }
    </section>
  `,
  host: { class: 'contents' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AppraisalCard {
  readonly appraisal = input.required<Appraisal>();
  readonly isBusy = input(false);
  readonly hasFailed = input(false);
  readonly accepted = output();

  protected readonly ratings = RATINGS;
  protected readonly formatFullDate = formatFullDate;
}
