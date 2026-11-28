import { inSentence, plural } from './text';

describe('inSentence', () => {
  it('lowers a plain first word and keeps acronyms and later capitals', () => {
    expect(inSentence('Passport copy')).toBe('passport copy');
    expect(inSentence('National ID')).toBe('national ID');
    expect(inSentence('ID card')).toBe('ID card');
    expect(inSentence('Housing')).toBe('housing');
    expect(inSentence('PCC')).toBe('PCC');
  });
});

describe('plural', () => {
  it('adds an s for anything but one', () => {
    expect(plural(1, 'day')).toBe('1 day');
    expect(plural(0.5, 'day')).toBe('0.5 days');
    expect(plural(3, 'person', 'people')).toBe('3 people');
  });
});
