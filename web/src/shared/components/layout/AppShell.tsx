import { useEffect, useRef } from "react";
import { NavLink, Outlet, ScrollRestoration, useLocation } from "react-router-dom";

import { useAuth } from "@/features/auth/auth-context";
import { useOrganization } from "@/features/organizations/organization-context";
import { canAccessApprovals, canAccessSourcing, canCreateRequest, canManageOrganization } from "@/shared/lib/permissions";
import { initials } from "@/shared/lib/format";
import { Brand } from "@/shared/components/layout/Brand";
import { NavDrawer } from "@/shared/components/layout/NavDrawer";
import { OrganizationSwitcher } from "@/shared/components/layout/OrganizationSwitcher";
import { Icon, type IconName } from "@/shared/components/ui/Icon";
import { useMediaQuery } from "@/shared/hooks/useMediaQuery";
import type { MembershipRole } from "@/shared/types/api";

const navItems: Array<{ to: string; label: string; icon: IconName; canAccess?: (role: MembershipRole | null) => boolean }> = [
  { to: "/app/dashboard", label: "Dashboard", icon: "dashboard" },
  { to: "/app/requests", label: "Requests", icon: "requests", canAccess: canCreateRequest },
  { to: "/app/approvals", label: "Approvals", icon: "approvals", canAccess: canAccessApprovals },
  { to: "/app/rfqs", label: "RFQs", icon: "rfqs", canAccess: canAccessSourcing },
  { to: "/app/quotations", label: "Quotations", icon: "quotations", canAccess: canAccessSourcing },
  { to: "/app/awards", label: "Awards", icon: "awards", canAccess: canAccessSourcing },
  { to: "/app/vendors", label: "Vendors", icon: "vendors", canAccess: canAccessSourcing },
  { to: "/app/members", label: "Members", icon: "members", canAccess: canManageOrganization },
  { to: "/app/activity", label: "Activity", icon: "activity" },
  { to: "/app/settings", label: "Settings", icon: "settings" },
];

export function AppShell() {
  const { user, logout } = useAuth();
  const { activeOrganization } = useOrganization();
  const activeRole = activeOrganization?.role ?? null;
  const visibleNavItems = navItems.filter((item) => !item.canAccess || item.canAccess(activeRole));

  const isNarrow = useMediaQuery("(max-width: 1080px)");
  const { pathname } = useLocation();
  const mainRef = useRef<HTMLElement>(null);
  const focusedPathRef = useRef(pathname);

  // Route changes do not move focus on their own, which strands keyboard and
  // screen reader users on a link that may no longer exist.
  useEffect(() => {
    if (focusedPathRef.current !== pathname) {
      focusedPathRef.current = pathname;
      mainRef.current?.focus({ preventScroll: true });
    }
  }, [pathname]);

  const navigation = (
    <>
      <Brand />
      <nav className="sidebar-nav" aria-label="Primary navigation">
        {visibleNavItems.map((item) => (
          <NavLink key={item.to} to={item.to} viewTransition>
            <Icon name={item.icon} />
            {item.label}
          </NavLink>
        ))}
      </nav>
    </>
  );

  return (
    <div className="app-shell">
      {isNarrow ? null : <aside className="sidebar">{navigation}</aside>}

      <div className="workspace">
        <header className="topbar">
          {isNarrow ? <NavDrawer>{navigation}</NavDrawer> : null}
          <OrganizationSwitcher />
          <div className="user-menu">
            <div className="avatar" aria-hidden="true">
              {initials(user?.full_name)}
            </div>
            <div className="user-identity">
              <strong>{user?.full_name}</strong>
              <span>{user?.email}</span>
            </div>
            <button type="button" onClick={logout}>
              Sign out
            </button>
          </div>
        </header>

        <main className="main-content" ref={mainRef} tabIndex={-1}>
          <Outlet />
        </main>
      </div>
      <ScrollRestoration />
    </div>
  );
}
