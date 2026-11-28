export const MALDIVES_TIME_ZONE = 'Indian/Maldives';
export const EXPIRY_WARNING_DAYS = 60;
const FRIDAY = 5;
// Opro works Saturday to Thursday. Friday is the only day off each week.
export const WEEKEND_DAYS: readonly number[] = [FRIDAY];

// Placeholders until Parnika confirms them.
export const COMPANY = {
  name: 'Opro',
  legalName: 'Opro Pvt Ltd',
  // The line under the logo.
  tagline: 'Adding Care to Your Property',
  address: 'Malé, Republic of Maldives',
  // Where Malé sits on the chart. Shown beside the chart lines on the sign in page.
  coordinates: '4.1755° N, 73.5093° E',
  hrEmail: 'hr@opro.mv',
  privacyUrl: 'https://opro.mv/privacy',
  policiesUrl: 'https://opro.mv/hr-policies',
} as const;
