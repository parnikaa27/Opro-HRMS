import { ChangeDetectionStrategy, Component, input } from '@angular/core';

// The mark is an atoll seen from above: a ring of reef with one channel in, and an island sitting in it.
@Component({
  selector: 'app-logo',
  template: `
    <div class="logo-wrap" data-testid="logo">
      <svg class="logo-mark" viewBox="0 0 32 32" aria-hidden="true">
        <circle class="logo-reef" cx="16" cy="16" r="10.5" pathLength="100" />
        <circle class="logo-isle" cx="23.4" cy="8.6" r="2.6" />
      </svg>
      @if (!isCompact()) {
        <span class="logo-word">opro</span>
      }
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Logo {
  readonly isCompact = input(false);
}
