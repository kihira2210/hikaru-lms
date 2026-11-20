import { useCallback, useEffect, useState } from "react";
import { AlertCircle, BookOpen, Building2, HelpCircle, Sparkles, Users } from "lucide-react";
import NavigationHeader from "../shared/NavigationHeader";
import { Card } from "../ui/card";
import { Button } from "../ui/button";
import { Alert, AlertDescription } from "../ui/alert";
import { getAdminOverviewStats, type AdminOverviewStats } from "../../services/adminApi";

interface AdminReportProps {
  onNavigate: (page: string) => void;
  onSignOut?: () => void;
  currentUser?: { name: string; email: string; avatar?: string };
}

const CARD_SHADOW = "rounded-[20px] shadow-[0px_18.83px_47.08px_0px_rgba(47,50,125,0.1)]";

/** Formats an integer with thousands separators. */
const formatCount = (value: number) => value.toLocaleString("en-US");

/** Sums a daily series. */
const sum = (series: number[]) => series.reduce((total, n) => total + n, 0);

/**
 * Platform reports for system admins: global totals and 7-day activity trends
 * from GET /admin/stats/overview.
 * @param props - Navigation callbacks and the signed-in admin.
 */
export default function AdminReport({ onNavigate, onSignOut, currentUser }: AdminReportProps) {
  const [stats, setStats] = useState<AdminOverviewStats | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  /** Loads the overview statistics. */
  const load = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      setStats(await getAdminOverviewStats());
    } catch (err) {
      console.error("Failed to load overview statistics", err);
      setError(err instanceof Error && err.message ? err.message : "Failed to load statistics.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const summaryCards = stats
    ? [
        { label: "Total Users", value: stats.totalUsers, icon: Users, hint: `+${sum(stats.trends.newUsers)} in 7 days` },
        { label: "Organizations", value: stats.totalOrgs, icon: Building2 },
        { label: "Courses", value: stats.totalCourses, icon: BookOpen },
        { label: "Quizzes", value: stats.totalQuizzes, icon: HelpCircle, hint: `${sum(stats.trends.quizAttempts)} attempts in 7 days` },
        { label: "AI Requests", value: stats.totalAIRequests, icon: Sparkles, hint: `${sum(stats.trends.aiRequests)} in 7 days` },
      ]
    : [];

  const renderContent = () => {
    if (isLoading) {
      return <div className="py-10 text-center text-gray-500" data-testid="admin-report-loading">Loading statistics...</div>;
    }
    if (error || !stats) {
      return (
        <Alert variant="destructive" data-testid="admin-report-error">
          <AlertCircle />
          <AlertDescription className="flex items-center justify-between gap-4">
            <span>{error ?? "No statistics available."}</span>
            <Button variant="outline" size="sm" onClick={() => void load()} data-testid="admin-report-retry-btn">Retry</Button>
          </AlertDescription>
        </Alert>
      );
    }
    return (
      <>
        {/* Summary cards */}
        <div className="mb-12" style={{ display: "grid", gridTemplateColumns: "repeat(5, minmax(0, 1fr))", gap: 24 }}>
          {summaryCards.map(({ label, value, icon: Icon, hint }) => (
            <Card key={label} className={`p-6 ${CARD_SHADOW}`} data-testid={`admin-report-stat-${label.toLowerCase().replace(/\s+/g, "-")}`}>
              <Icon className="size-6 text-[#49bbbd] mb-4" />
              <p className="font-['Poppins',sans-serif] text-[32px] text-[#252641] mb-2">{formatCount(value)}</p>
              <p className="font-['Poppins',sans-serif] text-[16px] text-[#696984]">{label}</p>
              {hint && <p className="font-['Poppins',sans-serif] text-[14px] text-[#49bbbd] mt-2">{hint}</p>}
            </Card>
          ))}
        </div>

        {/* Daily activity (last 7 days) */}
        <Card className={`${CARD_SHADOW} overflow-hidden`} data-testid="admin-report-trends">
          <div className="p-6 bg-[#9DCCFF] bg-opacity-10">
            <h2 className="font-['Poppins',sans-serif] text-[24px] text-[#252641]">Daily Activity (Last 7 Days)</h2>
          </div>
          <div className="divide-y">
            <div className="grid grid-cols-4 gap-4 p-6">
              {["Date", "New Users", "Quiz Attempts", "AI Requests"].map((header) => (
                <p key={header} className="font-['Poppins',sans-serif] text-[16px] text-[#252641]">{header}</p>
              ))}
            </div>
            {stats.trends.days.map((day, i) => (
              <div key={day} className="grid grid-cols-4 gap-4 p-6 hover:bg-gray-50 transition-colors">
                <p className="font-['Poppins',sans-serif] text-[16px] text-[#696984]">{day}</p>
                <p className="font-['Poppins',sans-serif] text-[16px] text-[#252641]">{stats.trends.newUsers[i] ?? 0}</p>
                <p className="font-['Poppins',sans-serif] text-[16px] text-[#252641]">{stats.trends.quizAttempts[i] ?? 0}</p>
                <p className="font-['Poppins',sans-serif] text-[16px] text-[#252641]">{stats.trends.aiRequests[i] ?? 0}</p>
              </div>
            ))}
          </div>
        </Card>
      </>
    );
  };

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
        <div className="mb-12">
          <h1 className="font-['Poppins',sans-serif] text-[44px] text-[#2f327d] mb-4">Reports & Analytics</h1>
          <p className="font-['Poppins',sans-serif] text-[20px] text-[#696984]">
            Track performance and insights across your platform
          </p>
        </div>
        {renderContent()}
      </div>
    </div>
  );
}
