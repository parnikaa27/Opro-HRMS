import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LeaveBalance } from '../../models/leave';
import { Icon } from '../../shared/ui/icon';
import { valueOr } from '../../shared/utils/resource';
import { inSentence, plural } from '../../shared/utils/text';
import { LeaveApi } from '../leave/leave-api';

const OTHER_TYPES = 2;
const available = ({ entitled, taken, pending }: LeaveBalance) => entitled - taken - pending;

@Component({
  selector: 'app-leave-balance-card',
  imports: [Icon, RouterLink],
  template: `
    <section class="card balance-card" [attr.aria-busy]="balances.isLoading()">
      <div class="card-heading">
        <div>
          <h2>Your time off</h2>
        </div>
        <a routerLink="/leave" class="text-link">All balances <app-icon name="arrow" [size]="15" /></a>
      </div>
      @if (balances.error()) {
        <p class="attendance-off">Your balance didn't load. Refresh the page to try again.</p>
      } @else if (!isLoading() && !headline()) {
        <p class="attendance-off">HR hasn't set up your leave yet.</p>
      } @else {
        <div class="leave-stats" [class.is-loading]="isLoading()">
          <div class="big-stat">
            <strong data-testid="days-available">{{ headlineDays() }}</strong>
            <span>{{ headlineLabel() }}</span>
          </div>
          <div class="mini-stats">
            @for (balance of others(); track balance.type) {
              <div>
                <span>{{ nameOf(balance.type) }}<b>{{ plural(available(balance), 'day') }}</b></span>
              </div>
            }
          </div>
        </div>
      }
      <a routerLink="/leave" [queryParams]="{ apply: 1 }" class="primary-button" data-testid="request-leave">
        <app-icon name="plus" [size]="17" /> Request leave
      </a>
    </section>
  `,
  host: { class: 'contents' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LeaveBalanceCard {
  private readonly api = inject(LeaveApi);
  protected readonly balances = this.api.balances();
  private readonly types = this.api.types();

  private readonly list = computed(() => valueOr(this.balances, []));
  protected readonly isLoading = computed(() => this.balances.isLoading() && this.list().length === 0);
  // Leave types can't be added together: nobody can take their sick days as a holiday. The first type (annual leave)
  // is the headline, and the next ones sit beside it.
  protected readonly headline = computed(() => this.list().at(0));
  protected readonly others = computed(() => this.list().slice(1, 1 + OTHER_TYPES));
  protected readonly headlineDays = computed(() => {
    const first = this.headline();
    return first ? available(first) : 0;
  });
  protected readonly headlineLabel = computed(() => {
    const first = this.headline();
    const days = this.headlineDays() === 1 ? 'day' : 'days';
    return first ? `${days} of ${inSentence(this.nameOf(first.type))} left` : 'days of leave left';
  });

  protected readonly nameOf = (code: string) => valueOr(this.types, []).find((type) => type.code === code)?.name ?? code;
  protected readonly available = available;
  protected readonly plural = plural;
}
