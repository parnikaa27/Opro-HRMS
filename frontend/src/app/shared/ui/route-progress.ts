import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationCancel, NavigationEnd, NavigationError, NavigationStart, Router } from '@angular/router';
import { filter, map, of, switchMap, timer } from 'rxjs';

// A page that opens at once needs no bar. One that's still loading after this long gets it.
const SHOW_AFTER_MS = 120;

// The thin line across the top while the next page loads.
@Component({
  selector: 'app-route-progress',
  template: `
    @if (isLoading()) {
      <div class="route-progress no-print" role="progressbar" aria-label="Loading page" data-testid="route-progress"></div>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RouteProgress {
  protected readonly isLoading = toSignal(
    inject(Router).events.pipe(
      filter((event) => event instanceof NavigationStart || event instanceof NavigationEnd || event instanceof NavigationCancel || event instanceof NavigationError),
      switchMap((event) => (event instanceof NavigationStart ? timer(SHOW_AFTER_MS).pipe(map(() => true)) : of(false))),
    ),
    { initialValue: false },
  );
}
