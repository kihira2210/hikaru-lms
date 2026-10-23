import { useState } from "react";
import Navigation from "../shared/NavigationHeader";
import { TrendingUp, Clock, Award, Target, Calendar } from "lucide-react";
import { Card } from "../ui/card";

interface UserDashboardProps {
  onNavigate: (page: string) => void;
  onSignOut?: () => void;
  currentUser?: { name: string; email: string; avatar?: string };
}

export default function UserDashboard({ onNavigate, onSignOut }: UserDashboardProps) {
  const [currentPage] = useState("dashboard");

  const stats = [
    { icon: Award, label: "Completed Courses", value: "2", change: "+1 this month" },
    { icon: Clock, label: "Study Hours", value: "47", change: "+12 this week" },
    { icon: Target, label: "Current Streak", value: "7 days", change: "Keep it up!" },
    { icon: TrendingUp, label: "Avg. Score", value: "85%", change: "+5% improvement" },
  ];

  const recentActivity = [
    { type: "completed", title: "JavaScript Arrays Quiz", course: "JavaScript Fundamentals", date: "2 hours ago", score: 92 },
    { type: "started", title: "React Hooks Lesson", course: "Advanced React Patterns", date: "Yesterday", score: null },
    { type: "completed", title: "Design Principles Flashcards", course: "UI/UX Design", date: "2 days ago", score: 88 },
    { type: "created", title: "Python Basics Study Notes", course: "Personal", date: "3 days ago", score: null },
  ];

  const weeklyProgress = [
    { day: "Mon", hours: 2.5 },
    { day: "Tue", hours: 3 },
    { day: "Wed", hours: 1.5 },
    { day: "Thu", hours: 4 },
    { day: "Fri", hours: 2 },
    { day: "Sat", hours: 3.5 },
    { day: "Sun", hours: 2.5 },
  ];

  const maxHours = Math.max(...weeklyProgress.map(d => d.hours));

  return (
    <div className="min-h-screen bg-white">
      <Navigation 
              onNavigate={onNavigate} 
              onSignOut={onSignOut ?? (() => {})}
              currentPage={currentPage}
              currentUser={{ name: "Lina", email: "", avatar: "" }}
              isAdmin={false}
               />

      <div className="max-w-[1680px] mx-auto px-[120px] py-16">
        {/* Header */}
        <div className="mb-12">
          <h1 className="font-['Poppins',sans-serif] text-[44px] text-[#2f327d] mb-4">
            My Dashboard
          </h1>
          <p className="font-['Poppins',sans-serif] text-[20px] text-[#696984]">
            Track your learning progress and achievements
          </p>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-4 gap-6 mb-12">
          {stats.map((stat, index) => (
            <Card key={index} className="p-6 rounded-[20px] shadow-[0px_18.83px_47.08px_0px_rgba(47,50,125,0.1)]">
              <div className="p-3 bg-[#49bbbd] bg-opacity-10 rounded-[12px] w-fit mb-4">
                <stat.icon className="size-6 text-[#49bbbd]" />
              </div>
              <p className="font-['Poppins',sans-serif] text-[32px] text-[#252641] mb-2">
                {stat.value}
              </p>
              <p className="font-['Poppins',sans-serif] text-[16px] text-[#696984] mb-1">
                {stat.label}
              </p>
              <p className="font-['Poppins',sans-serif] text-[14px] text-[#49bbbd]">
                {stat.change}
              </p>
            </Card>
          ))}
        </div>

        <div className="grid grid-cols-3 gap-8">
          {/* Weekly Progress */}
          <div className="col-span-2">
            <Card className="p-8 rounded-[20px] shadow-[0px_18.83px_47.08px_0px_rgba(47,50,125,0.1)]">
              <div className="flex items-center justify-between mb-8">
                <h2 className="font-['Poppins',sans-serif] text-[24px] text-[#252641]">
                  Weekly Study Time
                </h2>
                <p className="font-['Poppins',sans-serif] text-[16px] text-[#49bbbd]">
                  19 hours this week
                </p>
              </div>

              <div className="flex items-end gap-4 h-[250px]">
                {weeklyProgress.map((day, index) => (
                  <div key={index} className="flex-1 flex flex-col items-center gap-3">
                    <div className="flex-1 w-full flex items-end">
                      <div
                        className="w-full bg-[#49bbbd] rounded-t-[8px] transition-all hover:bg-[#3a9a9c]"
                        style={{ height: `${(day.hours / maxHours) * 100}%` }}
                      />
                    </div>
                    <div className="text-center">
                      <p className="font-['Poppins',sans-serif] text-[14px] text-[#696984] mb-1">
                        {day.day}
                      </p>
                      <p className="font-['Poppins',sans-serif] text-[12px] text-[#49bbbd]">
                        {day.hours}h
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          </div>

          {/* Upcoming Deadlines */}
          <div className="col-span-1">
            <Card className="p-6 rounded-[20px] shadow-[0px_18.83px_47.08px_0px_rgba(47,50,125,0.1)]">
              <div className="flex items-center gap-3 mb-6">
                <Calendar className="size-6 text-[#49bbbd]" />
                <h2 className="font-['Poppins',sans-serif] text-[24px] text-[#252641]">
                  Deadlines
                </h2>
              </div>
              <div className="space-y-4">
                <div className="p-4 bg-[#e63946] bg-opacity-10 rounded-[12px] border-l-4 border-[#e63946]">
                  <p className="font-['Poppins',sans-serif] text-[16px] text-[#252641] mb-1">
                    Final Project Due
                  </p>
                  <p className="font-['Poppins',sans-serif] text-[14px] text-[#696984]">
                    Tomorrow, 11:59 PM
                  </p>
                </div>
                <div className="p-4 bg-[#f48c06] bg-opacity-10 rounded-[12px] border-l-4 border-[#f48c06]">
                  <p className="font-['Poppins',sans-serif] text-[16px] text-[#252641] mb-1">
                    Quiz: React Hooks
                  </p>
                  <p className="font-['Poppins',sans-serif] text-[14px] text-[#696984]">
                    Nov 12, 3:00 PM
                  </p>
                </div>
                <div className="p-4 bg-[#49bbbd] bg-opacity-10 rounded-[12px] border-l-4 border-[#49bbbd]">
                  <p className="font-['Poppins',sans-serif] text-[16px] text-[#252641] mb-1">
                    Assignment Submission
                  </p>
                  <p className="font-['Poppins',sans-serif] text-[14px] text-[#696984]">
                    Nov 15, 5:00 PM
                  </p>
                </div>
              </div>
            </Card>
          </div>
        </div>

        {/* Recent Activity */}
        <div className="mt-8">
          <Card className="rounded-[20px] shadow-[0px_18.83px_47.08px_0px_rgba(47,50,125,0.1)] overflow-hidden">
            <div className="p-6 bg-[#9DCCFF] bg-opacity-10">
              <h2 className="font-['Poppins',sans-serif] text-[24px] text-[#252641]">
                Recent Activity
              </h2>
            </div>
            <div className="p-6">
              <div className="space-y-4">
                {recentActivity.map((activity, index) => (
                  <div key={index} className="flex items-center justify-between p-4 bg-gray-50 rounded-[12px]">
                    <div className="flex-1">
                      <div className="flex items-center gap-3 mb-2">
                        <span
                          className={`px-3 py-1 rounded-full text-[12px] font-['Poppins',sans-serif] ${
                            activity.type === "completed"
                              ? "bg-[#49bbbd] text-white"
                              : activity.type === "started"
                              ? "bg-[#545ae8] text-white"
                              : "bg-[#f48c06] text-white"
                          }`}
                        >
                          {activity.type}
                        </span>
                        <h3 className="font-['Poppins',sans-serif] text-[18px] text-[#252641]">
                          {activity.title}
                        </h3>
                      </div>
                      <p className="font-['Poppins',sans-serif] text-[14px] text-[#696984]">
                        {activity.course}
                      </p>
                    </div>
                    <div className="text-right">
                      {activity.score && (
                        <p className="font-['Poppins',sans-serif] text-[24px] text-[#49bbbd] mb-1">
                          {activity.score}%
                        </p>
                      )}
                      <p className="font-['Poppins',sans-serif] text-[14px] text-[#696984]">
                        {activity.date}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
