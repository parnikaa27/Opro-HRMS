import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { COMPANY } from '../../core/config';

@Component({
  selector: 'app-welcome-banner',
  template: `
    <section class="welcome">
      <div>
        <p>{{ dateLabel() }}</p>
        <h1 data-testid="greeting">{{ heading() }}</h1>
        <span data-testid="welcome-line">{{ line() }}</span>
      </div>
      <div class="welcome-art" aria-hidden="true"><span>{{ coordinates }}</span></div>
    </section>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WelcomeBanner {
  protected readonly coordinates = COMPANY.coordinates;
  readonly dateLabel = input.required<string>();
  readonly heading = input.required<string>();
  readonly line = input.required<string>();
}
