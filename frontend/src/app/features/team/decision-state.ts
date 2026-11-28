import { computed, signal } from '@angular/core';

// Which rows are saving and which one failed, shared by every place a manager decides. Several rows can save at once,
// so each stays busy until its own save ends, and one row's error stays until that row is tried again.
export class DecisionState {
  private readonly saving = signal<ReadonlySet<string>>(new Set());
  readonly busyIds = computed(() => this.saving());
  readonly failedId = signal<string | undefined>(undefined);

  readonly isBusy = (id: string | undefined) => id !== undefined && this.saving().has(id);

  async run(id: string, save: () => Promise<unknown>, refresh: () => void) {
    this.saving.update((ids) => new Set(ids).add(id));
    if (this.failedId() === id) {
      this.failedId.set(undefined);
    }
    try {
      await save();
      refresh();
      return true;
    } catch (error) {
      console.error('Saving a decision failed', error);
      this.failedId.set(id);
      return false;
    } finally {
      this.saving.update((ids) => new Set([...ids].filter((each) => each !== id)));
    }
  }
}
