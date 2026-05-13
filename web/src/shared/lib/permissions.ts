import type { MembershipRole } from "@/shared/types/api";

export function canManageOrganization(role?: MembershipRole | null) {
  return role === "owner" || role === "admin";
}

export function canTransferOwnership(role?: MembershipRole | null) {
  return role === "owner";
}

export function canAccessApprovals(role?: MembershipRole | null) {
  return role === "owner" || role === "admin" || role === "approver";
}

export function canCreateRequest(role?: MembershipRole | null) {
  return role === "owner" || role === "admin" || role === "procurement_officer" || role === "requester" || role === "approver";
}

export function canManageAnyRequest(role?: MembershipRole | null) {
  return role === "owner" || role === "admin" || role === "procurement_officer";
}

export function canManageProcurement(role?: MembershipRole | null) {
  return role === "owner" || role === "admin" || role === "procurement_officer";
}

export function canAccessSourcing(role?: MembershipRole | null) {
  return canManageProcurement(role);
}

export function canWriteOwnRequest(role: MembershipRole | null | undefined, requesterUserId: string | undefined, currentUserId: string | undefined) {
  return Boolean(
    requesterUserId &&
      currentUserId &&
      requesterUserId === currentUserId &&
      (role === "requester" || role === "approver"),
  );
}

export function canWriteRequest(role: MembershipRole | null | undefined, requesterUserId: string | undefined, currentUserId: string | undefined) {
  return canManageAnyRequest(role) || canWriteOwnRequest(role, requesterUserId, currentUserId);
}
