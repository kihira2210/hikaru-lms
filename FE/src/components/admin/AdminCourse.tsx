import { useState } from "react";
import NavigationHeader from "../shared/NavigationHeader";
import { BookOpen, Users, Clock, Plus, Lock } from "lucide-react";
import { Card } from "../ui/card";
import { Button } from "../ui/button";
import { Badge } from "../ui/badge";
import { ImageWithFallback } from "../figma/ImageWithFallback";

interface AdminCourseProps {
  onNavigate: (page: string) => void;
  onSignOut?: () => void;
  currentUser?: { name: string; email: string; avatar?: string };
}

export default function AdminCourse({ onNavigate, onSignOut, currentUser }: AdminCourseProps) {
  const [currentPage] = useState("course");

  const courses = [
    {
      id: 1,
      title: "JavaScript Fundamentals",
      organization: "Tech Academy",
      instructor: "John Doe",
      students: 234,
      duration: "8 weeks",
      progress: 75,
      image: "https://images.unsplash.com/photo-1762330910399-95caa55acf04?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3Nzg4Nzd8MHwxfHNlYXJjaHwxfHxvbmxpbmUlMjBsZWFybmluZyUyMGVkdWNhdGlvbnxlbnwxfHx8fDE3NjI1MjcyNzh8MA&ixlib=rb-4.1.0&q=80&w=1080&utm_source=figma&utm_medium=referral",
      contents: 45,
    },
    {
      id: 2,
      title: "Advanced React Patterns",
      organization: "Tech Academy",
      instructor: "Jane Smith",
      students: 189,
      duration: "6 weeks",
      progress: 60,
      image: "https://images.unsplash.com/photo-1758270704021-361c165d68fd?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3Nzg4Nzd8MHwxfHNlYXJjaHwxfHxzdHVkZW50cyUyMGNsYXNzcm9vbSUyMGxlYXJuaW5nfGVufDF8fHx8MTc2MjUyOTk1NHww&ixlib=rb-4.1.0&q=80&w=1080&utm_source=figma&utm_medium=referral",
      contents: 38,
    },
    {
      id: 3,
      title: "Business Strategy 101",
      organization: "Business Institute",
      instructor: "Sarah Wilson",
      students: 445,
      duration: "10 weeks",
      progress: 85,
      image: "https://images.unsplash.com/photo-1690378820474-b468b8ee64d3?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3Nzg4Nzd8MHwxfHNlYXJjaHwxfHx0ZWFtJTIwY29sbGFib3JhdGlvbiUyMG9mZmljZXxlbnwxfHx8fDE3NjI0OTI2NDV8MA&ixlib=rb-4.1.0&q=80&w=1080&utm_source=figma&utm_medium=referral",
      contents: 52,
    },
    {
      id: 4,
      title: "UI/UX Design Principles",
      organization: "Design Hub",
      instructor: "Michael Brown",
      students: 321,
      duration: "7 weeks",
      progress: 40,
      image: "https://images.unsplash.com/photo-1762330910399-95caa55acf04?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3Nzg4Nzd8MHwxfHNlYXJjaHwxfHxvbmxpbmUlMjBsZWFybmluZyUyMGVkdWNhdGlvbnxlbnwxfHx8fDE3NjI1MjcyNzh8MA&ixlib=rb-4.1.0&q=80&w=1080&utm_source=figma&utm_medium=referral",
      contents: 41,
    },
    {
      id: 5,
      title: "Python for Data Science",
      organization: "Code School",
      instructor: "David Lee",
      students: 567,
      duration: "12 weeks",
      progress: 90,
      image: "https://images.unsplash.com/photo-1706528010331-0f12582db334?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3Nzg4Nzd8MHwxfHNlYXJjaHwxfHxib29rcyUyMGxpYnJhcnklMjBzdHVkeXxlbnwxfHx8fDE3NjI1OTA3MDN8MA&ixlib=rb-4.1.0&q=80&w=1080&utm_source=figma&utm_medium=referral",
      contents: 68,
    },
    {
      id: 6,
      title: "Mobile App Development",
      organization: "Tech Academy",
      instructor: "John Doe",
      students: 298,
      duration: "9 weeks",
      progress: 55,
      image: "https://images.unsplash.com/photo-1758270704021-361c165d68fd?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3Nzg4Nzd8MHwxfHNlYXJjaHwxfHxzdHVkZW50cyUyMGNsYXNzcm9vbSUyMGxlYXJuaW5nfGVufDF8fHx8MTc2MjUyOTk1NHww&ixlib=rb-4.1.0&q=80&w=1080&utm_source=figma&utm_medium=referral",
      contents: 47,
    },
  ];

  return (
    <div className="min-h-screen bg-white">
      <NavigationHeader 
        onNavigate={onNavigate} 
        onSignOut={onSignOut ?? (() => {})} 
        currentPage="course" 
        currentUser={currentUser ?? { name: "Admin" }}
        isAdmin={true}
      />

      <div className="max-w-[1680px] mx-auto px-[120px] py-16">
        {/* Header */}
        <div className="flex items-center justify-between mb-12">
          <div>
            <h1 className="font-['Poppins',sans-serif] text-[44px] text-[#2f327d] mb-4">
              Courses
            </h1>
            <p className="font-['Poppins',sans-serif] text-[20px] text-[#696984]">
              Manage all courses across organizations
            </p>
          </div>
          <Button className="h-[60px] px-8 rounded-[12px] bg-[#49bbbd] hover:bg-[#3a9a9c]">
            <Plus className="size-5 mr-2" />
            Create Course
          </Button>
        </div>

        {/* Courses Grid */}
        <div className="grid grid-cols-3 gap-8">
          {courses.map((course) => (
            <Card
              key={course.id}
              className="rounded-[20px] shadow-[0px_18.83px_47.08px_0px_rgba(47,50,125,0.1)] hover:shadow-xl transition-all overflow-hidden cursor-pointer"
            >
              <div className="h-[200px] relative">
                <ImageWithFallback
                  src={course.image}
                  alt={course.title}
                  className="w-full h-full object-cover"
                />
                <div className="absolute top-4 right-4 bg-white rounded-full p-2">
                  <Lock className="size-4 text-[#696984]" />
                </div>
              </div>

              <div className="p-6">
                <Badge className="bg-[#49bbbd] mb-3">
                  {course.organization}
                </Badge>

                <h3 className="font-['Poppins',sans-serif] text-[24px] text-[#252641] mb-3">
                  {course.title}
                </h3>

                <p className="font-['Poppins',sans-serif] text-[16px] text-[#696984] mb-4">
                  Instructor: {course.instructor}
                </p>

                <div className="grid grid-cols-3 gap-3 mb-4">
                  <div className="flex items-center gap-2">
                    <Users className="size-4 text-[#696984]" />
                    <span className="font-['Poppins',sans-serif] text-[14px] text-[#696984]">
                      {course.students}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Clock className="size-4 text-[#696984]" />
                    <span className="font-['Poppins',sans-serif] text-[14px] text-[#696984]">
                      {course.duration}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <BookOpen className="size-4 text-[#696984]" />
                    <span className="font-['Poppins',sans-serif] text-[14px] text-[#696984]">
                      {course.contents}
                    </span>
                  </div>
                </div>

                {/* Progress Bar */}
                <div className="mb-4">
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-['Poppins',sans-serif] text-[14px] text-[#696984]">
                      Progress
                    </span>
                    <span className="font-['Poppins',sans-serif] text-[14px] text-[#49bbbd]">
                      {course.progress}%
                    </span>
                  </div>
                  <div className="h-2 bg-gray-200 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#49bbbd] rounded-full"
                      style={{ width: `${course.progress}%` }}
                    />
                  </div>
                </div>

                <Button variant="outline" className="w-full h-[50px] rounded-[12px]">
                  View Details
                </Button>
              </div>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
}
