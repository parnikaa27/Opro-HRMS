import { computed, inject } from '@angular/core';
import { isWaitingForHr } from '../../shared/utils/approval-step';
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
  return {
    leave,
    openLeave: computed(() => valueOr(leave, []).filter((request) => !isWaitingForHr(request))),
    count: computed(() =>
      [valueOr(leave, []), valueOr(fixes, []), valueOr(homeDays, []), valueOr(compOffs, []), valueOr(overtime, []), valueOr(resignations, [])].reduce(
        (total, list) => total + list.filter((item) => !isWaitingForHr(item)).length,
        0,
      ),
    ),
    reload: () => [leave, fixes, homeDays, compOffs, overtime, resignations].forEach((resource) => resource.reload()),
  };
};
