import { DOCUMENT, inject, Injectable, signal } from '@angular/core';
import { readPreference, savePreference } from '../shared/utils/preference';

export type ThemeChoice = 'system' | 'light' | 'dark';

const THEMES: readonly ThemeChoice[] = ['system', 'light', 'dark'];
const THEME_KEY = 'opro.theme';
// The phone browser's bar, the colour of the top bar in each theme.
const BAR_COLOURS = { light: '#ffffff', dark: '#1f222e' } as const;

// Light, dark, or whatever the device uses. The stylesheet does the rest from the data-theme attribute.
@Injectable({ providedIn: 'root' })
export class Theme {
  private readonly document = inject(DOCUMENT);
  private readonly root = this.document.documentElement;
  readonly choice = signal<ThemeChoice>(readPreference(THEME_KEY, THEMES, 'system'));

  constructor() {
    this.apply(this.choice());
  }

  choose(choice: ThemeChoice) {
    this.choice.set(choice);
    savePreference(THEME_KEY, choice);
    this.apply(choice);
  }

  private apply(choice: ThemeChoice) {
    if (choice === 'system') {
      this.root.removeAttribute('data-theme');
    } else {
      this.root.setAttribute('data-theme', choice);
    }
    // A choice colours both of the browser's bars. The device setting picks between them again by their media.
    for (const bar of this.document.querySelectorAll<HTMLMetaElement>('meta[name=theme-color]')) {
      bar.content = choice === 'system' ? BAR_COLOURS[bar.media.includes('dark') ? 'dark' : 'light'] : BAR_COLOURS[choice];
    }
  }
}
