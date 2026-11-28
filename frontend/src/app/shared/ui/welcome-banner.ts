import { ChangeDetectionStrategy, Component, input } from '@angular/core';

// The top of each overview: the date, a greeting and one line about today.
@Component({
  selector: 'app-welcome-banner',
  template: `
    <header class="welcome">
      <p>{{ dateLabel() }}</p>
      <h1 data-testid="greeting">{{ heading() }}</h1>
      <span data-testid="welcome-line">{{ line() }}</span>
    </header>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WelcomeBanner {
  readonly dateLabel = input.required<string>();
  readonly heading = input.required<string>();
  readonly line = input.required<string>();
}
