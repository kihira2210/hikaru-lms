import type { ReactNode } from "react";
import AdminOrganizations from "./AdminOrganizations";
import AdminManageUsers from "./AdminManageUsers";
import AdminReport from "./AdminReport";

interface AdminWorkspaceProps {
  /** Current App page ID. */
  page: string;
  /** Navigation callbacks and signed-in user shared by every admin screen. */
  common: {
    onNavigate: (page: string, data?: any) => void;
    onSignOut: () => void;
    currentUser: { name: string; email: string; avatar?: string };
  };
  /** Pre-built settings screen. */
  settings: ReactNode;
}

/**
 * Admin workspace router: Organizations, Manage Users, Reports (landing page) and Settings.
 * @param props - Current page, shared props and the settings element.
 * @returns The admin screen of the page.
 */
export default function AdminWorkspace({ page, common, settings }: AdminWorkspaceProps) {
  switch (page) {
    case "organization":
      return <AdminOrganizations {...common} />;
    case "manage-users":
      return <AdminManageUsers {...common} />;
    case "settings":
    case "profile":
      return <>{settings}</>;
    default:
      return <AdminReport {...common} />;
  }
}
