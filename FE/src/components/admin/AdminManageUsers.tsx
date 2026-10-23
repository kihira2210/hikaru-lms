import { useState } from "react";
import NavigationHeader from "../shared/NavigationHeader";
import { Search, Filter, Plus, MoreVertical, Mail, Shield, User } from "lucide-react";
import { Card } from "../ui/card";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Badge } from "../ui/badge";
import { Avatar, AvatarFallback } from "../ui/avatar";

interface AdminManageUsersProps {
  onNavigate: (page: string) => void;
  onSignOut?: () => void;
  currentUser?: { name: string; email: string; avatar?: string };
}

export default function AdminManageUsers({ onNavigate, onSignOut, currentUser }: AdminManageUsersProps) {
  const [currentPage] = useState("manage-users");
  const [searchQuery, setSearchQuery] = useState("");

  const users = [
    {
      id: 1,
      name: "John Doe",
      email: "john.doe@example.com",
      role: "Admin",
      organization: "Tech Academy",
      status: "active",
      courses: 12,
    },
    {
      id: 2,
      name: "Jane Smith",
      email: "jane.smith@example.com",
      role: "Instructor",
      organization: "Tech Academy",
      status: "active",
      courses: 8,
    },
    {
      id: 3,
      name: "Michael Brown",
      email: "michael.b@example.com",
      role: "Student",
      organization: "Code School",
      status: "active",
      courses: 5,
    },
    {
      id: 4,
      name: "Sarah Wilson",
      email: "sarah.w@example.com",
      role: "Instructor",
      organization: "Business Institute",
      status: "active",
      courses: 15,
    },
    {
      id: 5,
      name: "David Lee",
      email: "david.lee@example.com",
      role: "Student",
      organization: "Design Hub",
      status: "pending",
      courses: 3,
    },
  ];

  const getRoleColor = (role: string) => {
    switch (role) {
      case "Admin":
        return "bg-[#e63946]";
      case "Instructor":
        return "bg-[#49bbbd]";
      case "Student":
        return "bg-[#545ae8]";
      default:
        return "bg-gray-400";
    }
  };

  const getRoleIcon = (role: string) => {
    switch (role) {
      case "Admin":
        return Shield;
      case "Instructor":
        return User;
      default:
        return User;
    }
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
        <div className="flex items-center justify-between mb-12">
          <div>
            <h1 className="font-['Poppins',sans-serif] text-[44px] text-[#2f327d] mb-4">
              Manage Users
            </h1>
            <p className="font-['Poppins',sans-serif] text-[20px] text-[#696984]">
              View and manage all users across organizations
            </p>
          </div>
          <Button className="h-[60px] px-8 rounded-[12px] bg-[#49bbbd] hover:bg-[#3a9a9c]">
            <Plus className="size-5 mr-2" />
            Add User
          </Button>
        </div>

        {/* Search and Filter */}
        <div className="flex gap-4 mb-8">
          <div className="flex-1 relative">
            <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 size-5 text-[#696984]" />
            <Input
              placeholder="Search users..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="h-[60px] pl-12 rounded-[80px]"
            />
          </div>
          <Button variant="outline" className="h-[60px] px-8 rounded-[80px]">
            <Filter className="size-5 mr-2" />
            Filter
          </Button>
        </div>

        {/* Users Table */}
        <Card className="rounded-[20px] shadow-[0px_18.83px_47.08px_0px_rgba(47,50,125,0.1)] overflow-hidden">
          <div className="divide-y">
            {/* Table Header */}
            <div className="grid grid-cols-6 gap-4 p-6 bg-[#9DCCFF] bg-opacity-10">
              <p className="font-['Poppins',sans-serif] text-[16px] text-[#252641]">User</p>
              <p className="font-['Poppins',sans-serif] text-[16px] text-[#252641]">Email</p>
              <p className="font-['Poppins',sans-serif] text-[16px] text-[#252641]">Role</p>
              <p className="font-['Poppins',sans-serif] text-[16px] text-[#252641]">Organization</p>
              <p className="font-['Poppins',sans-serif] text-[16px] text-[#252641]">Status</p>
              <p className="font-['Poppins',sans-serif] text-[16px] text-[#252641]">Actions</p>
            </div>

            {/* Table Body */}
            {users.map((user) => {
              const RoleIcon = getRoleIcon(user.role);
              return (
                <div key={user.id} className="grid grid-cols-6 gap-4 p-6 items-center hover:bg-gray-50 transition-colors">
                  <div className="flex items-center gap-3">
                    <Avatar>
                      <AvatarFallback className="bg-[#49bbbd] text-white">
                        {user.name.split(" ").map(n => n[0]).join("")}
                      </AvatarFallback>
                    </Avatar>
                    <p className="font-['Poppins',sans-serif] text-[16px] text-[#252641]">
                      {user.name}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Mail className="size-4 text-[#696984]" />
                    <p className="font-['Poppins',sans-serif] text-[14px] text-[#696984]">
                      {user.email}
                    </p>
                  </div>
                  <div>
                    <Badge className={`${getRoleColor(user.role)} flex items-center gap-2 w-fit`}>
                      <RoleIcon className="size-3" />
                      {user.role}
                    </Badge>
                  </div>
                  <p className="font-['Poppins',sans-serif] text-[14px] text-[#696984]">
                    {user.organization}
                  </p>
                  <Badge variant={user.status === "active" ? "default" : "secondary"} className={user.status === "active" ? "bg-[#49bbbd]" : ""}>
                    {user.status}
                  </Badge>
                  <Button variant="ghost" size="sm">
                    <MoreVertical className="size-4" />
                  </Button>
                </div>
              );
            })}
          </div>
        </Card>
      </div>
    </div>
  );
}
