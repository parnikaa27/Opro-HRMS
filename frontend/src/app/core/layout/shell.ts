import { ChangeDetectionStrategy, Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';
import { inboxCount } from '../../features/hr/inbox-count';
import { ViewScope } from '../../features/team/team-api';
import { waitingForYou } from '../../features/team/waiting-for-you';
import { SavedChanges } from '../saved-changes';
import { PortalView, Session } from '../session';
import { BadgeKey, COMPANY_NAV, EMPLOYEE_NAV, HR_NAV, MANAGER_NAV } from './nav-items';
import { Sidebar } from './sidebar';
import { SiteFooter } from './site-footer';
import { TopBar } from './top-bar';

// Up to this width the side rail is a menu that opens over the page (the 860px breakpoint in the styles).
const PHONE_MENU_MAX_WIDTH = 860;

@Component({
  selector: 'app-shell',
  imports: [RouterOutlet, Sidebar, SiteFooter, TopBar],
  template: `
    <button type="button" class="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[60] focus:rounded-lg focus:bg-card focus:px-4 focus:py-2 focus:font-semibold focus:text-ink focus:shadow-lift" (click)="main.focus()">
      Skip to content
    </button>
    <div class="app-shell">
      <app-sidebar [items]="navItems()" [badges]="badges()" [view]="view()" [(isOpen)]="isNavOpen" (closed)="topBar.focusMenuButton()" />
      <div class="app-content" [inert]="isNavOpen()">
        <app-top-bar #topBar [view]="view()" [navItems]="navItems()" (menuOpened)="isNavOpen.set(true)" />
        <main #main id="main" tabindex="-1" class="outline-none">
          <router-outlet />
        </main>
        <app-site-footer />
      </div>
    </div>
  `,
  host: { '(window:resize)': 'closeNavOnWideScreen()' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Shell {
  private readonly router = inject(Router);
  private readonly session = inject(Session);

  private readonly url = toSignal(
    this.router.events.pipe(
      filter((event) => event instanceof NavigationEnd),
      map((event) => event.urlAfterRedirects),
    ),
    { initialValue: this.router.url },
  );

  protected readonly view = computed<PortalView>(() => (['team', 'hr', 'company'] as const).find((view) => this.url().startsWith(`/${view}`)) ?? 'mine');
  protected readonly navItems = computed(() => ({ mine: EMPLOYEE_NAV, team: MANAGER_NAV, hr: HR_NAV, company: COMPANY_NAV })[this.view()]);
  protected readonly isNavOpen = signal(false);

  // What's waiting: an HOD's team, everyone for a super admin, and HR's inbox.
  private readonly scope = computed<ViewScope>(() => (this.view() === 'company' ? 'company' : 'team'));
  private readonly countsWaiting = computed(() => (this.view() === 'company' ? this.session.isSuperAdmin() : this.view() === 'team' && this.session.isManager()));
  private readonly waiting = waitingForYou({ isEnabled: this.countsWaiting, scope: this.scope });
  private readonly inbox = inboxCount(() => this.view() === 'hr' && this.session.isHr());
  protected readonly badges = computed<Partial<Record<BadgeKey, number>>>(() => ({
    approvals: this.waiting.count(),
    inbox: this.inbox.count(),
  }));

  constructor() {
    effect(() => {
      this.url();
      untracked(() => this.isNavOpen.set(false));
    });

    const saves = inject(SavedChanges).count;
    const seen = saves();
    effect(() => {
      if (saves() !== seen) {
        untracked(() => {
          this.waiting.reload();
          this.inbox.reload();
        });
      }
    });
  }

  protected closeNavOnWideScreen() {
    if (window.innerWidth > PHONE_MENU_MAX_WIDTH) {
      this.isNavOpen.set(false);
    }
  }
}
