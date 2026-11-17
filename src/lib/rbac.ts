// AccountantsCareer.com — Role-Based Access Control (RBAC) System
import { TokenPayload } from "./auth";

export type UserRole = "APPLICANT" | "EMPLOYER" | "HR_RECRUITER" | "ADMIN";

export interface PermissionCheckResult {
  allowed: boolean;
  reason?: string;
}

/**
 * Validates if the user has one of the allowed roles
 */
export function checkUserRole(
  user: TokenPayload | null,
  allowedRoles: UserRole[]
): PermissionCheckResult {
  if (!user) {
    return { allowed: false, reason: "Authentication required" };
  }
  if (!allowedRoles.includes(user.role)) {
    return {
      allowed: false,
      reason: `Access denied. Requires one of: ${allowedRoles.join(", ")}`,
    };
  }
  return { allowed: true };
}

/**
 * Check if the user is authorized to view sensitive employer details (phone, email, office address)
 * Shielded on public boards. Allowed ONLY for:
 * 1. Admin
 * 2. The employer itself (owner)
 * 3. The authorized HR Recruiter assigned to this vacancy
 * 4. The applicant shortlisted/selected for this vacancy
 */
export function canViewConfidentialEmployerDetails(
  user: TokenPayload | null,
  vacancyOwnerEmployerId: string,
  assignedHrRecruiterId?: string | null,
  isShortlistedApplicant: boolean = false
): boolean {
  if (!user) return false;
  if (user.role === "ADMIN") return true;
  if (user.role === "EMPLOYER" && user.associatedId === vacancyOwnerEmployerId) return true;
  if (user.role === "HR_RECRUITER" && assignedHrRecruiterId && user.associatedId === assignedHrRecruiterId) {
    return true;
  }
  if (user.role === "APPLICANT" && isShortlistedApplicant) return true;
  return false;
}

/**
 * Check if an HR recruiter can accept a new vacancy:
 * 1. Must be APPROVED status
 * 2. 24-hour rolling cooldown since last accepted vacancy
 * 3. Active vacancies workload cap (default: max 5 active)
 */
export function canHRAcceptVacancy(
  hrApprovalStatus: string,
  lastVacancyAcceptedAt: Date | null,
  activeVacanciesCount: number,
  maxActiveVacancies: number = 5
): PermissionCheckResult {
  if (hrApprovalStatus !== "APPROVED") {
    return {
      allowed: false,
      reason: "Your HR Recruiter account is pending admin verification.",
    };
  }

  if (activeVacanciesCount >= maxActiveVacancies) {
    return {
      allowed: false,
      reason: `Maximum active vacancy workload reached (${maxActiveVacancies}). Complete current vacancies before accepting more.`,
    };
  }

  if (lastVacancyAcceptedAt) {
    const hoursSinceLastAccept =
      (Date.now() - new Date(lastVacancyAcceptedAt).getTime()) / (1000 * 60 * 60);
    if (hoursSinceLastAccept < 24) {
      const hoursRemaining = Math.ceil(24 - hoursSinceLastAccept);
      return {
        allowed: false,
        reason: `Rolling 24-hour limit in effect. You can accept another vacancy in ${hoursRemaining} hour(s).`,
      };
    }
  }

  return { allowed: true };
}

