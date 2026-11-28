import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { RouteProgress } from './shared/ui/route-progress';

@Component({
  selector: 'app-root',
  imports: [RouteProgress, RouterOutlet],
  template: '<app-route-progress /><router-outlet />',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {}
