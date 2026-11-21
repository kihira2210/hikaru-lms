import { useEffect, useState } from "react";
import NavigationHeader from "../shared/NavigationHeader";
import { BookOpen, Clock, TrendingUp, Award } from "lucide-react";
import { Card } from "../ui/card";
import { Button } from "../ui/button";
import { Badge } from "../ui/badge";
import { ImageWithFallback } from "../figma/ImageWithFallback";
import {
  identityApi,
  organizationApi,
  tokenStorage,
} from "../../services/apiClient";

interface UserHomepageProps {
  onNavigate: (page: string, data?: any) => void;
  onSignOut: () => void;
  currentUser: { name: string; email: string; avatar?: string };
}

const DEFAULT_COURSE_IMAGES = [
  "https://images.unsplash.com/photo-1762330910399-95caa55acf04?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3Nzg4Nzd8MHwxfHNlYXJjaHwxfHxvbmxpbmUlMjBsZWFybmluZyUyMGVkdWNhdGlvbnxlbnwxfHx8fDE3NjI1MjcyNzh8MA&ixlib=rb-4.1.0&q=80&w=1080&utm_source=figma&utm_medium=referral",
  "https://images.unsplash.com/photo-1758270704021-361c165d68fd?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3Nzg4Nzd8MHwxfHNlYXJjaHwxfHxzdHVkZW50cyUyMGNsYXNzcm9vbSUyMGxlYXJuaW5nfGVufDF8fHx8MTc2MjUyOTk1NHww&ixlib=rb-4.1.0&q=80&w=1080&utm_source=figma&utm_medium=referral",
  "https://images.unsplash.com/photo-1706528010331-0f12582db334?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3Nzg4Nzd8MHwxfHNlYXJjaHwxfHxib29rcyUyMGxpYnJhcnklMjBzdHVkeXxlbnwxfHx8fDE3NjI1OTA3MDN8MA&ixlib=rb-4.1.0&q=80&w=1080&utm_source=figma&utm_medium=referral",
];

