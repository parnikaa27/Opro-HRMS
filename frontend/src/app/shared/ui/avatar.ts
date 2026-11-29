import { NgOptimizedImage } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { initialsOf } from '../utils/initials';

@Component({
  selector: 'app-avatar',
  imports: [NgOptimizedImage],
  template: `
    @if (photoUrl(); as photo) {
      <img [ngSrc]="photo" width="96" height="120" alt="" />
    } @else {
      {{ initials() }}
    }
  `,
  host: {
    '[class]': 'classes()',
    'aria-hidden': 'true',
  },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Avatar {
  readonly name = input.required<string>();
  readonly isLarge = input(false);
  readonly photoUrl = input<string>();
  protected readonly initials = computed(() => initialsOf(this.name()));
  protected readonly classes = computed(() => (this.isLarge() ? 'avatar large' : 'avatar'));
}
