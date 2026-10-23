import { useState } from "react";
import NavigationHeader from "../shared/NavigationHeader";
import { Building2, Users, BookOpen, Plus, Settings } from "lucide-react";
import { Card } from "../ui/card";
import { Button } from "../ui/button";
import { Badge } from "../ui/badge";

interface AdminMyOrganizationProps {
  onNavigate: (page: string) => void;
  onSignOut?: () => void;
  currentUser?: { name: string; email: string; avatar?: string };
}

export default function AdminMyOrganization({ onNavigate, onSignOut, currentUser }: AdminMyOrganizationProps) {
  const [currentPage] = useState("organization");

  const organizations = [
    {
      id: 1,
      name: "Tech Academy",
      members: 342,
      courses: 45,
      status: "active",
      description: "Premier technology education institution",
    },
    {
      id: 2,
      name: "Business Institute",
      members: 567,
      courses: 78,
      status: "active",
      description: "Professional business training center",
    },
    {
      id: 3,
      name: "Code School",
      members: 234,
      courses: 32,
      status: "active",
      description: "Learn coding from scratch",
    },
    {
      id: 4,
      name: "Design Hub",
      members: 189,
      courses: 28,
      status: "pending",
      description: "Creative design courses for professionals",
    },
  ];

  return (
    <div className="min-h-screen bg-white">
      <NavigationHeader 
        onNavigate={onNavigate} 
        onSignOut={onSignOut ?? (() => {})} 
        currentPage="organization" 
        currentUser={currentUser ?? { name: "Admin" }}
        isAdmin={true}
      />

      <div className="max-w-[1680px] mx-auto px-[120px] py-16">
        {/* Header */}
        <div className="flex items-center justify-between mb-12">
          <div>
            <h1 className="font-['Poppins',sans-serif] text-[44px] text-[#2f327d] mb-4">
              My Organizations
            </h1>
            <p className="font-['Poppins',sans-serif] text-[20px] text-[#696984]">
              Manage all organizations in your platform
            </p>
          </div>
          <Button className="h-[60px] px-8 rounded-[12px] bg-[#49bbbd] hover:bg-[#3a9a9c]">
            <Plus className="size-5 mr-2" />
            Add Organization
          </Button>
        </div>

        {/* Organizations Grid */}
        <div className="grid grid-cols-2 gap-8">
          {organizations.map((org) => (
            <Card
              key={org.id}
              className="p-8 rounded-[20px] shadow-[0px_18.83px_47.08px_0px_rgba(47,50,125,0.1)] hover:shadow-xl transition-all cursor-pointer"
            >
              <div className="flex items-start justify-between mb-6">
                <div className="flex items-center gap-4">
                  <div className="p-4 bg-[#49bbbd] bg-opacity-10 rounded-[12px]">
                    <Building2 className="size-8 text-[#49bbbd]" />
                  </div>
                  <div>
                    <h2 className="font-['Poppins',sans-serif] text-[24px] text-[#252641] mb-1">
                      {org.name}
                    </h2>
                    <p className="font-['Poppins',sans-serif] text-[16px] text-[#696984]">
                      {org.description}
                    </p>
                  </div>
                </div>
                <Badge
                  variant={org.status === "active" ? "default" : "secondary"}
                  className={`${
                    org.status === "active" ? "bg-[#49bbbd]" : "bg-gray-300"
                  }`}
                >
                  {org.status}
                </Badge>
              </div>

              <div className="grid grid-cols-2 gap-4 mb-6">
                <div className="flex items-center gap-3">
                  <Users className="size-5 text-[#696984]" />
                  <div>
                    <p className="font-['Poppins',sans-serif] text-[20px] text-[#252641]">
                      {org.members}
                    </p>
                    <p className="font-['Poppins',sans-serif] text-[14px] text-[#696984]">
                      Members
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <BookOpen className="size-5 text-[#696984]" />
                  <div>
                    <p className="font-['Poppins',sans-serif] text-[20px] text-[#252641]">
                      {org.courses}
                    </p>
                    <p className="font-['Poppins',sans-serif] text-[14px] text-[#696984]">
                      Courses
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex gap-3">
                <Button
                  variant="outline"
                  className="flex-1 h-[50px] rounded-[12px]"
                  onClick={() => onNavigate("manage-users")}
                >
                  <Users className="size-4 mr-2" />
                  Manage Users
                </Button>
                <Button
                  variant="outline"
                  className="flex-1 h-[50px] rounded-[12px]"
                  onClick={() => onNavigate("course")}
                >
                  <BookOpen className="size-4 mr-2" />
                  View Courses
                </Button>
                <Button variant="outline" className="h-[50px] px-4 rounded-[12px]">
                  <Settings className="size-4" />
                </Button>
              </div>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
}
