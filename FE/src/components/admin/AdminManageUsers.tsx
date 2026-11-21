import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { AlertCircle, Search } from "lucide-react";
import NavigationHeader from "../shared/NavigationHeader";
import { Card } from "../ui/card";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Alert, AlertDescription } from "../ui/alert";
import AdminUserRow from "./AdminUserRow";
import {
  getAdminUsers,
  updateAdminUserRole,
  updateAdminUserStatus,
  type AdminSystemRole,
  type AdminUserDto,
} from "../../services/adminApi";
import { formatUserRole } from "../../services/userApi";
import { tokenStorage } from "../../services/httpClient";

/** Page size of the user directory (backend caps `limit` at 100). */
const USER_PAGE_SIZE = 100;

const TABLE_HEADERS = ["User", "Email", "Workspace", "Admin Access", "Status", "Actions"];

/** Two-workspace model shown above the user table (course rights are contextual, not global). */
const ROLE_TIERS = [
  {
    label: "User",
    color: "#49bbbd",
    summary: "Learns, creates personal content, and owns or co-teaches organizations/courses (Owner / Co-Instructor / Student per course).",
  },
  { label: "Admin", color: "#e63946", summary: "Platform oversight: organizations, user accounts, admin access and system reports." },
];

interface AdminManageUsersProps {
  onNavigate: (page: string) => void;
  onSignOut?: () => void;
  currentUser?: { name: string; email: string; avatar?: string };
}

/** Extracts a readable message from an unknown error. */
const errorMessage = (err: unknown, fallback: string) => (err instanceof Error && err.message ? err.message : fallback);

/**
 * System-admin user directory (GET /admin/users) with client-side search
 * and lock/unlock + role assignment actions.
 * @param props - Navigation callbacks and the signed-in admin.
 */
export default function AdminManageUsers({ onNavigate, onSignOut, currentUser }: AdminManageUsersProps) {
  const [users, setUsers] = useState<AdminUserDto[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyUserId, setBusyUserId] = useState<string | null>(null);
  const selfId = useMemo(() => tokenStorage.getStoredUser()?.id, []);

  /** Loads the first page of users (newest first). */
  const load = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const result = await getAdminUsers({ page: 1, limit: USER_PAGE_SIZE });
      setUsers(result.items);
    } catch (err) {
      console.error("Failed to load users", err);
      setError(errorMessage(err, "Failed to load users."));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  /** Filters by full name, username, email or role (raw value or display label). */
  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return users;
    return users.filter((u) =>
      [u.fullName ?? "", u.username, u.email, u.role, formatUserRole(u)].some((field) => field.toLowerCase().includes(q)),
    );
  }, [users, searchQuery]);

  /** Replaces a user row with the server response. */
  const replaceUser = (updated: AdminUserDto) =>
    setUsers((prev) => prev.map((u) => (u.id === updated.id ? { ...u, ...updated } : u)));

  /**
   * Runs a mutation for one user while showing busy state and toast feedback.
   * @param userId - Target user ID.
   * @param action - Request returning the updated user.
   * @param successMessage - Toast shown on success.
   */
  const runUserAction = async (userId: string, action: () => Promise<AdminUserDto>, successMessage: string) => {
    setBusyUserId(userId);
    try {
      replaceUser(await action());
      toast.success(successMessage);
    } catch (err) {
      toast.error(errorMessage(err, "The update failed. Please try again."));
    } finally {
      setBusyUserId(null);
    }
  };

  const handleToggleStatus = (user: AdminUserDto) => {
    const next = user.status === "ACTIVE" ? "LOCKED" : "ACTIVE";
    void runUserAction(user.id, () => updateAdminUserStatus(user.id, next), `${user.email} is now ${next}.`);
  };

  const handleChangeRole = (user: AdminUserDto, role: AdminSystemRole) => {
    if (role === user.role) return;
    const granting = role === "SYS_ADMIN";
    const question = granting ? `Grant Admin access to ${user.email}?` : `Revoke Admin access from ${user.email}?`;
    if (!window.confirm(question)) return;
    const message = granting ? `${user.email} is now an Admin.` : `${user.email} is now a regular User.`;
    void runUserAction(user.id, () => updateAdminUserRole(user.id, role), message);
  };

  const renderBody = () => {
    if (isLoading) {
      return <div className="p-10 text-center text-gray-500" data-testid="admin-users-loading">Loading users...</div>;
    }
    if (error) {
      return (
        <div className="p-6">
          <Alert variant="destructive" data-testid="admin-users-error">
            <AlertCircle />
            <AlertDescription className="flex items-center justify-between gap-4">
              <span>{error}</span>
              <Button variant="outline" size="sm" onClick={() => void load()} data-testid="admin-users-retry-btn">Retry</Button>
            </AlertDescription>
          </Alert>
        </div>
      );
    }
    if (filteredUsers.length === 0) {
      return <div className="p-10 text-center text-gray-500" data-testid="admin-users-empty">No users found.</div>;
    }
    return filteredUsers.map((user) => (
      <AdminUserRow
        key={user.id}
        user={user}
        isBusy={busyUserId === user.id}
        isSelf={user.id === selfId}
        onToggleStatus={handleToggleStatus}
        onChangeRole={handleChangeRole}
      />
    ));
  };

  return (
    <div className="min-h-screen bg-white">
      <NavigationHeader
        onNavigate={onNavigate}
        onSignOut={onSignOut ?? (() => {})}
        currentPage="manage-users"
        currentUser={currentUser ?? { name: "Admin" }}
        isAdmin={true}
      />

      <div className="max-w-[1680px] mx-auto px-[120px] py-16">
        {/* Header */}
        <div className="mb-12">
          <h1 className="font-['Poppins',sans-serif] text-[44px] text-[#2f327d] mb-4">Manage Users</h1>
          <p className="font-['Poppins',sans-serif] text-[20px] text-[#696984]">
            View and manage all users across organizations
          </p>
        </div>

        {/* Search */}
        <div className="flex gap-4 mb-8">
          <div className="flex-1 relative">
            <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 size-5 text-[#696984]" />
            <Input
              placeholder="Search by name, email or role..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="h-[60px] pl-12 rounded-[80px]"
              data-testid="admin-users-search-input"
            />
          </div>
        </div>

        {/* Role hierarchy legend */}
        <div
          className="mb-8"
          style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 16 }}
          data-testid="admin-users-role-legend"
        >
          {ROLE_TIERS.map((tier) => (
            <div
              key={tier.label}
              style={{ borderLeft: `4px solid ${tier.color}`, background: "#f9fafb", borderRadius: 12, padding: "12px 16px" }}
            >
              <p className="font-['Poppins',sans-serif] text-[16px] text-[#252641] mb-1">{tier.label}</p>
              <p className="font-['Poppins',sans-serif] text-[14px] text-[#696984]">{tier.summary}</p>
            </div>
          ))}
        </div>

        {/* Users Table */}
        <Card className="rounded-[20px] shadow-[0px_18.83px_47.08px_0px_rgba(47,50,125,0.1)] overflow-hidden">
          <div className="divide-y">
            <div className="grid grid-cols-6 gap-4 p-6 bg-[#9DCCFF] bg-opacity-10">
              {TABLE_HEADERS.map((header) => (
                <p key={header} className="font-['Poppins',sans-serif] text-[16px] text-[#252641]">{header}</p>
              ))}
            </div>
            {renderBody()}
          </div>
        </Card>
      </div>
    </div>
  );
}
