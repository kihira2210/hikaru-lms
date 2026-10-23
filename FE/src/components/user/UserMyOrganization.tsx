import { useState } from "react";
import Navigation from "../shared/NavigationHeader";
import { Building2, Users, BookOpen, Calendar } from "lucide-react";
import { Card } from "../ui/card";
import { Badge } from "../ui/badge";

interface UserMyOrganizationProps {
  onNavigate: (page: string) => void;
  onSignOut?: () => void;
  currentUser?: { name: string; email: string; avatar?: string };
}

export default function UserMyOrganization({ onNavigate, onSignOut }: UserMyOrganizationProps) {
  const [currentPage] = useState("organization");

  const myOrganizations = [
    {
      id: 1,
      name: "Tech Academy",
      role: "Student",
      memberSince: "January 2024",
      coursesEnrolled: 3,
      coursesCompleted: 1,
      members: 342,
    },
    {
      id: 2,
      name: "Code School",
      role: "Student",
      memberSince: "March 2024",
      coursesEnrolled: 2,
      coursesCompleted: 1,
      members: 234,
    },
  ];

  const upcomingEvents = [
    { title: "JavaScript Workshop", organization: "Tech Academy", date: "Nov 12, 2025", time: "2:00 PM" },
    { title: "React Q&A Session", organization: "Code School", date: "Nov 15, 2025", time: "4:00 PM" },
    { title: "Design Fundamentals", organization: "Tech Academy", date: "Nov 18, 2025", time: "3:00 PM" },
  ];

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
            My Organizations
          </h1>
          <p className="font-['Poppins',sans-serif] text-[20px] text-[#696984]">
            Organizations you're a member of
          </p>
        </div>

        <div className="grid grid-cols-3 gap-8">
          {/* Organizations */}
          <div className="col-span-2 space-y-6">
            {myOrganizations.map((org) => (
              <Card
                key={org.id}
                className="p-8 rounded-[20px] shadow-[0px_18.83px_47.08px_0px_rgba(47,50,125,0.1)] hover:shadow-xl transition-all"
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
                        Member since {org.memberSince}
                      </p>
                    </div>
                  </div>
                  <Badge className="bg-[#49bbbd]">{org.role}</Badge>
                </div>

                <div className="grid grid-cols-3 gap-6">
                  <div>
                    <div className="flex items-center gap-2 mb-2">
                      <BookOpen className="size-5 text-[#696984]" />
                      <p className="font-['Poppins',sans-serif] text-[14px] text-[#696984]">
                        Courses
                      </p>
                    </div>
                    <p className="font-['Poppins',sans-serif] text-[20px] text-[#252641]">
                      {org.coursesEnrolled} enrolled
                    </p>
                    <p className="font-['Poppins',sans-serif] text-[14px] text-[#49bbbd]">
                      {org.coursesCompleted} completed
                    </p>
                  </div>
                  <div>
                    <div className="flex items-center gap-2 mb-2">
                      <Users className="size-5 text-[#696984]" />
                      <p className="font-['Poppins',sans-serif] text-[14px] text-[#696984]">
                        Members
                      </p>
                    </div>
                    <p className="font-['Poppins',sans-serif] text-[20px] text-[#252641]">
                      {org.members}
                    </p>
                  </div>
                  <div className="flex items-end">
                    <button
                      onClick={() => onNavigate("dashboard")}
                      className="font-['Poppins',sans-serif] text-[16px] text-[#49bbbd] hover:underline"
                    >
                      View Dashboard →
                    </button>
                  </div>
                </div>
              </Card>
            ))}
          </div>

          {/* Upcoming Events */}
          <div className="col-span-1">
            <Card className="p-6 rounded-[20px] shadow-[0px_18.83px_47.08px_0px_rgba(47,50,125,0.1)]">
              <div className="flex items-center gap-3 mb-6">
                <Calendar className="size-6 text-[#49bbbd]" />
                <h2 className="font-['Poppins',sans-serif] text-[24px] text-[#252641]">
                  Upcoming Events
                </h2>
              </div>
              <div className="space-y-4">
                {upcomingEvents.map((event, index) => (
                  <div key={index} className="p-4 bg-gray-50 rounded-[12px]">
                    <h3 className="font-['Poppins',sans-serif] text-[18px] text-[#252641] mb-2">
                      {event.title}
                    </h3>
                    <p className="font-['Poppins',sans-serif] text-[14px] text-[#696984] mb-1">
                      {event.organization}
                    </p>
                    <div className="flex items-center justify-between">
                      <p className="font-['Poppins',sans-serif] text-[14px] text-[#49bbbd]">
                        {event.date}
                      </p>
                      <p className="font-['Poppins',sans-serif] text-[14px] text-[#696984]">
                        {event.time}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
