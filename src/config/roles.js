export const ROLES = {
  MANAGER: "manager",
  CONTRACT_EMPLOYEE: "contract_employee",
  HR_OPERATIONS: "hr_operations",
  FINANCE_ACCOUNTS: "finance_accounts",
  OPERATIONS: "operations",
  HR_RECRUITER: "hr_recruiter",
  EMPLOYEE: "employee",
  SUPER_ADMIN: "super_admin",
};

export const ROLE_LABELS = {
  [ROLES.MANAGER]: "Manager",
  [ROLES.CONTRACT_EMPLOYEE]: "Contract Employee",
  [ROLES.HR_OPERATIONS]: "HR Operations",
  [ROLES.FINANCE_ACCOUNTS]: "Finance & Accounts",
  [ROLES.OPERATIONS]: "Operations",
  [ROLES.HR_RECRUITER]: "HR Recruiter",
  [ROLES.EMPLOYEE]: "Employee",
  [ROLES.SUPER_ADMIN]: "Super Admin",
};

export const TEAM_VIEW_ROLES = [ROLES.MANAGER, ROLES.HR_OPERATIONS, ROLES.OPERATIONS, ROLES.SUPER_ADMIN];
export const APPROVER_ROLES = [ROLES.MANAGER, ROLES.HR_OPERATIONS, ROLES.SUPER_ADMIN];
// Only a Super Admin defines office geofences.
export const OFFICE_ADMIN_ROLES = [ROLES.SUPER_ADMIN];
