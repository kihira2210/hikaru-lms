import { Mail, Shield, User } from "lucide-react";
import { Button } from "../ui/button";
import { Badge } from "../ui/badge";
import { Avatar, AvatarFallback } from "../ui/avatar";
import { ADMIN_SYSTEM_ROLES, type AdminSystemRole, type AdminUserDto } from "../../services/adminApi";
import { formatUserRole } from "../../services/userApi";

interface AdminUserRowProps {
  user: AdminUserDto;
  /** True while a status/role request for this user is in flight. */
  isBusy: boolean;
  /** True for the signed-in admin (backend forbids self-modification). */
  isSelf: boolean;
  onToggleStatus: (user: AdminUserDto) => void;
  onChangeRole: (user: AdminUserDto, role: AdminSystemRole) => void;
}

/** Badge background per system role. */
const ROLE_COLORS: Record<string, string> = {
  SYS_ADMIN: "bg-[#e63946]",
  ORG_ADMIN: "bg-[#f48c06]",
  TEACHER: "bg-[#49bbbd]",
  STUDENT: "bg-[#545ae8]",
};

/** Builds up to two initials from a display name. */
const initialsOf = (name: string) =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]!.toUpperCase()).join("") || "U";

/**
 * One row of the admin user table: identity, role badge + role selector,
 * account status and the lock/unlock action.
 * @param props - User row, busy/self flags and action callbacks.
 */
export default function AdminUserRow({ user, isBusy, isSelf, onToggleStatus, onChangeRole }: AdminUserRowProps) {
  const displayName = user.fullName?.trim() || user.username;
  const isActive = user.status === "ACTIVE";
  const isAdminRole = user.role === "SYS_ADMIN" || user.isSystemAdmin;
  const RoleIcon = isAdminRole ? Shield : User;
  const locked = isBusy || isSelf;

  return (
    <div className="grid grid-cols-6 gap-4 p-6 items-center hover:bg-gray-50 transition-colors" data-testid={`admin-user-row-${user.id}`}>
      <div className="flex items-center gap-3">
        <Avatar>
          <AvatarFallback className="bg-[#49bbbd] text-white">{initialsOf(displayName)}</AvatarFallback>
        </Avatar>
        <p className="font-['Poppins',sans-serif] text-[16px] text-[#252641]">{displayName}</p>
      </div>
      <div className="flex items-center gap-2">
        <Mail className="size-4 text-[#696984]" />
        <p className="font-['Poppins',sans-serif] text-[14px] text-[#696984]">{user.email}</p>
      </div>
      <div>
        <Badge className={`${ROLE_COLORS[user.role] ?? "bg-gray-400"} flex items-center gap-2 w-fit`}>
          <RoleIcon className="size-3" />
          {formatUserRole(user)}
        </Badge>
      </div>
      <select
        value={user.role}
        disabled={locked}
        onChange={(e) => onChangeRole(user, e.target.value as AdminSystemRole)}
        style={{ height: 40, borderRadius: 8, border: "1px solid #e5e7eb", padding: "0 8px", background: "white" }}
        title={isSelf ? "You cannot change your own role" : "Change role"}
        data-testid={`admin-user-role-select-${user.id}`}
      >
        {ADMIN_SYSTEM_ROLES.map((role) => (
          <option key={role} value={role}>
            {formatUserRole({ role, isSystemAdmin: false })}
          </option>
        ))}
      </select>
      <Badge
        variant={isActive ? "default" : "secondary"}
        className={isActive ? "bg-[#49bbbd] w-fit" : "w-fit"}
        data-testid={`admin-user-status-${user.id}`}
      >
        {user.status}
      </Badge>
      <Button
        variant="outline"
        size="sm"
        disabled={locked}
        onClick={() => onToggleStatus(user)}
        className="w-fit"
        data-testid={`admin-user-toggle-status-btn-${user.id}`}
      >
        {isActive ? "Lock" : "Unlock"}
      </Button>
    </div>
  );
}
