import { NgOptimizedImage } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, NavigationError, Router, RouterOutlet } from '@angular/router';
import { filter, map, take } from 'rxjs';
import { RouteProgress } from './shared/ui/route-progress';

@Component({
  selector: 'app-root',
  imports: [NgOptimizedImage, RouteProgress, RouterOutlet],
  template: `
    <!-- The splash covers the first page, so the top line only starts with the next one. -->
    @if (!isStarting()) {
      <app-route-progress />
    }
    <!-- The same splash index.html opens with, kept up until the first page is ready. Working out who is signed in can
         take a moment on a slow connection, and a blank screen reads as broken. -->
    @if (isStarting()) {
      <div class="boot" role="status" data-testid="boot-splash">
        <img ngSrc="opro-mark.png" width="178" height="192" alt="" priority />
        <span>Loading</span>
      </div>
    }
    <router-outlet />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {
  protected readonly isStarting = toSignal(
    inject(Router).events.pipe(
      filter((event) => event instanceof NavigationEnd || event instanceof NavigationError),
      take(1),
      map(() => false),
    ),
    { initialValue: true },
  );
}
