import { httpResource } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { COMPANY } from '../../core/config';
import { Session } from '../../core/session';
import { EmployeeSummary } from '../../models/employee';
import { Avatar } from '../../shared/ui/avatar';
import { ListSkeleton } from '../../shared/ui/list-skeleton';
import { Logo } from '../../shared/ui/logo';
import { StatusPill } from '../../shared/ui/status-pill';
import { valueOr } from '../../shared/utils/resource';

const LOADING_ROWS = 6;
// The badge for each person: their most senior role. Someone with no extra role gets none.
const ROLE_LABELS: readonly [EmployeeSummary['roles'][number], string][] = [['SUPER_ADMIN', 'Super admin'], ['HR', 'HR'], ['MANAGER', 'HOD']];

// Development only. Real sign in arrives with the Spring backend.
@Component({
  selector: 'app-login-page',
  imports: [Avatar, ListSkeleton, Logo, StatusPill],
  template: `
    <main class="login">
      <section class="login-brand">
        <app-logo />
        <div>
          <p class="login-coords">{{ company.coordinates }}</p>
          <h1>Staff portal</h1>
          <p class="login-lead">Attendance, leave and approvals for everyone at Opro.</p>
          <p class="login-note">Test sign in. Pick a person to open the portal as them. The live portal will use your work account.</p>
        </div>
        <p class="login-foot">{{ company.legalName }} · {{ company.address }}</p>
      </section>

      <section class="login-pick" aria-labelledby="pick-heading">
        <h2 id="pick-heading" class="eyebrow">Sign in as</h2>
        @if (people.isLoading()) {
          <app-list-skeleton [count]="loadingRows" />
        } @else if (people.error()) {
          <p class="text-sm text-danger" data-testid="login-load-error">Can't reach the server. Is the mock API running?</p>
        } @else {
          <ul>
            @for (person of sortedPeople(); track person.id) {
              <li>
                <button type="button" [disabled]="signingInAs() !== undefined" [attr.data-testid]="'login-as-' + person.id" (click)="signIn(person.id)">
                  <app-avatar [name]="person.fullName" />
                  <span class="min-w-0 flex-1">
                    <strong class="block truncate">{{ person.fullName }}</strong>
                    <span class="block truncate text-soft">{{ person.designation }}</span>
                  </span>
                  @if (signingInAs() === person.id) {
                    <span class="login-busy" role="status">Signing in…</span>
                  } @else if (roleLabel(person); as label) {
                    <app-status-pill tone="sea">{{ label }}</app-status-pill>
                  }
                </button>
              </li>
            }
          </ul>
        }
        @if (signInFailed()) {
          <p class="mt-3 text-sm text-danger" role="alert">That didn't work. Try again in a moment.</p>
        }
      </section>
    </main>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LoginPage {
  private readonly session = inject(Session);
  protected readonly company = COMPANY;
  protected readonly loadingRows = LOADING_ROWS;

  protected readonly people = httpResource<EmployeeSummary[]>(() => '/api/session/users', { defaultValue: [] });
  protected readonly sortedPeople = computed(() =>
    [...valueOr(this.people, [])].sort((first, second) => Number(this.roleLabel(second) !== undefined) - Number(this.roleLabel(first) !== undefined)),
  );
  protected readonly signingInAs = signal<string | undefined>(undefined);
  protected readonly signInFailed = signal(false);
  protected readonly roleLabel = ({ roles }: EmployeeSummary) => ROLE_LABELS.find(([role]) => roles.includes(role))?.[1];

  protected async signIn(employeeId: string) {
    this.signingInAs.set(employeeId);
    this.signInFailed.set(false);
    try {
      await this.session.signIn(employeeId);
    } catch (error) {
      console.error('Sign in failed', error);
      this.signInFailed.set(true);
    } finally {
      this.signingInAs.set(undefined);
    }
  }
}
