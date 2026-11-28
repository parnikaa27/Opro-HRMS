import { DecisionState } from './decision-state';

// A save that finishes when the test says so.
const pending = () => {
  let finish: (isOk: boolean) => void = () => undefined;
  const promise = new Promise<void>((resolve, reject) => (finish = (isOk) => (isOk ? resolve() : reject(new Error('refused')))));
  return { promise, finish };
};

describe('DecisionState', () => {
  it('keeps each row busy until its own save ends, when two overlap', async () => {
    const decisions = new DecisionState();
    const first = pending();
    const second = pending();

    const firstRun = decisions.run('A', () => first.promise, () => undefined);
    const secondRun = decisions.run('B', () => second.promise, () => undefined);
    expect([decisions.isBusy('A'), decisions.isBusy('B')]).toEqual([true, true]);

    first.finish(true);
    await firstRun;
    // B is still saving, so its buttons stay off.
    expect([decisions.isBusy('A'), decisions.isBusy('B')]).toEqual([false, true]);

    second.finish(true);
    await secondRun;
    expect(decisions.busyIds().size).toBe(0);
  });

  it('keeps one row’s error while another row saves, and clears it when that row is tried again', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const decisions = new DecisionState();
    const failing = pending();
    const failed = decisions.run('A', () => failing.promise, () => undefined);
    failing.finish(false);
    expect(await failed).toBe(false);
    expect(decisions.failedId()).toBe('A');

    await decisions.run('B', () => Promise.resolve(), () => undefined);
    expect(decisions.failedId()).toBe('A');

    await decisions.run('A', () => Promise.resolve(), () => undefined);
    expect(decisions.failedId()).toBeUndefined();
    vi.restoreAllMocks();
  });

  it('never calls a row busy without an id', () => {
    expect(new DecisionState().isBusy(undefined)).toBe(false);
  });
});
