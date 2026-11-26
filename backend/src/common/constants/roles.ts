export enum Role {
  APPLICANT = 'APPLICANT',
  EMPLOYER = 'EMPLOYER',
  HR_RECRUITER = 'HR_RECRUITER',
  ADMIN = 'ADMIN',
}

export enum AdminPermission {
  VACANCY_APPROVE = 'vacancy.approve',
  ALLOCATION_OVERRIDE = 'allocation.override',
  FINANCE_APPROVE = 'finance.approve',
  FINANCE_REFUND = 'finance.refund',
  HR_APPROVE = 'hr.approve',
  PII_READ = 'pii.read',
  SETTINGS_WRITE = 'settings.write',
  USERS_MANAGE = 'users.manage',
  AUDIT_READ = 'audit.read',
}

export const ALL_ADMIN_PERMISSIONS: AdminPermission[] = Object.values(AdminPermission);

export interface AuthenticatedUser {
  userId: string;
  email: string;
  role: Role;
  fullName: string;
  associatedId?: string;
  permissions: string[];
}
