import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  selector: 'app-modal-heading',
  template: `
    <h2>{{ heading() }}</h2>
    <p class="modal-intro">{{ intro() }}</p>
  `,
  host: { class: 'contents' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ModalHeading {
  readonly heading = input.required<string>();
  readonly intro = input.required<string>();
}
