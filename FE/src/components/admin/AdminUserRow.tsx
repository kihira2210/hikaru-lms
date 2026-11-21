import { Mail, Shield, User } from "lucide-react";
import { Button } from "../ui/button";
import { Badge } from "../ui/badge";
import { Avatar, AvatarFallback } from "../ui/avatar";
import type { AdminSystemRole, AdminUserDto } from "../../services/adminApi";

interface AdminUserRowProps {
  user: AdminUserDto;
  /** True while a status/role request for this user is in flight. */
  isBusy: boolean;
  /** True for the signed-in admin (backend forbids self-modification). */
  isSelf: boolean;
  onToggleStatus: (user: AdminUserDto) => void;
  onChangeRole: (user: AdminUserDto, role: AdminSystemRole) => void;
}

/** Builds up to two initials from a display name. */
const initialsOf = (name: string) =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]!.toUpperCase()).join("") || "U";

/**
 * One row of the admin user table: identity, workspace badge (Admin / User),
 * the grant/revoke Admin toggle, account status and the lock/unlock action.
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
        <Badge className={`${isAdminRole ? "bg-[#e63946]" : "bg-[#49bbbd]"} flex items-center gap-2 w-fit`}>
          <RoleIcon className="size-3" />
          {isAdminRole ? "Admin" : "User"}
        </Badge>
      </div>
      <Button
        variant="outline"
        size="sm"
        disabled={locked}
        onClick={() => onChangeRole(user, isAdminRole ? "STUDENT" : "SYS_ADMIN")}
        className="w-fit"
        style={isAdminRole ? { color: "#e63946" } : undefined}
        title={isSelf ? "You cannot change your own admin access" : undefined}
        data-testid={`admin-user-toggle-admin-btn-${user.id}`}
      >
        {isAdminRole ? "Revoke Admin" : "Make Admin"}
      </Button>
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
