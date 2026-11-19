import { useState } from "react";
import NavigationHeader from "./NavigationHeader";
import Footer from "./Footer";
import { Card } from "../ui/card";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { Textarea } from "../ui/textarea";
import { Camera } from "lucide-react";
import Avatar from "../../assets/Lina-avatar.png";
import { tokenStorage } from "../../services/httpClient";

interface UserProfileProps {
  onNavigate: (page: string) => void;
  onSignOut: () => void;
  currentUser: { name: string; email: string; avatar?: string };
  isAdmin: boolean;
}

export default function UserProfile({ onNavigate, onSignOut, currentUser, isAdmin }: UserProfileProps) {
  // --- STATE ---
  const [isEditing, setIsEditing] = useState(false);
  const [formData, setFormData] = useState({
    name: currentUser.name,
    email: currentUser.email,
    username: tokenStorage.getStoredUser()?.username ?? "",
    phone: "+1 234 567 8900",
    bio: isAdmin
      ? "Platform administrator managing multiple organizations and ensuring smooth operations."
      : "Passionate learner exploring web development, design, and new technologies.",
    location: "New York, USA",
    website: "https://example.com",
  });

  // --- HANDLERS ---
  const handleSave = () => {
    // Save logic here (e.g., API call)
    setIsEditing(false);
  };

  // --- RENDER ---
  return (
    <div className="min-h-screen bg-white flex flex-col">
      <NavigationHeader
        onNavigate={onNavigate}
        onSignOut={onSignOut}
        currentPage="profile"
        currentUser={currentUser}
        isAdmin={isAdmin}
      />

      <div className="flex-1 py-16">
        <div className="max-w-[1200px] mx-auto px-[120px]">
          {/* Header */}
          <div className="mb-12">
            <h1 className="font-['Poppins',sans-serif] text-[44px] text-[#2f327d] mb-4">
              {isEditing ? "Edit Profile" : "User Information"}
            </h1>
            <p className="font-['Poppins',sans-serif] text-[20px] text-[#696984]">
              {isEditing ? "Update your personal information" : "View and manage your profile"}
            </p>
          </div>

          <Card className="p-8 rounded-[20px] shadow-[0px_18.83px_47.08px_0px_rgba(47,50,125,0.1)]">
            {/* Avatar Section */}
            <div className="flex items-center gap-8 mb-8 pb-8 border-b">
              <div className="relative">
                <div className="bg-[#d9d9d9] rounded-full size-[120px] overflow-hidden">
                  <img
                    alt={formData.name}
                    className="w-full h-full object-cover"
                    src={Avatar}
                  />
                </div>
                {isEditing && (
                  <button className="absolute bottom-0 right-0 bg-[#49bbbd] rounded-full p-3 hover:bg-[#3a9a9c] transition-colors">
                    <Camera className="size-5 text-white" />
                  </button>
                )}
              </div>
              <div>
                <h2 className="font-['Poppins',sans-serif] text-[32px] text-[#252641] mb-2">
                  {formData.name}
                </h2>
                <p className="font-['Poppins',sans-serif] text-[18px] text-[#696984] mb-1">
                  {formData.email}
                </p>
                <p className="font-['Poppins',sans-serif] text-[16px] text-[#49bbbd]">
                  {isAdmin ? "Platform Administrator" : "Student"}
                </p>
              </div>
            </div>

            {/* Profile Form */}
            <form className="space-y-6">
              <div className="grid grid-cols-2 gap-6">
                <div className="space-y-2">
                  <Label>Full Name</Label>
                  <Input
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    disabled={!isEditing}
                    className="h-[60px] rounded-[12px]"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Username</Label>
                  <Input
                    value={formData.username}
                    onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                    disabled={!isEditing}
                    className="h-[60px] rounded-[12px]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-6">
                <div className="space-y-2">
                  <Label>Email Address</Label>
                  <Input
                    type="email"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    disabled={!isEditing}
                    className="h-[60px] rounded-[12px]"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Phone Number</Label>
                  <Input
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    disabled={!isEditing}
                    className="h-[60px] rounded-[12px]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-6">
                <div className="space-y-2">
                  <Label>Location</Label>
                  <Input
                    value={formData.location}
                    onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                    disabled={!isEditing}
                    className="h-[60px] rounded-[12px]"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Website</Label>
                  <Input
                    value={formData.website}
                    onChange={(e) => setFormData({ ...formData, website: e.target.value })}
                    disabled={!isEditing}
                    className="h-[60px] rounded-[12px]"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label>Bio</Label>
                <Textarea
                  value={formData.bio}
                  onChange={(e) => setFormData({ ...formData, bio: e.target.value })}
                  disabled={!isEditing}
                  className="min-h-[120px] rounded-[12px]"
                />
              </div>

              {/* Action Buttons */}
              <div className="flex gap-4 pt-4">
                {isEditing ? (
                  <>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setIsEditing(false)}
                      className="flex-1 h-[60px] rounded-[12px]"
                    >
                      Cancel
                    </Button>
                    <Button
                      type="button"
                      onClick={handleSave}
                      className="flex-1 h-[60px] rounded-[12px] bg-[#49bbbd] hover:bg-[#3a9a9c]"
                    >
                      Save Changes
                    </Button>
                  </>
                ) : (
                  <Button
                    type="button"
                    onClick={() => setIsEditing(true)}
                    className="w-full h-[60px] rounded-[12px] bg-[#49bbbd] hover:bg-[#3a9a9c]"
                  >
                    Edit Profile
                  </Button>
                )}
              </div>
            </form>
          </Card>
        </div>
      </div>

      <Footer />
    </div>
  );
}