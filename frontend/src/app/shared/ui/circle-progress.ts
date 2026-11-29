import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

const DEGREES_PER_PERCENT = 3.6;
const FULL = 100;

@Component({
  selector: 'app-circle-progress',
  template: `
    <div class="circle-progress" [style.--progress]="degrees()" role="img" [attr.aria-label]="label() + ' ' + sub()">
      <div>
        <strong>{{ label() }}</strong>
        <span>{{ sub() }}</span>
      </div>
    </div>
  `,
  host: { class: 'contents' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CircleProgress {
  readonly percent = input.required<number>();
  readonly label = input.required<string>();
  readonly sub = input.required<string>();

  protected readonly degrees = computed(() => `${Math.min(Math.max(this.percent(), 0), FULL) * DEGREES_PER_PERCENT}deg`);
}
