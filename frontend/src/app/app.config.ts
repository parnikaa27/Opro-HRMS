import { provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
import { ApplicationConfig, inject, provideAppInitializer, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter, withComponentInputBinding, withViewTransitions } from '@angular/router';
import { routes } from './app.routes';
import { savedChangesInterceptor } from './core/saved-changes';
import { sessionExpiredInterceptor } from './core/session-expired.interceptor';
import { Theme } from './core/theme';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(
      routes,
      withComponentInputBinding(),
      withViewTransitions({
        // The browser drops a page transition when the tab is hidden or the window is resized halfway through. The page
        // still changes, so that's nothing to report as an error.
        onViewTransitionCreated: ({ transition }) => {
          transition.ready.catch(() => undefined);
          transition.finished.catch(() => undefined);
        },
      }),
    ),
    provideHttpClient(withFetch(), withInterceptors([sessionExpiredInterceptor, savedChangesInterceptor])),
    // Applies a saved light or dark choice before the first screen renders.
    provideAppInitializer(() => {
      inject(Theme);
    }),
  ],
};
