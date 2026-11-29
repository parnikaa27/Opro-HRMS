import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { CorrectionRequest } from '../../models/attendance';
import { Icon } from '../../shared/ui/icon';
import { StatusPill, Tone } from '../../shared/ui/status-pill';
import { isWaitingForHr } from '../../shared/utils/approval-step';
import { formatShortDate, formatTimeOfDay } from '../../shared/utils/date-time';

const STATUS: Record<CorrectionRequest['status'], { label: string; tone: Tone }> = {
  pending: { label: 'Pending', tone: 'late' },
  approved: { label: 'Fixed', tone: 'ok' },
  rejected: { label: 'Declined', tone: 'danger' },
};

import { fixCategoryLabel } from './fix-categories';
import { ListSkeleton } from '../../shared/ui/list-skeleton';

@Component({
  selector: 'app-correction-list',
  imports: [Icon, ListSkeleton, StatusPill],
  template: `
    <section class="card request-history">
      <div class="card-heading">
        <div>
          <h2>Fixes you asked for</h2>
        </div>
      </div>
      @for (item of sorted(); track item.id) {
        <div class="history-row" data-testid="correction">
          <div class="leave-type-icon"><app-icon name="fingerprint" [size]="18" /></div>
          <div>
            <strong>Punch {{ item.kind === 'missed-in' ? 'in' : 'out' }} at {{ formatTimeOfDay(item.requestedTime) }}</strong>
            <span>{{ formatShortDate(item.date) }} · {{ categoryLabel(item.category) }}@if (item.reason) { · {{ item.reason }}}@if (item.decisionNote) { · “{{ item.decisionNote }}”}</span>
          </div>
          <span></span>
          <app-status-pill [tone]="status[item.status].tone">{{ isWaitingForHr(item) ? 'Waiting for HR' : status[item.status].label }}</app-status-pill>
        </div>
      } @empty {
        @if (isLoading()) {
          <app-list-skeleton />
        } @else {
          <p class="attendance-off">No fixes requested. If you miss a punch, ask for a fix and it shows up here.</p>
        }
      }
    </section>
  `,
  host: { class: 'contents' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CorrectionList {
  readonly corrections = input.required<readonly CorrectionRequest[]>();
  // True while the first answer is on its way, so the card shows placeholders and not "no fixes".
  readonly isLoading = input(false);
  protected readonly sorted = computed(() => [...this.corrections()].sort((first, second) => second.date.localeCompare(first.date)));
  protected readonly status = STATUS;
  protected readonly isWaitingForHr = isWaitingForHr;
  protected readonly formatShortDate = formatShortDate;
  protected readonly formatTimeOfDay = formatTimeOfDay;
  protected readonly categoryLabel = fixCategoryLabel;
}
