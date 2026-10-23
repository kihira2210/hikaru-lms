import svgPaths from "../../imports/svg-ytjeqgev2s";
import { Button } from "../ui/button";
import { LogOut } from "lucide-react";

interface NavigationProps {
  onNavigate: (page: string) => void;
  onSignOut: () => void;
  currentPage: string;
  isAdmin?: boolean;
}

export default function Navigation({ onNavigate, onSignOut, currentPage, isAdmin = false }: NavigationProps) {
  const adminMenuItems = [
    { id: "home", label: "Home" },
    { id: "organization", label: "My Organization" },
    { id: "manage-users", label: "Manage Users" },
    { id: "library", label: "Library" },
    { id: "course", label: "Courses" },
    { id: "report", label: "Reports" },
    { id: "quick-create", label: "Quick Create" },
    { id: "settings", label: "Settings" },
  ];

  const userMenuItems = [
    { id: "home", label: "Home" },
    { id: "organization", label: "My Organization" },
    { id: "quick-create", label: "Quick Create" },
    { id: "dashboard", label: "Dashboard" },
    { id: "history", label: "History" },
    { id: "settings", label: "Settings" },
  ];

  const menuItems = isAdmin ? adminMenuItems : userMenuItems;

  return (
    <div className="sticky top-0 z-50 bg-white shadow-[0px_4px_8px_0px_rgba(0,0,0,0.03)]">
      <div className="max-w-[1920px] mx-auto px-[120px] py-[32px] flex items-center justify-between">
        {/* Logo */}
        <div className="flex items-center gap-4 cursor-pointer" onClick={() => onNavigate("home")}>
          <div className="size-[83px] relative">
            <div className="absolute inset-[2.994%]">
              <svg className="block size-full" fill="none" preserveAspectRatio="none" viewBox="0 0 79 79">
                <path d={svgPaths.pde64000} stroke="#49BBBD" strokeWidth="2" />
              </svg>
            </div>
          </div>
          <p className="">
            Hikaru
          </p>
        </div>

        {/* Navigation Menu */}
        <nav className="flex items-center gap-8">
          {menuItems.map((item) => (
            <button
              key={item.id}
              onClick={() => onNavigate(item.id)}
              className={`font-['Poppins',sans-serif] text-[18px] tracking-[0.36px] transition-colors cursor-pointer ${
                currentPage === item.id
                  ? "text-[#49bbbd]"
                  : "text-black hover:text-[#49bbbd]"
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>

        {/* Sign Out Button */}
        <Button
          onClick={onSignOut}
          className="h-[50px] px-6 rounded-[80px] bg-white text-[#5b5b5b] hover:bg-gray-50 shadow-[0px_20px_24px_0px_rgba(0,0,0,0.03)] border border-gray-200 cursor-pointer"
        >
          <LogOut className="size-4 mr-2" />
          Sign Out
        </Button>
      </div>
    </div>
  );
}
