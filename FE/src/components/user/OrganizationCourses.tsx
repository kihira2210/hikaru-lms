import { useState } from "react";
import NavigationHeader from "../shared/NavigationHeader";
import Footer from "../shared/Footer";
import { Card } from "../ui/card";
import { Button } from "../ui/button";
import { Badge } from "../ui/badge";
import { BookOpen, Users, Clock, Lock, CheckCircle } from "lucide-react";
import { ImageWithFallback } from "../figma/ImageWithFallback";

interface OrganizationCoursesProps {
  organization: any;
  onNavigate: (page: string, data?: any) => void;
  onSignOut: () => void;
  currentUser: { name: string; email: string; avatar?: string };
}

export default function OrganizationCourses({ organization, onNavigate, onSignOut, currentUser }: OrganizationCoursesProps) {
  const [enrolledCourses] = useState([1, 2]);

  const courses = [
    {
      id: 1,
      title: "JavaScript Fundamentals",
      instructor: "John Doe",
      students: 234,
      duration: "8 weeks",
      progress: 65,
      image: "https://images.unsplash.com/photo-1762330910399-95caa55acf04?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3Nzg4Nzd8MHwxfHNlYXJjaHwxfHxvbmxpbmUlMjBsZWFybmluZyUyMGVkdWNhdGlvbnxlbnwxfHx8fDE3NjI1MjcyNzh8MA&ixlib=rb-4.1.0&q=80&w=1080",
      contents: 45,
      description: "Master the fundamentals of JavaScript programming",
    },
    {
      id: 2,
      title: "Advanced React Patterns",
      instructor: "Jane Smith",
      students: 189,
      duration: "6 weeks",
      progress: 40,
      image: "https://images.unsplash.com/photo-1758270704021-361c165d68fd?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3Nzg4Nzd8MHwxfHNlYXJjaHwxfHxzdHVkZW50cyUyMGNsYXNzcm9vbSUyMGxlYXJuaW5nfGVufDF8fHx8MTc2MjUyOTk1NHww&ixlib=rb-4.1.0&q=80&w=1080",
      contents: 38,
      description: "Learn advanced React patterns and best practices",
    },
    {
      id: 3,
      title: "Python for Data Science",
      instructor: "David Lee",
      students: 567,
      duration: "12 weeks",
      progress: 0,
      image: "https://images.unsplash.com/photo-1706528010331-0f12582db334?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3Nzg4Nzd8MHwxfHNlYXJjaHwxfHxib29rcyUyMGxpYnJhcnklMjBzdHVkeXxlbnwxfHx8fDE3NjI1OTA3MDN8MA&ixlib=rb-4.1.0&q=80&w=1080",
      contents: 68,
      description: "Comprehensive Python course for data science",
    },
    {
      id: 4,
      title: "Mobile App Development",
      instructor: "Sarah Wilson",
      students: 298,
      duration: "9 weeks",
      progress: 0,
      image: "https://images.unsplash.com/photo-1758270704021-361c165d68fd?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3Nzg4Nzd8MHwxfHNlYXJjaHwxfHxzdHVkZW50cyUyMGNsYXNzcm9vbSUyMGxlYXJuaW5nfGVufDF8fHx8MTc2MjUyOTk1NHww&ixlib=rb-4.1.0&q=80&w=1080",
      contents: 47,
      description: "Build mobile apps from scratch",
    },
  ];

  const handleEnroll = (courseId: number) => {
    // Enroll logic here
    alert("Enrolled in course!");
  };

  const isEnrolled = (courseId: number) => enrolledCourses.includes(courseId);

  return (
    <div className="min-h-screen bg-white flex flex-col">
      <NavigationHeader
        onNavigate={onNavigate}
        onSignOut={onSignOut}
        currentPage="organization"
        currentUser={currentUser}
        isAdmin={false}
      />

      <div className="flex-1 py-16">
        <div className="max-w-[1680px] mx-auto px-[120px]">
          {/* Header */}
          <div className="mb-12">
            <button
              onClick={() => onNavigate("organization")}
              className="font-['Poppins',sans-serif] text-[18px] text-[#49bbbd] hover:underline mb-4"
            >
              ← Back to My Organizations
            </button>
            <h1 className="font-['Poppins',sans-serif] text-[44px] text-[#2f327d] mb-4">
              {organization?.name || "Tech Academy"} - Courses
            </h1>
            <p className="font-['Poppins',sans-serif] text-[20px] text-[#696984]">
              Browse and enroll in available courses
            </p>
          </div>

          {/* Enrolled Courses */}
          <div className="mb-16">
            <h2 className="font-['Poppins',sans-serif] text-[30px] text-black mb-8">
              My Enrolled Courses
            </h2>
            <div className="grid grid-cols-3 gap-8">
              {courses.filter(c => isEnrolled(c.id)).map((course) => (
                <Card
                  key={course.id}
                  className="rounded-[20px] shadow-[0px_18.83px_47.08px_0px_rgba(47,50,125,0.1)] hover:shadow-xl transition-all overflow-hidden cursor-pointer"
                  onClick={() => onNavigate("course-detail", course)}
                >
                  <div className="h-[200px] relative">
                    <ImageWithFallback
                      src={course.image}
                      alt={course.title}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute top-4 right-4">
                      <Badge className="bg-white text-[#252641]">
                        {course.progress}%
                      </Badge>
                    </div>
                  </div>

                  <div className="p-6">
                    <div className="flex items-center gap-2 mb-3">
                      <CheckCircle className="size-5 text-green-500" />
                      <Badge className="bg-[#49bbbd]">Enrolled</Badge>
                    </div>

                    <h3 className="font-['Poppins',sans-serif] text-[20px] text-[#252641] mb-2">
                      {course.title}
                    </h3>

                    <p className="font-['Poppins',sans-serif] text-[14px] text-[#696984] mb-4">
                      {course.description}
                    </p>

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

                    <Button className="w-full h-[50px] rounded-[12px] bg-[#49bbbd] hover:bg-[#3a9a9c]">
                      Continue Learning
                    </Button>
                  </div>
                </Card>
              ))}
            </div>
          </div>

          {/* Available Courses */}
          <div>
            <h2 className="font-['Poppins',sans-serif] text-[30px] text-black mb-8">
              Available Courses
            </h2>
            <div className="grid grid-cols-3 gap-8">
              {courses.filter(c => !isEnrolled(c.id)).map((course) => (
                <Card
                  key={course.id}
                  className="rounded-[20px] shadow-[0px_18.83px_47.08px_0px_rgba(47,50,125,0.1)] hover:shadow-xl transition-all overflow-hidden"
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
                    <h3 className="font-['Poppins',sans-serif] text-[20px] text-[#252641] mb-2">
                      {course.title}
                    </h3>

                    <p className="font-['Poppins',sans-serif] text-[14px] text-[#696984] mb-4">
                      {course.description}
                    </p>

                    <p className="font-['Poppins',sans-serif] text-[16px] text-[#696984] mb-4">
                      Instructor: {course.instructor}
                    </p>

                    <div className="grid grid-cols-3 gap-3 mb-6">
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

                    <Button
                      onClick={() => handleEnroll(course.id)}
                      className="w-full h-[50px] rounded-[12px] bg-[#49bbbd] hover:bg-[#3a9a9c]"
                    >
                      Enroll Now
                    </Button>
                  </div>
                </Card>
              ))}
            </div>
          </div>
        </div>
      </div>

      <Footer />
    </div>
  );
}
