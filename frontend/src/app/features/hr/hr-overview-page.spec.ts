import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Session } from '../../core/session';
import { employee, fail, NOW, respond, setupHttp, text, texts } from '../../../testing/fixtures';
import { HrOverviewPage } from './hr-overview-page';
import { PEOPLE } from './hr-pages.fixtures';

describe('HrOverviewPage', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(NOW);
    http = setupHttp();
    TestBed.inject(Session).user.set(employee({ fullName: 'Ananya Iyer', roles: ['EMPLOYEE', 'HR'] }));
  });

  afterEach(() => vi.useRealTimers());

  const render = async (overrides: Record<string, object> = {}) => {
    const fixture = TestBed.createComponent(HrOverviewPage);
    await respond(http, {
      '/api/hr/employees': PEOPLE,
      '/api/hr/change-requests': [{ id: 'CR-1', status: 'open' }, { id: 'CR-2', status: 'done' }],
      '/api/holidays?year=2026': [
        { id: 'HD-1', name: 'Mawlid al Nabi', date: '2026-11-20', isTentative: true },
        { id: 'HD-2', name: 'Republic Day', date: '2026-11-11', isTentative: false },
        { id: 'HD-3', name: 'Eid long ago', date: '2026-03-20', isTentative: true },
      ],
      '/api/holidays?year=2027': [{ id: 'HD-4', name: 'First day of Ramadan', date: '2027-02-08', isTentative: true }],
      ...overrides,
    });
    return fixture.nativeElement as HTMLElement;
  };

  it('shows placeholders while everyone loads, never "nobody" or a row of zeros', async () => {
    const fixture = TestBed.createComponent(HrOverviewPage);
    TestBed.tick();
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;

    expect(text(root.querySelector('[data-testid=welcome-line]') as HTMLElement)).toBe('Checking who’s in today.');
    expect(root.querySelector('.manager-stats')?.getAttribute('aria-busy')).toBe('true');
    expect(text(root)).not.toContain("Nobody's on leave today.");

    await respond(http, { '/api/hr/employees': PEOPLE });

    expect(root.querySelector('.manager-stats')?.getAttribute('aria-busy')).toBe('false');
  });

  it('says people didn’t load when the server fails, with no zeros and no "nobody"', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const fixture = TestBed.createComponent(HrOverviewPage);
    await fail(http, '/api/hr/employees');
    const root = fixture.nativeElement as HTMLElement;

    expect(text(root.querySelector('[data-testid=welcome-line]') as HTMLElement)).toBe('People didn’t load. Refresh the page to try again.');
    expect(root.querySelector('.manager-stats')).toBeNull();
    expect(text(root)).not.toContain("Nobody's on leave today.");
  });

  it('greets HR with what needs them most, and the company at a glance under it', async () => {
    const root = await render();

    expect(text(root.querySelector('.welcome') as HTMLElement)).toBe(
      'Thursday, 12 November Good morning, Ananya. Rohit Verma’s visa expired 2 Nov 2026, and 1 request is waiting in your inbox.',
    );
    expect([texts(root, 'stat-people'), texts(root, 'stat-on-leave'), texts(root, 'stat-visas'), texts(root, 'stat-inbox')]).toEqual([['4'], ['1'], ['2'], ['1']]);
    http.expectNone((request) => request.url.includes('leave-requests') || request.url.includes('corrections'));
  });

  it('says so when nothing needs HR', async () => {
    const root = await render({ '/api/hr/employees': PEOPLE.map((person) => ({ ...person, visa: undefined })), '/api/hr/change-requests': [] });

    expect(texts(root, 'welcome-line')).toEqual(['Your inbox is empty, and every visa and passport is in date.']);
  });

  it('counts everything waiting in the inbox, the same as the sidebar badge', async () => {
    const root = await render({
      '/api/hr/documents': [{ type: 'national-id' }],
      '/api/hr/bank-accounts': [{ employeeId: 'OPR-0018' }],
      '/api/hr/approvals': { leave: [{ id: 'LR-1' }], corrections: [], homeDays: [], compOffs: [], overtime: [] },
      '/api/hr/resignations': [{ id: 'RS-1' }],
      '/api/hr/allowance-grants': [{ id: 'AG-1' }, { id: 'AG-2' }],
    });

    expect(texts(root, 'stat-inbox')).toEqual(['7']);
  });

  it('lists who is on leave today, visa alerts and holidays to confirm soon', async () => {
    const root = await render();

    expect(texts(root, 'on-leave')).toEqual(['RS Rajesh Sharma Site Engineer']);
    expect(root.querySelector('[data-testid=on-leave]')?.getAttribute('href')).toBe('/hr/people/OPR-0001');
    expect(texts(root, 'visa-alert')).toEqual(['RV Rohit Verma Visa expired 2 Nov 2026 Expired', 'AR Arjun Reddy Visa expires 20 Dec 2026 38 days']);
    expect(root.querySelector('[data-testid=visa-alert]')?.getAttribute('href')).toBe('/hr/people/OPR-0021');
    expect(texts(root, 'to-confirm')).toEqual(['20 NOV Mawlid al Nabi Tentatively Friday in 8 days']);
  });

  it('has calm empty states', async () => {
    const root = await render({ '/api/hr/employees': [], '/api/holidays?year=2026': [], '/api/holidays?year=2027': [] });

    expect(text(root)).toContain("Nobody's on leave today.");
    expect(text(root)).toContain('Every visa and passport is in date.');
    expect(text(root)).toContain('No tentative holidays in the next two months.');
  });
});
