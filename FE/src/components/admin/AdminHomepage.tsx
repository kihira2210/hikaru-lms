import { useState } from "react";
import NavigationHeader from "../shared/NavigationHeader";
import { getCurrentUserRole, isPlatformAdmin } from "../../services/permissions";
import { BarChart3, Users, BookOpen, FileText, Plus } from "lucide-react";
import { Card } from "../ui/card";
import { ImageWithFallback } from "../figma/ImageWithFallback";

interface AdminHomepageProps {
  onNavigate: (page: string) => void;
  onSignOut?: () => void;
  currentUser?: { name: string; email: string; avatar?: string };
}

export default function AdminHomepage({ onNavigate, onSignOut, currentUser }: AdminHomepageProps) {
  const [currentPage] = useState("home");

  const stats = [
    { icon: Users, label: "Total Users", value: "2,847", change: "+12%", color: "#49bbbd" },
    { icon: BookOpen, label: "Active Courses", value: "156", change: "+8%", color: "#545ae8" },
    { icon: FileText, label: "Content Items", value: "4,392", change: "+23%", color: "#f48c06" },
    { icon: BarChart3, label: "Organizations", value: "48", change: "+5%", color: "#e63946" },
  ];

  const recentActivity = [
    { title: "New Course Created: Advanced React Patterns", org: "Tech Academy", time: "2 hours ago" },
    { title: "User John Doe completed JavaScript Fundamentals", org: "Code School", time: "3 hours ago" },
    { title: "Quiz added to Mobile Development course", org: "Tech Academy", time: "5 hours ago" },
    { title: "New organization registered: Business Institute", org: "System", time: "1 day ago" },
  ];

  return (
    <div className="min-h-screen bg-white">
      <NavigationHeader 
        onNavigate={onNavigate} 
        onSignOut={onSignOut ?? (() => {})} 
        currentPage="home" 
        currentUser={currentUser ?? { name: "Admin" }}
        isAdmin={true}
      />

      {/* Hero Section */}
      <div className="relative bg-[#9DCCFF] bg-opacity-20 py-16">
        <div className="max-w-[1680px] mx-auto px-[120px]">
          <div className="grid grid-cols-2 gap-12 items-center">
            <div>
              <h1 className="font-['Poppins',sans-serif] text-[44px] text-[#2f327d] mb-6">
                Admin Dashboard
              </h1>
              <p className="font-['Poppins',sans-serif] text-[24px] text-[#696984] mb-8 leading-[1.8]">
                Manage your multi-organization learning platform with powerful tools and insights.
              </p>
              <button
                onClick={() => onNavigate("quick-create")}
                className="bg-[#49bbbd] h-[63px] px-8 rounded-[12px] flex items-center gap-3 hover:bg-[#3a9a9c] transition-colors"
              >
                <Plus className="size-5 text-white" />
                <span className="font-['Poppins',sans-serif] text-white text-[18px]">
                  Quick Create Content
                </span>
              </button>
            </div>
            <div className="rounded-[20px] overflow-hidden h-[400px]">
              <ImageWithFallback
                src="https://images.unsplash.com/photo-1762330910399-95caa55acf04?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3Nzg4Nzd8MHwxfHNlYXJjaHwxfHxvbmxpbmUlMjBsZWFybmluZyUyMGVkdWNhdGlvbnxlbnwxfHx8fDE3NjI1MjcyNzh8MA&ixlib=rb-4.1.0&q=80&w=1080&utm_source=figma&utm_medium=referral"
                alt="Dashboard"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Stats Section */}
      <div className="max-w-[1680px] mx-auto px-[120px] py-16">
        <div className="grid grid-cols-4 gap-6 mb-16">
          {stats.map((stat, index) => (
            <Card key={index} className="p-6 rounded-[20px] shadow-[0px_18.83px_47.08px_0px_rgba(47,50,125,0.1)] hover:shadow-xl transition-shadow">
              <div className="flex items-start justify-between mb-4">
                <div className="p-3 rounded-[12px]" style={{ backgroundColor: `${stat.color}20` }}>
                  <stat.icon className="size-6" style={{ color: stat.color }} />
                </div>
                <span className="font-['Poppins',sans-serif] text-[14px] text-[#49bbbd]">
                  {stat.change}
                </span>
              </div>
              <p className="font-['Poppins',sans-serif] text-[32px] text-[#252641] mb-2">
                {stat.value}
              </p>
              <p className="font-['Poppins',sans-serif] text-[16px] text-[#696984]">
                {stat.label}
              </p>
            </Card>
          ))}
        </div>

        {/* Recent Activity */}
        <div>
          <div className="flex items-center justify-between mb-8">
            <h2 className="font-['Poppins',sans-serif] text-[30px] text-black">
              Recent Activity
            </h2>
            {isPlatformAdmin(getCurrentUserRole()) && (
              <button
                onClick={() => onNavigate("report")}
                className="font-['Poppins',sans-serif] text-[18px] text-[#49bbbd] hover:underline"
              >
                View All Reports
              </button>
            )}
          </div>
          <div className="grid gap-4">
            {recentActivity.map((activity, index) => (
              <Card key={index} className="p-6 rounded-[20px] shadow-[0px_18.83px_47.08px_0px_rgba(47,50,125,0.1)] hover:shadow-lg transition-shadow">
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="font-['Poppins',sans-serif] text-[20px] text-[#252641] mb-2">
                      {activity.title}
                    </h3>
                    <p className="font-['Poppins',sans-serif] text-[16px] text-[#696984]">
                      {activity.org}
                    </p>
                  </div>
                  <p className="font-['Poppins',sans-serif] text-[14px] text-[#696984]">
                    {activity.time}
                  </p>
                </div>
              </Card>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
