import { NgOptimizedImage } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { COMPANY } from '../../core/config';
import { Employee } from '../../models/employee';
import { formatFullDate } from '../../shared/utils/date-time';
import { initialsOf } from '../../shared/utils/initials';

interface IdCardRow {
  label: string;
  value: string;
  detail?: string;
}

// Both sides are sized in cqw, so the same markup prints at real ID card size (85.6 × 54 mm). On screen no text
// drops below --id-floor (11px), and a narrow card grows taller rather than cut anything off.
@Component({
  selector: 'app-id-card',
  imports: [NgOptimizedImage],
  template: `
    <div class="grid justify-items-start gap-5 @3xl:grid-cols-2 print:grid-cols-1 print:gap-6">
      <article class="id-side" aria-label="ID card front" data-testid="id-card-front">
        <header class="flex items-center justify-between border-b border-line bg-white px-[5cqw] py-[2.6cqw] text-[#222837]">
          <img ngSrc="opro-logo.png" width="513" height="160" [alt]="company.name" class="h-[7cqw] w-auto" />
          <span class="text-[length:max(var(--id-floor),2.6cqw)] font-semibold tracking-[0.12em] uppercase">Staff ID</span>
        </header>
        <div class="flex flex-1 items-center gap-[4.5cqw] px-[5cqw]">
          @if (employee().photoUrl; as photo) {
            <img [ngSrc]="photo" width="192" height="240" alt="" class="h-[24cqw] w-[19cqw] shrink-0 rounded-[2cqw] object-cover" data-testid="id-card-photo" />
          } @else {
            <span class="grid h-[24cqw] w-[19cqw] shrink-0 place-items-center rounded-[2cqw] bg-[#ecedf0] text-[6.5cqw] font-semibold text-[#4a5162]" aria-hidden="true">
              {{ initials() }}
            </span>
          }
          <div class="min-w-0">
            <p class="font-display text-[6.2cqw] leading-tight font-bold">{{ employee().fullName }}</p>
            <p class="mt-[0.8cqw] text-[length:max(var(--id-floor),3.4cqw)]">{{ employee().designation }}</p>
            <p class="text-[length:max(var(--id-floor),3.2cqw)] text-soft">{{ employee().department }}</p>
          </div>
        </div>
        <footer class="flex items-end justify-between border-t border-line px-[5cqw] py-[2.8cqw] text-[length:max(var(--id-floor),3cqw)]">
          <span>
            <span class="block text-[length:max(var(--id-floor),2.4cqw)] tracking-[0.1em] text-soft uppercase">Employee ID</span>
            <span class="text-[length:max(var(--id-floor),4cqw)] font-medium tracking-wide" data-testid="id-card-number">{{ employee().id }}</span>
          </span>
          <span class="rounded-full bg-coral-soft px-[2.4cqw] py-[0.6cqw] font-medium text-coral">Blood {{ employee().bloodGroup }}</span>
        </footer>
      </article>

      <article class="id-side" aria-label="ID card back" data-testid="id-card-back">
        <dl class="grid flex-1 grid-cols-[auto_minmax(0,1fr)] content-center gap-x-[4cqw] gap-y-[1.6cqw] px-[5cqw] py-[4cqw] text-[length:max(var(--id-floor),3.1cqw)]">
          @for (row of backRows(); track row.label) {
            <dt class="text-soft">{{ row.label }}</dt>
            <dd class="min-w-0">
              <span class="block truncate">{{ row.value }}</span>
              @if (row.detail) {
                <span class="block">{{ row.detail }}</span>
              }
            </dd>
          }
        </dl>
        <footer class="border-t border-line px-[5cqw] py-[2.4cqw] text-[length:max(var(--id-floor),2.6cqw)] text-soft">
          If found, please return to {{ company.name }}, {{ company.address }}.
        </footer>
      </article>
    </div>
  `,
  host: { class: '@container block' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class IdCard {
  readonly employee = input.required<Employee>();

  protected readonly company = COMPANY;
  protected readonly initials = computed(() => initialsOf(this.employee().fullName));
  protected readonly backRows = computed<IdCardRow[]>(() => {
    const { email, phone, joinedOn, workLocation, emergencyContact } = this.employee();
    return [
      { label: 'Email', value: email },
      { label: 'Phone', value: phone },
      { label: 'Based at', value: workLocation },
      { label: 'Joined', value: formatFullDate(joinedOn) },
      { label: 'In an emergency', value: `${emergencyContact.name}, ${emergencyContact.relation.toLowerCase()}`, detail: emergencyContact.phone },
    ];
  });
}
