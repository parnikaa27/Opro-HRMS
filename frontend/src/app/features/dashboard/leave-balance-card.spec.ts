import { TestBed } from '@angular/core/testing';
import { fail, respond, setupHttp, text } from '../../../testing/fixtures';
import { LeaveBalanceCard } from './leave-balance-card';

describe('LeaveBalanceCard', () => {
  it('leads with what is left of the first type and lists the next two, never a total of different kinds of leave', async () => {
    const http = setupHttp();
    const fixture = TestBed.createComponent(LeaveBalanceCard);
    await respond(http, {
      '/api/leave/balances': [
        { type: 'annual', entitled: 30, taken: 9, pending: 8 },
        { type: 'sick', entitled: 30, taken: 29, pending: 0 },
        { type: 'family', entitled: 10, taken: 0, pending: 0 },
      ],
      '/api/leave/types': [{ code: 'annual', name: 'Annual leave', allowsHalfDay: true }],
    });
    const root = fixture.nativeElement as HTMLElement;

    expect(text(root.querySelector('.big-stat') as HTMLElement)).toBe('13 days of annual leave left');
    expect(text(root.querySelector('.mini-stats') as HTMLElement)).toBe('sick 1 day family 10 days');
    expect(root.querySelector('[data-testid=request-leave]')?.getAttribute('href')).toBe('/leave?apply=1');
  });

  it('says one day, and says so when HR has set up no leave yet', async () => {
    const http = setupHttp();
    const one = TestBed.createComponent(LeaveBalanceCard);
    await respond(http, { '/api/leave/balances': [{ type: 'annual', entitled: 1, taken: 0, pending: 0 }], '/api/leave/types': [{ code: 'annual', name: 'Annual leave', allowsHalfDay: true }] });
    expect(text((one.nativeElement as HTMLElement).querySelector('.big-stat') as HTMLElement)).toBe('1 day of annual leave left');

    const none = TestBed.createComponent(LeaveBalanceCard);
    await respond(http, { '/api/leave/balances': [], '/api/leave/types': [] });
    expect(text(none.nativeElement)).toContain("HR hasn't set up your leave yet.");
  });

  it('says so when balances fail to load', async () => {
    const http = setupHttp();
    const fixture = TestBed.createComponent(LeaveBalanceCard);
    await fail(http, '/api/leave/balances');

    expect(text(fixture.nativeElement)).toContain("Your balance didn't load");
  });
});
