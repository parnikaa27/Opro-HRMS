import { afterRenderEffect, ChangeDetectionStrategy, Component, computed, ElementRef, inject, input, model, output, viewChild } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { COMPANY } from '../config';
import { PortalView, Session } from '../session';
import { Icon } from '../../shared/ui/icon';
import { Logo } from '../../shared/ui/logo';
import { BadgeKey, NavItem } from './nav-items';
import { PortalSearch } from './portal-search';

@Component({
  selector: 'app-sidebar',
  imports: [Icon, Logo, PortalSearch, RouterLink, RouterLinkActive],
  template: `
    @if (isOpen()) {
      <button type="button" class="sidebar-backdrop" aria-label="Close navigation" (click)="close()"></button>
    }
    <aside class="sidebar no-print" [class.open]="isOpen()">
      <div class="sidebar-brand">
        <app-logo />
        <button #closeButton type="button" class="mobile-close" aria-label="Close navigation" (click)="close()" data-testid="close-menu">
          <app-icon name="x" />
        </button>
      </div>
      <app-portal-search [items]="items()" [view]="view()" [isInMenu]="true" />
      <div class="workspace-label">WORKSPACE</div>
      <nav aria-label="Main">
        @for (item of items(); track item.path) {
          <a
            [routerLink]="item.path"
            routerLinkActive="active"
            [routerLinkActiveOptions]="{ exact: item.isExact ?? false }"
            ariaCurrentWhenActive="page"
            (click)="isOpen.set(false)"
            [attr.data-testid]="testId(item.label)"
          >
            <app-icon [name]="item.icon" [size]="19" [strokeWidth]="1.8" />
            <span>{{ item.label }}</span>
            @if (item.badge && badges()[item.badge]; as count) {
              <b aria-hidden="true">{{ count }}</b><span class="sr-only">, {{ count }} waiting</span>
            }
          </a>
        }
      </nav>
      <div class="sidebar-bottom">
        <a [href]="'mailto:' + company.hrEmail">
          <app-icon name="help" [size]="19" />
          <span>Help &amp; support</span>
        </a>
        <div class="location-card">
          <div class="location-icon"><app-icon name="mapPin" [size]="19" /></div>
          <div>
            <span>Current office</span>
            <strong>{{ office() }}</strong>
          </div>
        </div>
        <button type="button" class="signout" (click)="signOut()" data-testid="sidebar-sign-out">
          <app-icon name="logout" [size]="19" />
          <span>Sign out</span>
        </button>
      </div>
    </aside>
  `,
  host: { '(document:keydown.escape)': 'close()' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Sidebar {
  private readonly session = inject(Session);

  readonly items = input.required<readonly NavItem[]>();
  readonly badges = input<Partial<Record<BadgeKey, number>>>({});
  readonly view = input<PortalView>('mine');
  readonly isOpen = model(false);
  // The person closed the menu themselves, rather than by going to a page.
  readonly closed = output();
  private readonly closeButton = viewChild.required<ElementRef<HTMLButtonElement>>('closeButton');

  protected readonly company = COMPANY;
  protected readonly testId = (label: string) => `nav-${label.toLowerCase().replaceAll(' ', '-')}`;
  protected readonly office = computed(() => {
    const location = this.session.user()?.workLocation ?? '';
    return location.startsWith('Hulhumalé') ? 'Hulhumalé, Maldives' : 'Malé, Maldives';
  });

  constructor() {
    afterRenderEffect(() => {
      if (this.isOpen()) {
        this.closeButton().nativeElement.focus();
      }
    });
  }

  protected close() {
    if (this.isOpen()) {
      this.isOpen.set(false);
      this.closed.emit();
    }
  }

  protected async signOut() {
    try {
      await this.session.signOut();
    } catch (error) {
      console.error('Sign out request failed, cleared the session locally', error);
    }
  }
}
