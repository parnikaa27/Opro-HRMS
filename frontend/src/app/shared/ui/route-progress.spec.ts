import { TestBed } from '@angular/core/testing';
import { NavigationCancel, NavigationCancellationCode, NavigationEnd, NavigationStart, Router } from '@angular/router';
import { Subject } from 'rxjs';
import { RouteProgress } from './route-progress';

const SHOWN_BY_MS = 150;

describe('RouteProgress', () => {
  const events = new Subject<unknown>();

  const render = () => {
    TestBed.configureTestingModule({ providers: [{ provide: Router, useValue: { events } }] });
    const fixture = TestBed.createComponent(RouteProgress);
    fixture.detectChanges();
    return { fixture, bar: () => (fixture.nativeElement as HTMLElement).querySelector('[data-testid=route-progress]') };
  };

  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('stays out of the way when the next page opens at once', () => {
    const { fixture, bar } = render();

    events.next(new NavigationStart(1, '/leave'));
    events.next(new NavigationEnd(1, '/leave', '/leave'));
    vi.advanceTimersByTime(SHOWN_BY_MS);
    fixture.detectChanges();

    expect(bar()).toBeNull();
  });

  it('shows while a slow page loads, and goes when it has', () => {
    const { fixture, bar } = render();

    events.next(new NavigationStart(1, '/leave'));
    vi.advanceTimersByTime(SHOWN_BY_MS);
    fixture.detectChanges();
    expect(bar()?.getAttribute('role')).toBe('progressbar');

    events.next(new NavigationEnd(1, '/leave', '/leave'));
    fixture.detectChanges();
    expect(bar()).toBeNull();
  });

  it('goes when the page change is called off', () => {
    const { fixture, bar } = render();

    events.next(new NavigationStart(1, '/team'));
    vi.advanceTimersByTime(SHOWN_BY_MS);
    events.next(new NavigationCancel(1, '/team', 'Not allowed', NavigationCancellationCode.GuardRejected));
    fixture.detectChanges();

    expect(bar()).toBeNull();
  });
});
