import { describeDates, describeLength, leaveIcon } from './leave-format';

describe('leave format', () => {
  it('writes a range the way the design does, naming the month and year once where it can', () => {
    expect(describeDates({ from: '2026-11-04', to: '2026-11-04' })).toBe('4 November 2026');
    expect(describeDates({ from: '2026-11-22', to: '2026-11-24' })).toBe('22 to 24 November 2026');
    expect(describeDates({ from: '2026-11-28', to: '2026-12-02' })).toBe('28 November to 2 December 2026');
    expect(describeDates({ from: '2026-12-30', to: '2027-01-02' })).toBe('30 December 2026 to 2 January 2027');
  });

  it('picks an icon from the name HR gave the type, and the calendar for anything else', () => {
    expect(['Annual leave', 'Sick leave', 'Maternity leave', 'Family responsibility leave', 'Compensatory off', 'Marriage leave'].map(leaveIcon)).toEqual([
      'palm',
      'thermometer',
      'baby',
      'users',
      'timer',
      'calendar',
    ]);
  });

  it('says how long, with a half day in its own words', () => {
    expect(describeLength({ days: 3 })).toBe('3 days');
    expect(describeLength({ days: 0.5, halfDay: 'first' })).toBe('Morning only');
    expect(describeLength({ days: 0.5, halfDay: 'second' })).toBe('Afternoon only');
  });
});