export default function UserHomepage({
  onNavigate,
  onSignOut,
  currentUser,
}: UserHomepageProps) {
  const [currentPage] = useState("home");
  const storedUser = tokenStorage.getStoredUser();

  const [displayUser, setDisplayUser] = useState({
    name: storedUser?.fullName || currentUser.name || "Student",
    email: storedUser?.email || currentUser.email || "",
    avatar: storedUser?.avatarUrl || currentUser.avatar,
  });

  const [myCourses, setMyCourses] = useState<
    Array<{
      id: string | number;
      title: string;
      organization: string;
      progress: number;
      nextLesson: string;
      image: string;
    }>
  >([
    {
      id: 1,
      title: "JavaScript Fundamentals",
      organization: "Tech Academy",
      progress: 65,
      nextLesson: "Async/Await Patterns",
      image: DEFAULT_COURSE_IMAGES[0],
    },
    {
      id: 2,
      title: "Advanced React Patterns",
      organization: "Code School",
      progress: 40,
      nextLesson: "Custom Hooks",
      image: DEFAULT_COURSE_IMAGES[1],
    },
    {
      id: 3,
      title: "UI/UX Design Principles",
      organization: "Design Hub",
      progress: 85,
      nextLesson: "User Testing",
      image: DEFAULT_COURSE_IMAGES[2],
    },
  ]);

  useEffect(() => {
    let isMounted = true;

    async function loadDataFromBackend() {
      try {
        const [profile, orgAndCourses] = await Promise.all([
          identityApi.getMe(),
          organizationApi.getMyOrganizationsAndCourses(),
        ]);

        if (!isMounted) return;

        if (profile) {
          setDisplayUser({
            name: profile.fullName || profile.username,
            email: profile.email,
            avatar: profile.avatarUrl || currentUser.avatar,
          });
        }

        if (orgAndCourses?.courses && orgAndCourses.courses.length > 0) {
          const mappedCourses = orgAndCourses.courses.map((c, idx) => ({
            id: c.id,
            orgId: c.organizationId,
            title: c.title,
            organization: c.organization?.name || "Hikaru Academy",
            progress: 65,
            nextLesson: c.inviteCode
              ? `Invite Code: ${c.inviteCode}`
              : "Module 1: Core Concepts",
            image: DEFAULT_COURSE_IMAGES[idx % DEFAULT_COURSE_IMAGES.length],
          }));
          setMyCourses(mappedCourses);
        }
      } catch (err) {
        console.warn("Using fallback course data:", err);
      }
    }

    loadDataFromBackend();
    return () => {
      isMounted = false;
    };
  }, [currentUser.avatar]);

  const stats = [
    {
      icon: BookOpen,
      label: "Courses Enrolled",
      value: String(myCourses.length),
      color: "#49bbbd",
    },
    { icon: Award, label: "Completed", value: "2", color: "#f48c06" },
    { icon: Clock, label: "Hours Learned", value: "47", color: "#545ae8" },
    {
      icon: TrendingUp,
      label: "Avg. Progress",
      value: "65%",
      color: "#e63946",
    },
  ];

  const handleSignOutClick = () => {
    identityApi.logout();
    onSignOut();
  };

  return (
    <div className="min-h-screen bg-white flex flex-col">
      <NavigationHeader
        onNavigate={onNavigate}
        onSignOut={handleSignOutClick}
        currentPage={currentPage}
        currentUser={displayUser}
        isAdmin={false}
      />

      {/* Hero Section */}
      <div className="relative bg-[#9DCCFF] bg-opacity-20 py-16">
        <div className="max-w-[1680px] mx-auto px-[120px]">
          <div className="grid grid-cols-2 gap-12 items-center">
            <div>
              <h1 className="font-['Poppins',sans-serif] text-[44px] text-[#2f327d] mb-6">
                Welcome Back, {displayUser.name}!
              </h1>
              <p className="font-['Poppins',sans-serif] text-[24px] text-[#696984] mb-8 leading-[1.8]">
                Continue your learning journey and achieve your goals with our
                comprehensive courses.
              </p>
              <Button
                onClick={() => onNavigate("quick-create")}
                className="bg-[#49bbbd] h-[63px] px-8 rounded-[12px] hover:bg-[#3a9a9c]"
              >
                Browse Courses
              </Button>
            </div>
            <div className="rounded-[20px] overflow-hidden h-[400px]">
              <ImageWithFallback
                src={DEFAULT_COURSE_IMAGES[0]}
                alt="Learning"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-[1680px] mx-auto px-[120px] py-16">
        {/* Stats */}
        <div className="grid grid-cols-4 gap-6 mb-16">
          {stats.map((stat, index) => (
            <Card
              key={index}
              className="p-6 rounded-[20px] shadow-[0px_18.83px_47.08px_0px_rgba(47,50,125,0.1)]"
            >
              <div
                className="p-3 rounded-[12px] w-fit mb-4"
                style={{ backgroundColor: `${stat.color}20` }}
              >
                <stat.icon className="size-6" style={{ color: stat.color }} />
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

        {/* My Courses */}
        <div>
          <div className="flex items-center justify-between mb-8">
            <h2 className="font-['Poppins',sans-serif] text-[30px] text-black">
              Continue Learning
            </h2>
            <button
              onClick={() => onNavigate("history")}
              className="font-['Poppins',sans-serif] text-[18px] text-[#49bbbd] hover:underline"
            >
              View All
            </button>
          </div>

          <div className="grid grid-cols-3 gap-8">
            {myCourses.map((course) => (
              <Card
                key={course.id}
                onClick={() => onNavigate("course-detail", course)}
                className="rounded-[20px] shadow-[0px_18.83px_47.08px_0px_rgba(47,50,125,0.1)] hover:shadow-xl transition-all overflow-hidden cursor-pointer"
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
                  <Badge className="bg-[#49bbbd] mb-3">
                    {course.organization}
                  </Badge>

                  <h3 className="font-['Poppins',sans-serif] text-[20px] text-[#252641] mb-4">
                    {course.title}
                  </h3>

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

                  <p className="font-['Poppins',sans-serif] text-[14px] text-[#696984] mb-4">
                    Next: {course.nextLesson}
                  </p>

                  <Button className="w-full h-[50px] rounded-[12px] bg-[#49bbbd] hover:bg-[#3a9a9c]">
                    Continue Learning
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}