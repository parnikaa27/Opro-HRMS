import { ChangeDetectionStrategy, Component, computed, DOCUMENT, ElementRef, inject, input, signal, viewChild } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Avatar } from '../../shared/ui/avatar';
import { Dismiss } from '../../shared/ui/dismiss';
import { Icon, IconName } from '../../shared/ui/icon';
import { valueOr } from '../../shared/utils/resource';
import { TeamApi } from '../../features/team/team-api';
import { HrApi } from '../../features/hr/hr-api';
import { ColleaguesApi } from '../colleagues-api';
import { PortalView, Session } from '../session';
import { NavItem } from './nav-items';

interface SearchResult {
  label: string;
  path: string;
  kind: 'Page' | 'Person';
  // A page shows its rail icon, a person their photo or initials.
  icon?: IconName;
  photoUrl?: string;
}

const MAX_RESULTS = 6;

@Component({
  selector: 'app-portal-search',
  imports: [Avatar, Icon, RouterLink],
  template: `
    <app-icon name="search" [size]="18" />
    <input
      #box
      aria-label="Search"
      placeholder="Search pages and people…"
      role="combobox"
      [attr.aria-controls]="resultsId()"
      aria-autocomplete="list"
      [attr.aria-expanded]="showsResults()"
      [attr.aria-activedescendant]="showsResults() && results().length ? resultsId() + '-0' : undefined"
      [value]="query()"
      (input)="query.set(box.value); isOpen.set(true)"
      (focus)="isOpen.set(true)"
      (keydown.enter)="openFirst()"
      [attr.data-testid]="isInMenu() ? 'menu-search-input' : 'search-input'"
    />
    @if (!isInMenu()) {
      <kbd>{{ shortcut }}</kbd>
    }
    @if (showsResults()) {
      <ul [id]="resultsId()" class="search-results" role="listbox" data-testid="search-results">
        <!-- The first result is the one Enter opens, so it's marked. -->
        @for (result of results(); track result.path; let index = $index) {
          <li role="option" [id]="resultsId() + '-' + index" [attr.aria-selected]="index === 0">
            <a [routerLink]="result.path" (click)="close()">
              @if (result.icon; as icon) {
                <span class="leave-type-icon"><app-icon [name]="icon" [size]="17" /></span>
              } @else {
                <app-avatar [name]="result.label" [photoUrl]="result.photoUrl" />
              }
              <span>{{ result.label }}</span>
              <small>{{ result.kind }}</small>
            </a>
          </li>
        }
        @for (colleague of colleagues(); track colleague.id) {
          <li class="search-colleague" data-testid="search-colleague">
            <app-avatar [name]="colleague.fullName" [photoUrl]="colleague.photoUrl" />
            <span><strong>{{ colleague.fullName }}</strong><small>{{ colleague.designation }}, {{ colleague.department }}</small></span>
            <a [href]="'mailto:' + colleague.email" (click)="close()">{{ colleague.email }}</a>
          </li>
        }
        @if (isEmpty()) {
          <li class="search-empty">Nothing matches “{{ query() }}”.</li>
        }
      </ul>
    }
  `,
  host: {
    class: 'header-search',
    '(document:keydown.meta.k)': 'focus($event)',
    '(document:keydown.control.k)': 'focus($event)',
  },
  hostDirectives: [Dismiss],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PortalSearch {
  private readonly router = inject(Router);
  // Macs and iPads say ⌘ K, everything else Ctrl K. Both keys work everywhere.
  protected readonly shortcut = /Mac|iPhone|iPad/.test(inject(DOCUMENT).defaultView?.navigator.platform ?? '') ? '⌘ K' : 'Ctrl K';
  private readonly session = inject(Session);
  private readonly box = viewChild.required<ElementRef<HTMLInputElement>>('box');

  readonly items = input.required<readonly NavItem[]>();
  readonly view = input<PortalView>('mine');
  // Phones have no room for search in the header, so a second copy sits at the top of the menu.
  readonly isInMenu = input(false);

  protected readonly resultsId = computed(() => (this.isInMenu() ? 'menu-search-results' : 'search-results'));

  protected readonly query = signal('');
  protected readonly isOpen = signal(false);
  private readonly closeOnDismiss = inject(Dismiss).dismissed.subscribe(() => this.isOpen.set(false));
  private readonly needle = computed(() => this.query().trim().toLowerCase());
  // People only load once someone types, so search costs nothing until used. HR and super admins search everyone, HODs their team,
  // and everyone finds a colleague's role and email from their own view.
  private readonly everyoneHere = inject(ColleaguesApi).colleagues(() => this.view() === 'mine' && this.needle() !== '');
  private readonly teamPeople = inject(TeamApi).members({ isEnabled: () => this.view() === 'team' && this.session.isManager() && this.needle() !== '' });
  private readonly company = inject(TeamApi).members({ isEnabled: () => this.view() === 'company' && this.session.isSuperAdmin() && this.needle() !== '', scope: () => 'company' });
  private readonly everyone = inject(HrApi).employees({ isEnabled: () => this.view() === 'hr' && this.session.isHr() && this.needle() !== '' });

  protected readonly results = computed<SearchResult[]>(() => {
    const needle = this.needle();
    const pages = this.items()
      .filter(({ label }) => label.toLowerCase().includes(needle))
      .map(({ label, path, icon }) => ({ label, path, icon, kind: 'Page' as const }));
    const people = [
      ...valueOr(this.teamPeople, []).map(({ fullName, id, photoUrl }) => ({ fullName, photoUrl, path: `/team/${id}` })),
      ...valueOr(this.everyone, []).map(({ fullName, id, photoUrl }) => ({ fullName, photoUrl, path: `/hr/people/${id}` })),
      ...valueOr(this.company, []).map(({ fullName, id, photoUrl }) => ({ fullName, photoUrl, path: `/company/${id}` })),
    ]
      .filter(({ fullName }) => fullName.toLowerCase().includes(needle))
      .map(({ fullName, path, photoUrl }) => ({ label: fullName, path, photoUrl, kind: 'Person' as const }));
    return [...pages, ...people].slice(0, MAX_RESULTS);
  });
  protected readonly colleagues = computed(() =>
    valueOr(this.everyoneHere, [])
      .filter(({ id, fullName }) => id !== this.session.user()?.id && fullName.toLowerCase().includes(this.needle()))
      .slice(0, MAX_RESULTS - this.results().length),
  );
  protected readonly isEmpty = computed(() => !this.results().length && !this.colleagues().length && !this.everyoneHere.isLoading());
  protected readonly showsResults = computed(() => this.isOpen() && this.needle() !== '');

  protected focus(event: Event) {
    if (this.isInMenu()) {
      return;
    }
    event.preventDefault();
    this.box().nativeElement.focus();
  }

  protected openFirst() {
    const first = this.results()[0];
    if (first) {
      void this.router.navigateByUrl(first.path);
      this.close();
    }
  }

  protected close() {
    this.query.set('');
    this.isOpen.set(false);
  }
}
