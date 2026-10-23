import { useState } from "react";
import NavigationHeader from "../shared/NavigationHeader";
import Footer from "../shared/Footer";
import { Card } from "../ui/card";
import { Button } from "../ui/button";
import { Badge } from "../ui/badge";
import { Progress } from "../ui/progress";
import { FileText, Video, HelpCircle, Layers, PlayCircle, CheckCircle, Lock } from "lucide-react";

interface CourseDetailProps {
  course: any;
  onNavigate: (page: string, data?: any) => void;
  onSignOut: () => void;
  currentUser: { name: string; email: string; avatar?: string };
}

export default function CourseDetail({ course, onNavigate, onSignOut, currentUser }: CourseDetailProps) {
  const [completedItems, setCompletedItems] = useState<number[]>([1, 2, 5]);

  const courseContent = [
    { id: 1, type: "video", title: "Introduction to JavaScript", duration: "15:30", locked: false },
    { id: 2, type: "document", title: "Variables and Data Types", duration: "20 min read", locked: false },
    { id: 3, type: "quiz", title: "Variables Quiz", duration: "10 questions", locked: false },
    { id: 4, type: "video", title: "Functions and Scope", duration: "22:45", locked: false },
    { id: 5, type: "flashcard", title: "Function Concepts", duration: "15 cards", locked: false },
    { id: 6, type: "quiz", title: "Functions Quiz", duration: "15 questions", locked: false },
    { id: 7, type: "video", title: "Arrays and Objects", duration: "28:15", locked: true },
    { id: 8, type: "document", title: "Array Methods Guide", duration: "25 min read", locked: true },
    { id: 9, type: "quiz", title: "Arrays Final Quiz", duration: "20 questions", locked: true },
  ];

  const getTypeIcon = (type: string) => {
    switch (type) {
      case "quiz":
        return HelpCircle;
      case "document":
        return FileText;
      case "video":
        return Video;
      case "flashcard":
        return Layers;
      default:
        return FileText;
    }
  };

  const getTypeColor = (type: string) => {
    switch (type) {
      case "quiz":
        return "bg-[#545ae8]";
      case "document":
        return "bg-[#49bbbd]";
      case "video":
        return "bg-[#e63946]";
      case "flashcard":
        return "bg-[#f48c06]";
      default:
        return "bg-gray-400";
    }
  };

  const isCompleted = (id: number) => completedItems.includes(id);
  const progress = (completedItems.length / courseContent.length) * 100;

  return (
    <div className="min-h-screen bg-white flex flex-col">
      <NavigationHeader
        onNavigate={onNavigate}
        onSignOut={onSignOut}
        currentPage="home"
        currentUser={currentUser}
        isAdmin={false}
      />

      <div className="flex-1 py-16">
        <div className="max-w-[1680px] mx-auto px-[120px]">
          {/* Course Header */}
          <div className="mb-12">
            <button
              onClick={() => onNavigate("home")}
              className="font-['Poppins',sans-serif] text-[18px] text-[#49bbbd] hover:underline mb-4"
            >
              ← Back to My Courses
            </button>
            <div className="grid grid-cols-3 gap-8">
              <div className="col-span-2">
                <Badge className="bg-[#49bbbd] mb-4">
                  {course?.organization || "Tech Academy"}
                </Badge>
                <h1 className="font-['Poppins',sans-serif] text-[44px] text-[#2f327d] mb-4">
                  {course?.title || "JavaScript Fundamentals"}
                </h1>
                <p className="font-['Poppins',sans-serif] text-[20px] text-[#696984] mb-6">
                  Instructor: {course?.instructor || "John Doe"}
                </p>
                
                <div className="mb-6">
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-['Poppins',sans-serif] text-[18px] text-[#696984]">
                      Course Progress
                    </span>
                    <span className="font-['Poppins',sans-serif] text-[18px] text-[#49bbbd]">
                      {Math.round(progress)}%
                    </span>
                  </div>
                  <Progress value={progress} className="h-3" />
                </div>

                <p className="font-['Poppins',sans-serif] text-[16px] text-[#696984] leading-[1.8]">
                  Master the fundamentals of JavaScript programming. Learn variables, functions, arrays, objects, and more through interactive lessons and hands-on exercises.
                </p>
              </div>

              <div className="col-span-1">
                <Card className="p-6 rounded-[20px] shadow-[0px_18.83px_47.08px_0px_rgba(47,50,125,0.1)]">
                  <h3 className="font-['Poppins',sans-serif] text-[20px] text-[#252641] mb-4">
                    Course Stats
                  </h3>
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="font-['Poppins',sans-serif] text-[16px] text-[#696984]">
                        Total Items
                      </span>
                      <span className="font-['Poppins',sans-serif] text-[18px] text-[#252641]">
                        {courseContent.length}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="font-['Poppins',sans-serif] text-[16px] text-[#696984]">
                        Completed
                      </span>
                      <span className="font-['Poppins',sans-serif] text-[18px] text-[#49bbbd]">
                        {completedItems.length}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="font-['Poppins',sans-serif] text-[16px] text-[#696984]">
                        Duration
                      </span>
                      <span className="font-['Poppins',sans-serif] text-[18px] text-[#252641]">
                        {course?.duration || "8 weeks"}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="font-['Poppins',sans-serif] text-[16px] text-[#696984]">
                        Students
                      </span>
                      <span className="font-['Poppins',sans-serif] text-[18px] text-[#252641]">
                        {course?.students || 234}
                      </span>
                    </div>
                  </div>
                </Card>
              </div>
            </div>
          </div>

          {/* Course Content */}
          <div>
            <h2 className="font-['Poppins',sans-serif] text-[30px] text-black mb-8">
              Course Content
            </h2>
            <div className="space-y-4">
              {courseContent.map((item, index) => {
                const TypeIcon = getTypeIcon(item.type);
                const typeColor = getTypeColor(item.type);
                const completed = isCompleted(item.id);

                return (
                  <Card
                    key={item.id}
                    className={`p-6 rounded-[20px] shadow-[0px_18.83px_47.08px_0px_rgba(47,50,125,0.1)] transition-all ${
                      item.locked ? "opacity-60" : "hover:shadow-xl cursor-pointer"
                    }`}
                    onClick={() => {
                      if (!item.locked) {
                        onNavigate("content-interaction", {
                          ...item,
                          title: item.title,
                          type: item.type,
                          course: course?.title,
                          isPublic: false,
                        });
                      }
                    }}
                  >
                    <div className="flex items-center gap-6">
                      {/* Number */}
                      <div className="flex items-center justify-center size-[50px] rounded-full bg-gray-100">
                        <span className="font-['Poppins',sans-serif] text-[20px] text-[#252641]">
                          {index + 1}
                        </span>
                      </div>

                      {/* Icon */}
                      <div className={`p-3 rounded-[12px] ${typeColor} bg-opacity-20`}>
                        <TypeIcon className="size-6" style={{ color: typeColor.replace("bg-", "#") }} />
                      </div>

                      {/* Content */}
                      <div className="flex-1">
                        <h3 className="font-['Poppins',sans-serif] text-[20px] text-[#252641] mb-1">
                          {item.title}
                        </h3>
                        <div className="flex items-center gap-4">
                          <Badge className={`${typeColor} capitalize`}>
                            {item.type}
                          </Badge>
                          <span className="font-['Poppins',sans-serif] text-[14px] text-[#696984]">
                            {item.duration}
                          </span>
                        </div>
                      </div>

                      {/* Status */}
                      <div>
                        {item.locked ? (
                          <div className="p-3 bg-gray-100 rounded-full">
                            <Lock className="size-5 text-[#696984]" />
                          </div>
                        ) : completed ? (
                          <div className="p-3 bg-green-100 rounded-full">
                            <CheckCircle className="size-5 text-green-600" />
                          </div>
                        ) : (
                          <Button className="h-[50px] px-6 rounded-[12px] bg-[#49bbbd] hover:bg-[#3a9a9c]">
                            <PlayCircle className="size-5 mr-2" />
                            Start
                          </Button>
                        )}
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      <Footer />
    </div>
  );
}
