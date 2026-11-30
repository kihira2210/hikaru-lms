import { useCallback, useEffect, useState } from "react";
import { AlertCircle, Bell, Globe, Shield, User } from "lucide-react";
import NavigationHeader from "../shared/NavigationHeader";
import { Card } from "../ui/card";
import { Button } from "../ui/button";
import { Alert, AlertDescription } from "../ui/alert";
import { userApi, type UserProfileDto } from "../../services/userApi";
import SettingsProfileTab from "./SettingsProfileTab";
import AIQuotaCard from "./AIQuotaCard";
import { NotificationsTab, PlatformTab, SecurityTab } from "./SettingsSecondaryTabs";

type SettingsTab = "profile" | "notifications" | "security" | "platform";

const NAV_ITEMS: { id: SettingsTab; icon: typeof User; label: string }[] = [
  { id: "profile", icon: User, label: "Profile" },
  { id: "notifications", icon: Bell, label: "Notifications" },
  { id: "security", icon: Shield, label: "Security" },
  { id: "platform", icon: Globe, label: "Platform" },
];

const ACTIVE_COLOR = "#56b4b8";

interface UserSettingsProps {
  onNavigate: (page: string, data?: any) => void;
  onSignOut: () => void;
  currentUser: { name: string; email: string; avatar?: string };
  /** Notifies the app shell that the profile name changed (refreshes cached user state). */
  onProfileUpdated?: (fullName: string) => void;
  /** Renders the staff navigation bar (TEACHER, ORG_ADMIN, SYS_ADMIN) instead of the learner one. */
  isAdmin?: boolean;
}

/**
 * Single source of truth for viewing and editing the signed-in user's profile and settings (learners and staff).
 * The profile is loaded from GET /user/me; a left sidebar switches between tabs.
 * @param props - Navigation callbacks, the signed-in user and the profile-updated hook.
 */
export default function UserSettings({ onNavigate, onSignOut, currentUser, onProfileUpdated, isAdmin = false }: UserSettingsProps) {
  const [activeTab, setActiveTab] = useState<SettingsTab>("profile");
  const [hoveredTab, setHoveredTab] = useState<SettingsTab | null>(null);
  const [user, setUser] = useState<UserProfileDto | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  // True while the profile form holds unsaved edits
  const [isProfileDirty, setIsProfileDirty] = useState(false);

  /**
   * Runs a navigation action, asking for confirmation when the profile has unsaved edits.
   * @param action - Navigation to perform once confirmed.
   */
  const guardLeave = (action: () => void) => {
    if (isProfileDirty && !window.confirm("You have unsaved profile changes. Leave without saving?")) return;
    setIsProfileDirty(false);
    action();
  };

  /** Loads the current profile. */
  const load = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      setUser(await userApi.getMe());
    } catch (err) {
      console.error("Failed to load profile", err);
      setError(err instanceof Error && err.message ? err.message : "Failed to load your profile.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  /** Stores the saved profile locally and propagates the new name to the app shell. */
  const handleSaved = (updated: UserProfileDto) => {
    setUser(updated);
    onProfileUpdated?.(updated.fullName);
  };

  const renderPanel = () => {
    if (isLoading) {
      return <div className="py-10 text-center text-gray-500" data-testid="settings-loading">Loading your profile...</div>;
    }
    if (error || !user) {
      return (
        <Alert variant="destructive" data-testid="settings-load-error">
          <AlertCircle />
          <AlertDescription className="flex items-center justify-between gap-4">
            <span>{error ?? "Profile unavailable."}</span>
            <Button variant="outline" size="sm" onClick={() => void load()} data-testid="settings-retry-btn">Retry</Button>
          </AlertDescription>
        </Alert>
      );
    }
    switch (activeTab) {
      case "notifications":
        return <NotificationsTab />;
      case "security":
        return <SecurityTab user={user} onSignOut={onSignOut} />;
      case "platform":
        return <PlatformTab user={user} />;
      default:
        return <SettingsProfileTab user={user} onSaved={handleSaved} onDirtyChange={setIsProfileDirty} />;
    }
  };

  return (
    <div className="min-h-screen bg-white">
      <NavigationHeader
        onNavigate={(page) => guardLeave(() => onNavigate(page))}
        onSignOut={() => guardLeave(onSignOut)}
        currentPage="settings"
        currentUser={currentUser}
        isAdmin={isAdmin}
      />

      <div className="max-w-[1680px] mx-auto px-[120px] py-16">
        <div className="mb-12">
          <h1 className="font-['Poppins',sans-serif] text-[44px] text-[#2f327d] mb-4">Settings</h1>
          <p className="font-['Poppins',sans-serif] text-[20px] text-[#696984]">Manage your profile and account preferences</p>
        </div>

        <div className="grid grid-cols-3 gap-8">
          {/* Left sidebar: the only tab switcher */}
          <div className="col-span-1">
            <Card className="p-6 rounded-[20px] shadow-[0px_18.83px_47.08px_0px_rgba(47,50,125,0.1)]">
              <nav className="space-y-2">
                {NAV_ITEMS.map((item) => {
                  const isActive = item.id === activeTab;
                  const isHovered = !isActive && item.id === hoveredTab;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => item.id !== activeTab && guardLeave(() => setActiveTab(item.id))}
                      onMouseEnter={() => setHoveredTab(item.id)}
                      onMouseLeave={() => setHoveredTab(null)}
                      aria-current={isActive ? "page" : undefined}
                      className="w-full flex items-center gap-3 p-4 rounded-[12px] transition-colors text-left cursor-pointer"
                      style={{
                        backgroundColor: isActive ? ACTIVE_COLOR : isHovered ? "#f3f4f6" : "transparent",
                        color: isActive ? "#ffffff" : "#252641",
                      }}
                      data-testid={`settings-nav-${item.id}`}
                    >
                      <item.icon className="size-5" style={{ color: isActive ? "#ffffff" : ACTIVE_COLOR }} />
                      <span className="font-['Poppins',sans-serif] text-[18px]">{item.label}</span>
                    </button>
                  );
                })}
              </nav>
            </Card>
            {!isAdmin && <AIQuotaCard />}
          </div>

          {/* Right panel */}
          <div className="col-span-2">{renderPanel()}</div>
        </div>
      </div>
    </div>
  );
}
