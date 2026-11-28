import { NgOptimizedImage } from '@angular/common';
import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { COMPANY } from '../../core/config';

// Opro's logo: the mark with the name beside it, or the mark alone where there's no room.
@Component({
  selector: 'app-logo',
  imports: [NgOptimizedImage],
  template: `
    <span class="logo-wrap" data-testid="logo">
      @if (isCompact()) {
        <img class="logo-image" ngSrc="opro-mark.png" width="178" height="192" [alt]="company.name" />
      } @else {
        <img class="logo-image" ngSrc="opro-logo.png" width="513" height="160" [alt]="company.name" priority />
      }
    </span>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Logo {
  readonly isCompact = input(false);
  protected readonly company = COMPANY;
}
