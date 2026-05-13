import { NavLink, Outlet } from "react-router-dom";

import { useAuth } from "@/features/auth/auth-context";
import { useOrganization } from "@/features/organizations/organization-context";
import { canAccessApprovals, canAccessSourcing, canCreateRequest, canManageOrganization } from "@/shared/lib/permissions";
import { initials } from "@/shared/lib/format";
import { OrganizationSwitcher } from "@/shared/components/layout/OrganizationSwitcher";
import type { MembershipRole } from "@/shared/types/api";

const navItems: Array<{ to: string; label: string; canAccess?: (role: MembershipRole | null) => boolean }> = [
  { to: "/app/dashboard", label: "Dashboard" },
  { to: "/app/requests", label: "Requests", canAccess: canCreateRequest },
  { to: "/app/approvals", label: "Approvals", canAccess: canAccessApprovals },
  { to: "/app/rfqs", label: "RFQs", canAccess: canAccessSourcing },
  { to: "/app/quotations", label: "Quotations", canAccess: canAccessSourcing },
  { to: "/app/awards", label: "Awards", canAccess: canAccessSourcing },
  { to: "/app/vendors", label: "Vendors", canAccess: canAccessSourcing },
  { to: "/app/members", label: "Members", canAccess: canManageOrganization },
  { to: "/app/activity", label: "Activity" },
  { to: "/app/settings", label: "Settings" },
];

export function AppShell() {
  const { user, logout } = useAuth();
  const { activeOrganization } = useOrganization();
  const activeRole = activeOrganization?.role ?? null;
  const visibleNavItems = navItems.filter((item) => !item.canAccess || item.canAccess(activeRole));

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand-block">
          <div className="brand-mark">PF</div>
          <div>
            <strong>ProcureFlow</strong>
            <span>Sourcing workspace</span>
          </div>
        </div>

        <nav className="sidebar-nav" aria-label="Primary navigation">
          {visibleNavItems.map((item) => (
            <NavLink key={item.to} to={item.to}>
              {item.label}
            </NavLink>
          ))}
        </nav>
      </aside>

      <div className="workspace">
        <header className="topbar">
          <OrganizationSwitcher />
          <div className="user-menu">
            <div className="avatar" aria-hidden="true">
              {initials(user?.full_name)}
            </div>
            <div>
              <strong>{user?.full_name}</strong>
              <span>{user?.email}</span>
            </div>
            <button type="button" onClick={logout}>
              Sign out
            </button>
          </div>
        </header>

        <main className="main-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
