import { computed, inject } from '@angular/core';
import { isWaitingForHr } from '../../shared/utils/approval-step';
import { plural } from '../../shared/utils/text';
import { valueOr } from '../../shared/utils/resource';
import { TeamApi, ViewScope } from './team-api';

// Everything waiting for the HOD, or a super admin standing in, counted one way for the sidebar badge and the overview:
// leave, punch fixes, home days, comp off, overtime and resignations, less what has already gone on to HR.
// Call it where inject works, like a field initialiser.
export const waitingForYou = ({ isEnabled = () => true, scope = () => 'team' }: { isEnabled?: () => boolean; scope?: () => ViewScope } = {}) => {
  const team = inject(TeamApi);
  const options = { status: 'pending' as const, isEnabled, scope };
  const leave = team.leaveRequests(options);
  const fixes = team.corrections(options);
  const homeDays = team.homeDays(options);
  const compOffs = team.compOffs(options);
  const overtime = team.overtime(options);
  const resignations = team.resignations(options);
  // Each kind with the words its count reads in: "3 leave, 1 punch fix, 2 overtime".
  const kinds = [
    { list: () => valueOr(leave, []), word: 'leave', words: 'leave' },
    { list: () => valueOr(fixes, []), word: 'punch fix', words: 'punch fixes' },
    { list: () => valueOr(homeDays, []), word: 'home day', words: 'home days' },
    { list: () => valueOr(compOffs, []), word: 'comp off', words: 'comp off' },
    { list: () => valueOr(overtime, []), word: 'overtime', words: 'overtime' },
    { list: () => valueOr(resignations, []), word: 'resignation', words: 'resignations' },
  ];
  const open = computed(() => kinds.map(({ list, word, words }) => ({ count: list().filter((item) => !isWaitingForHr(item)).length, word, words })));
  return {
    leave,
    openLeave: computed(() => valueOr(leave, []).filter((request) => !isWaitingForHr(request))),
    count: computed(() => open().reduce((total, { count }) => total + count, 0)),
    summary: computed(() =>
      open()
        .filter(({ count }) => count > 0)
        .map(({ count, word, words }) => plural(count, word, words))
        .join(', '),
    ),
    reload: () => [leave, fixes, homeDays, compOffs, overtime, resignations].forEach((resource) => resource.reload()),
  };
};
