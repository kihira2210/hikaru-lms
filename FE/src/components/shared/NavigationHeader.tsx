import Logo from "../../assets/Home-logo.png";
import Avatar from "../../assets/Lina-avatar.png";
import { tokenStorage } from "../../services/httpClient";
import { getCurrentUserRole, isPlatformAdmin } from "../../services/permissions";
import { ChevronDown } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "../ui/dropdown-menu";

interface NavigationHeaderProps {
  onNavigate: (page: string) => void;
  onSignOut: () => void;
  currentPage: string;
  currentUser: { name: string; email?: string; avatar?: string };
  isAdmin?: boolean;
}

export default function NavigationHeader({
  onNavigate,
  onSignOut,
  currentPage,
  currentUser,
  isAdmin = false,
}: NavigationHeaderProps) {
  // Prefer the authenticated session profile over whatever name the page passed in
  const displayName = tokenStorage.getStoredUser() ? tokenStorage.getDisplayName() : currentUser?.name || "User";

  // --- MENU CONFIG ---
  // `platformOnly` items call SYS_ADMIN-only endpoints (/admin/*), so other staff never see them
  const adminMenuItems = [
    { id: "organization", label: "Organizations" },
    { id: "manage-users", label: "Manage Users", platformOnly: true },
    { id: "library", label: "Library" },
    { id: "course", label: "Courses" },
    { id: "report", label: "Reports", platformOnly: true },
    { id: "quick-create", label: "Quick Create" },
    { id: "settings", label: "Settings" },
  ];
  const showPlatformItems = isPlatformAdmin(getCurrentUserRole());

  const userMenuItems = [
    { id: "organization", label: "Organizations" },
    { id: "quick-create", label: "Quick Create" },
    { id: "dashboard", label: "Dashboard" },
    { id: "history", label: "History" },
    { id: "settings", label: "Settings" },
  ];

  const menuItems = isAdmin
    ? adminMenuItems.filter((item) => !item.platformOnly || showPlatformItems)
    : userMenuItems;

  // --- RENDER ---
  return (
    <div className="bg-white h-[114px] shadow-[0px_4px_8px_0px_rgba(0,0,0,0.03)] sticky top-0 w-full z-[4]">
      <div className="max-w-[1920px] mx-auto h-full flex items-center justify-between px-[132px]">
        {/* Logo Section */}
        <button
          onClick={() => onNavigate("home")}
          className="flex items-center cursor-pointer"
        >
          <div className="h-[83px] w-[82px]">
            <img alt="Logo" className="w-full h-full object-cover" src={Logo} />
          </div>
        </button>

        {/* Navigation Items */}
        <nav className="flex items-center gap-8">
          {menuItems.map((item) => (
            <button
              key={item.id}
              onClick={() => onNavigate(item.id)}
              data-testid={`nav-${item.id}`}
              className={`font-['Poppins',sans-serif] text-[22px] tracking-[0.44px] transition-colors hover:text-[#49bbbd] ${
                currentPage === item.id ? "text-[#49bbbd]" : "text-[#5b5b5b] cursor-pointer"
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>

        {/* User Profile Section */}
        <div className="flex items-center gap-4">
          {/* Avatar opens Settings (Profile tab), the single profile view/edit screen */}
          <button
            onClick={() => onNavigate("settings")}
            className="flex items-center gap-3 hover:opacity-80 transition-opacity cursor-pointer"
            data-testid="header-profile-btn"
          >
            <div className="bg-[#d9d9d9] rounded-[60px] size-[63px] overflow-hidden">
              <img
                alt={displayName}
                className="w-full h-full object-cover"
                src={Avatar}
              />
            </div>
            <p className="font-['Poppins',sans-serif] text-[18px] text-black tracking-[0.36px]">
              {displayName}
            </p>
          </button>

          {/* User Dropdown */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className="font-['Font_Awesome_5_Free',sans-serif] text-[18px] text-black hover:text-[#49bbbd] transition-colors cursor-pointer">
                <ChevronDown className="size-5" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-[200px]">
              {menuItems.map((item) => (
                <DropdownMenuItem
                  key={item.id}
                  onClick={() => onNavigate(item.id)}
                  className="cursor-pointer"
                >
                  {item.label}
                </DropdownMenuItem>
              ))}
              <DropdownMenuItem onClick={onSignOut} className="text-red-600 cursor-pointer">
                Sign Out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </div>
  );
}