import { useState } from "react";
import NavigationHeader from "../shared/NavigationHeader";
import { TrendingUp, Users, BookOpen, Activity, Download } from "lucide-react";
import { Card } from "../ui/card";
import { Button } from "../ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../ui/tabs";

interface AdminReportProps {
  onNavigate: (page: string) => void;
  onSignOut?: () => void;
  currentUser?: { name: string; email: string; avatar?: string };
}

export default function AdminReport({ onNavigate, onSignOut, currentUser }: AdminReportProps) {
  const [currentPage] = useState("report");

  const overallStats = [
    { label: "Total Enrollments", value: "12,847", change: "+15%", trend: "up" },
    { label: "Course Completions", value: "3,421", change: "+8%", trend: "up" },
    { label: "Active Sessions", value: "1,892", change: "+23%", trend: "up" },
    { label: "Avg. Completion Rate", value: "78%", change: "+5%", trend: "up" },
  ];

  const organizationData = [
    { name: "Tech Academy", users: 342, courses: 45, completion: 82 },
    { name: "Business Institute", users: 567, courses: 78, completion: 75 },
    { name: "Code School", users: 234, courses: 32, completion: 88 },
    { name: "Design Hub", users: 189, courses: 28, completion: 71 },
  ];

  const popularCourses = [
    { title: "JavaScript Fundamentals", enrollments: 567, completion: 85 },
    { title: "Python for Data Science", enrollments: 489, completion: 78 },
    { title: "Business Strategy 101", enrollments: 445, completion: 90 },
    { title: "Advanced React Patterns", enrollments: 398, completion: 72 },
    { title: "UI/UX Design Principles", enrollments: 321, completion: 68 },
  ];

  return (
    <div className="min-h-screen bg-white">
      <NavigationHeader 
        onNavigate={onNavigate} 
        onSignOut={onSignOut ?? (() => {})} 
        currentPage="report" 
        currentUser={currentUser ?? { name: "Admin" }}
        isAdmin={true}
      />

      <div className="max-w-[1680px] mx-auto px-[120px] py-16">
        {/* Header */}
        <div className="flex items-center justify-between mb-12">
          <div>
            <h1 className="font-['Poppins',sans-serif] text-[44px] text-[#2f327d] mb-4">
              Reports & Analytics
            </h1>
            <p className="font-['Poppins',sans-serif] text-[20px] text-[#696984]">
              Track performance and insights across your platform
            </p>
          </div>
          <Button variant="outline" className="h-[60px] px-8 rounded-[12px]">
            <Download className="size-5 mr-2" />
            Export Report
          </Button>
        </div>

        {/* Overall Stats */}
        <div className="grid grid-cols-4 gap-6 mb-12">
          {overallStats.map((stat, index) => (
            <Card key={index} className="p-6 rounded-[20px] shadow-[0px_18.83px_47.08px_0px_rgba(47,50,125,0.1)]">
              <div className="flex items-center justify-between mb-4">
                <Activity className="size-6 text-[#49bbbd]" />
                <span className="font-['Poppins',sans-serif] text-[14px] text-[#49bbbd] flex items-center gap-1">
                  <TrendingUp className="size-4" />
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

        {/* Detailed Reports */}
        <Tabs defaultValue="organizations" className="w-full">
          <TabsList className="mb-8">
            <TabsTrigger value="organizations">Organizations</TabsTrigger>
            <TabsTrigger value="courses">Courses</TabsTrigger>
            <TabsTrigger value="users">Users</TabsTrigger>
            <TabsTrigger value="content">Content</TabsTrigger>
          </TabsList>

          <TabsContent value="organizations">
            <Card className="rounded-[20px] shadow-[0px_18.83px_47.08px_0px_rgba(47,50,125,0.1)] overflow-hidden">
              <div className="p-6 bg-[#9DCCFF] bg-opacity-10">
                <h2 className="font-['Poppins',sans-serif] text-[24px] text-[#252641]">
                  Organization Performance
                </h2>
              </div>
              <div className="p-6">
                <div className="space-y-6">
                  {organizationData.map((org, index) => (
                    <div key={index} className="p-6 bg-gray-50 rounded-[12px]">
                      <div className="flex items-center justify-between mb-4">
                        <h3 className="font-['Poppins',sans-serif] text-[20px] text-[#252641]">
                          {org.name}
                        </h3>
                        <span className="font-['Poppins',sans-serif] text-[16px] text-[#49bbbd]">
                          {org.completion}% Completion
                        </span>
                      </div>
                      <div className="grid grid-cols-3 gap-6">
                        <div>
                          <p className="font-['Poppins',sans-serif] text-[14px] text-[#696984] mb-1">
                            Users
                          </p>
                          <div className="flex items-center gap-2">
                            <Users className="size-4 text-[#696984]" />
                            <p className="font-['Poppins',sans-serif] text-[24px] text-[#252641]">
                              {org.users}
                            </p>
                          </div>
                        </div>
                        <div>
                          <p className="font-['Poppins',sans-serif] text-[14px] text-[#696984] mb-1">
                            Courses
                          </p>
                          <div className="flex items-center gap-2">
                            <BookOpen className="size-4 text-[#696984]" />
                            <p className="font-['Poppins',sans-serif] text-[24px] text-[#252641]">
                              {org.courses}
                            </p>
                          </div>
                        </div>
                        <div>
                          <p className="font-['Poppins',sans-serif] text-[14px] text-[#696984] mb-1">
                            Progress
                          </p>
                          <div className="h-2 bg-gray-200 rounded-full overflow-hidden mt-2">
                            <div
                              className="h-full bg-[#49bbbd] rounded-full"
                              style={{ width: `${org.completion}%` }}
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </Card>
          </TabsContent>

          <TabsContent value="courses">
            <Card className="rounded-[20px] shadow-[0px_18.83px_47.08px_0px_rgba(47,50,125,0.1)] overflow-hidden">
              <div className="p-6 bg-[#9DCCFF] bg-opacity-10">
                <h2 className="font-['Poppins',sans-serif] text-[24px] text-[#252641]">
                  Most Popular Courses
                </h2>
              </div>
              <div className="p-6">
                <div className="space-y-4">
                  {popularCourses.map((course, index) => (
                    <div key={index} className="flex items-center justify-between p-4 bg-gray-50 rounded-[12px]">
                      <div className="flex-1">
                        <h3 className="font-['Poppins',sans-serif] text-[18px] text-[#252641] mb-2">
                          {course.title}
                        </h3>
                        <p className="font-['Poppins',sans-serif] text-[14px] text-[#696984]">
                          {course.enrollments} enrollments
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-['Poppins',sans-serif] text-[24px] text-[#49bbbd]">
                          {course.completion}%
                        </p>
                        <p className="font-['Poppins',sans-serif] text-[14px] text-[#696984]">
                          Completion
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </Card>
          </TabsContent>

          <TabsContent value="users">
            <Card className="p-12 rounded-[20px] shadow-[0px_18.83px_47.08px_0px_rgba(47,50,125,0.1)] text-center">
              <Users className="size-16 text-[#49bbbd] mx-auto mb-4" />
              <h3 className="font-['Poppins',sans-serif] text-[24px] text-[#252641] mb-2">
                User Analytics
              </h3>
              <p className="font-['Poppins',sans-serif] text-[18px] text-[#696984]">
                Detailed user reports and analytics coming soon
              </p>
            </Card>
          </TabsContent>

          <TabsContent value="content">
            <Card className="p-12 rounded-[20px] shadow-[0px_18.83px_47.08px_0px_rgba(47,50,125,0.1)] text-center">
              <BookOpen className="size-16 text-[#49bbbd] mx-auto mb-4" />
              <h3 className="font-['Poppins',sans-serif] text-[24px] text-[#252641] mb-2">
                Content Analytics
              </h3>
              <p className="font-['Poppins',sans-serif] text-[18px] text-[#696984]">
                Detailed content performance reports coming soon
              </p>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
