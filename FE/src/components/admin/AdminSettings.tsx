import { useState } from "react";
import NavigationHeader from "../shared/NavigationHeader";
import { User, Bell, Shield, Globe, Mail } from "lucide-react";
import { Card } from "../ui/card";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { Switch } from "../ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../ui/tabs";

interface AdminSettingsProps {
  onNavigate: (page: string) => void;
  onSignOut?: () => void;
  currentUser?: { name: string; email: string; avatar?: string };
}

export default function AdminSettings({ onNavigate, onSignOut, currentUser }: AdminSettingsProps) {
  const [currentPage] = useState("settings");
  const [emailNotifications, setEmailNotifications] = useState(true);
  const [pushNotifications, setPushNotifications] = useState(true);
  const [weeklyReports, setWeeklyReports] = useState(false);

  return (
    <div className="min-h-screen bg-white">
      <NavigationHeader 
        onNavigate={onNavigate} 
        onSignOut={onSignOut ?? (() => {})} 
        currentPage="settings" 
        currentUser={currentUser ?? { name: "Admin" }}
        isAdmin={true}
      />

      <div className="max-w-[1680px] mx-auto px-[120px] py-16">
        {/* Header */}
        <div className="mb-12">
          <h1 className="font-['Poppins',sans-serif] text-[44px] text-[#2f327d] mb-4">
            Settings
          </h1>
          <p className="font-['Poppins',sans-serif] text-[20px] text-[#696984]">
            Manage your account and platform preferences
          </p>
        </div>

        <div className="grid grid-cols-3 gap-8">
          {/* Settings Navigation */}
          <div className="col-span-1">
            <Card className="p-6 rounded-[20px] shadow-[0px_18.83px_47.08px_0px_rgba(47,50,125,0.1)]">
              <nav className="space-y-2">
                {[
                  { icon: User, label: "Profile" },
                  { icon: Bell, label: "Notifications" },
                  { icon: Shield, label: "Security" },
                  { icon: Globe, label: "Platform" },
                ].map((item, index) => (
                  <button
                    key={index}
                    className="w-full flex items-center gap-3 p-4 rounded-[12px] hover:bg-[#49bbbd] hover:bg-opacity-10 transition-colors text-left"
                  >
                    <item.icon className="size-5 text-[#49bbbd]" />
                    <span className="font-['Poppins',sans-serif] text-[18px] text-[#252641]">
                      {item.label}
                    </span>
                  </button>
                ))}
              </nav>
            </Card>
          </div>

          {/* Settings Content */}
          <div className="col-span-2">
            <Tabs defaultValue="profile" className="w-full">
              <TabsList className="mb-6 w-full">
                <TabsTrigger value="profile">Profile</TabsTrigger>
                <TabsTrigger value="notifications">Notifications</TabsTrigger>
                <TabsTrigger value="security">Security</TabsTrigger>
                <TabsTrigger value="platform">Platform</TabsTrigger>
              </TabsList>

              <TabsContent value="profile">
                <Card className="p-8 rounded-[20px] shadow-[0px_18.83px_47.08px_0px_rgba(47,50,125,0.1)]">
                  <h2 className="font-['Poppins',sans-serif] text-[24px] text-[#252641] mb-6">
                    Profile Information
                  </h2>
                  <form className="space-y-6">
                    <div className="space-y-2">
                      <Label>Full Name</Label>
                      <Input
                        defaultValue="Admin User"
                        className="h-[60px] rounded-[12px]"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Email</Label>
                      <Input
                        type="email"
                        defaultValue="admin@example.com"
                        className="h-[60px] rounded-[12px]"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Role</Label>
                      <Input
                        defaultValue="Platform Administrator"
                        disabled
                        className="h-[60px] rounded-[12px]"
                      />
                    </div>
                    <Button className="w-full h-[60px] rounded-[12px] bg-[#49bbbd] hover:bg-[#3a9a9c]">
                      Save Changes
                    </Button>
                  </form>
                </Card>
              </TabsContent>

              <TabsContent value="notifications">
                <Card className="p-8 rounded-[20px] shadow-[0px_18.83px_47.08px_0px_rgba(47,50,125,0.1)]">
                  <h2 className="font-['Poppins',sans-serif] text-[24px] text-[#252641] mb-6">
                    Notification Preferences
                  </h2>
                  <div className="space-y-6">
                    <div className="flex items-center justify-between p-4 bg-gray-50 rounded-[12px]">
                      <div className="flex items-center gap-3">
                        <Mail className="size-5 text-[#49bbbd]" />
                        <div>
                          <p className="font-['Poppins',sans-serif] text-[18px] text-[#252641]">
                            Email Notifications
                          </p>
                          <p className="font-['Poppins',sans-serif] text-[14px] text-[#696984]">
                            Receive email updates about platform activity
                          </p>
                        </div>
                      </div>
                      <Switch
                        checked={emailNotifications}
                        onCheckedChange={setEmailNotifications}
                      />
                    </div>

                    <div className="flex items-center justify-between p-4 bg-gray-50 rounded-[12px]">
                      <div className="flex items-center gap-3">
                        <Bell className="size-5 text-[#49bbbd]" />
                        <div>
                          <p className="font-['Poppins',sans-serif] text-[18px] text-[#252641]">
                            Push Notifications
                          </p>
                          <p className="font-['Poppins',sans-serif] text-[14px] text-[#696984]">
                            Get push notifications for important events
                          </p>
                        </div>
                      </div>
                      <Switch
                        checked={pushNotifications}
                        onCheckedChange={setPushNotifications}
                      />
                    </div>

                    <div className="flex items-center justify-between p-4 bg-gray-50 rounded-[12px]">
                      <div className="flex items-center gap-3">
                        <Mail className="size-5 text-[#49bbbd]" />
                        <div>
                          <p className="font-['Poppins',sans-serif] text-[18px] text-[#252641]">
                            Weekly Reports
                          </p>
                          <p className="font-['Poppins',sans-serif] text-[14px] text-[#696984]">
                            Receive weekly platform performance reports
                          </p>
                        </div>
                      </div>
                      <Switch
                        checked={weeklyReports}
                        onCheckedChange={setWeeklyReports}
                      />
                    </div>
                  </div>
                </Card>
              </TabsContent>

              <TabsContent value="security">
                <Card className="p-8 rounded-[20px] shadow-[0px_18.83px_47.08px_0px_rgba(47,50,125,0.1)]">
                  <h2 className="font-['Poppins',sans-serif] text-[24px] text-[#252641] mb-6">
                    Security Settings
                  </h2>
                  <form className="space-y-6">
                    <div className="space-y-2">
                      <Label>Current Password</Label>
                      <Input
                        type="password"
                        placeholder="Enter current password"
                        className="h-[60px] rounded-[12px]"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>New Password</Label>
                      <Input
                        type="password"
                        placeholder="Enter new password"
                        className="h-[60px] rounded-[12px]"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Confirm New Password</Label>
                      <Input
                        type="password"
                        placeholder="Confirm new password"
                        className="h-[60px] rounded-[12px]"
                      />
                    </div>
                    <Button className="w-full h-[60px] rounded-[12px] bg-[#49bbbd] hover:bg-[#3a9a9c]">
                      Update Password
                    </Button>
                  </form>
                </Card>
              </TabsContent>

              <TabsContent value="platform">
                <Card className="p-8 rounded-[20px] shadow-[0px_18.83px_47.08px_0px_rgba(47,50,125,0.1)]">
                  <h2 className="font-['Poppins',sans-serif] text-[24px] text-[#252641] mb-6">
                    Platform Settings
                  </h2>
                  <form className="space-y-6">
                    <div className="space-y-2">
                      <Label>Platform Name</Label>
                      <Input
                        defaultValue="TOTC Learning Platform"
                        className="h-[60px] rounded-[12px]"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Default Organization</Label>
                      <Input
                        defaultValue="Tech Academy"
                        className="h-[60px] rounded-[12px]"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Time Zone</Label>
                      <Input
                        defaultValue="UTC-5 (Eastern Time)"
                        className="h-[60px] rounded-[12px]"
                      />
                    </div>
                    <Button className="w-full h-[60px] rounded-[12px] bg-[#49bbbd] hover:bg-[#3a9a9c]">
                      Save Platform Settings
                    </Button>
                  </form>
                </Card>
              </TabsContent>
            </Tabs>
          </div>
        </div>
      </div>
    </div>
  );
}
