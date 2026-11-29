import { effect, inject } from '@angular/core';
import { Title } from '@angular/platform-browser';

// Names the browser tab after the person a page shows once they've loaded: "Arjun Reddy · Opro HRMS".
// Call it where inject works, like a field initialiser.
export const tabTitleFrom = (name: () => string | undefined) => {
  const title = inject(Title);
  return effect(() => {
    const shown = name();
    if (shown) {
      title.setTitle(`${shown} · Opro HRMS`);
    }
  });
};
