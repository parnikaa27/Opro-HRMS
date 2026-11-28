import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { App } from './app';

describe('App', () => {
  const render = async () => {
    await TestBed.configureTestingModule({ imports: [App], providers: [provideRouter([{ path: '', children: [] }])] }).compileComponents();
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    return { fixture, root: fixture.nativeElement as HTMLElement };
  };

  it('renders a router outlet for the pages', async () => {
    const { root } = await render();

    expect(root.querySelector('router-outlet')).not.toBeNull();
  });

  it('keeps the splash up until the first page is ready, then takes it down', async () => {
    const { fixture, root } = await render();
    expect(root.querySelector('[data-testid=boot-splash]')).not.toBeNull();

    await TestBed.inject(Router).navigateByUrl('/');
    fixture.detectChanges();

    expect(root.querySelector('[data-testid=boot-splash]')).toBeNull();
  });
});
