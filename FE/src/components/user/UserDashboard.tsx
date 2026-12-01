import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertCircle, Award, BookOpen, ClipboardCheck, TrendingUp } from "lucide-react";
import IconTile from "../shared/IconTile";
import Navigation from "../shared/NavigationHeader";
import { Card } from "../ui/card";
import { Button } from "../ui/button";
import { Alert, AlertDescription } from "../ui/alert";
import { contentApi } from "../../services/contentApi";
import type { AttemptSummaryDto } from "../../types/content";
import { mapSummaryToLibraryItem, type LibraryItem } from "../shared/useContentLibrary";
import { attemptPercent, isAttemptPassed } from "../../utils/quizScoring";
import { LibraryBreakdownPanel, QuizzesToTryPanel, RecentAttemptsPanel } from "./DashboardPanels";

/** Maximum rows fetched per request (no pagination UI yet). */
const DASHBOARD_PAGE_SIZE = 100;

interface UserDashboardProps {
  onNavigate: (page: string, data?: any) => void;
  onSignOut?: () => void;
  currentUser?: { name: string; email: string; avatar?: string };
}

/**
 * Learner dashboard computed from real backend data:
 * attempt history (GET /content/attempts/my) and visible study items (GET /content/list).
 * @param props - Navigation callbacks and the signed-in user.
 */
export default function UserDashboard({ onNavigate, onSignOut, currentUser }: UserDashboardProps) {
  const [attempts, setAttempts] = useState<AttemptSummaryDto[]>([]);
  const [totalAttempts, setTotalAttempts] = useState(0);
  const [items, setItems] = useState<LibraryItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  /** Loads attempts and catalog in parallel. */
  const load = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [attemptPage, catalog] = await Promise.all([
        contentApi.getMyAttempts({ page: 1, limit: DASHBOARD_PAGE_SIZE }),
        contentApi.listContent({ limit: DASHBOARD_PAGE_SIZE }),
      ]);
      setAttempts(attemptPage.items);
      setTotalAttempts(attemptPage.pagination?.total ?? attemptPage.items.length);
      setItems(catalog.items.map(mapSummaryToLibraryItem));
    } catch (err) {
      console.error("Failed to load dashboard data", err);
      setError(err instanceof Error && err.message ? err.message : "Failed to load dashboard data.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  // 1. Aggregate metrics over the loaded attempts. Pass rate is per distinct quiz:
  //    a quiz counts as passed once any of its attempts reached the passing score.
  const metrics = useMemo(() => {
    const count = attempts.length;
    const avg = count > 0 ? Math.round(attempts.reduce((sum, a) => sum + attemptPercent(a), 0) / count) : 0;
    const attempted = new Set(attempts.map((a) => a.quizId));
    const passedQuizzes = new Set(attempts.filter(isAttemptPassed).map((a) => a.quizId));
    const passRate = attempted.size > 0 ? Math.round((passedQuizzes.size / attempted.size) * 100) : 0;
    return { avg, passedQuizzes: passedQuizzes.size, passRate, distinctQuizzes: attempted.size };
  }, [attempts]);

  // 2. Quizzes the learner has not attempted yet
  const untriedQuizzes = useMemo(() => {
    const attempted = new Set(attempts.map((a) => a.quizId));
    return items.filter((i) => i.kind === "quiz" && !attempted.has(i.id));
  }, [attempts, items]);

  const hasAttempts = attempts.length > 0;
  const stats = [
    { icon: ClipboardCheck, color: "#49bbbd", label: "Total Attempts", value: String(totalAttempts), note: `${metrics.distinctQuizzes} distinct quizzes` },
    { icon: TrendingUp, color: "#545ae8", label: "Avg. Score", value: hasAttempts ? `${metrics.avg}%` : "–", note: hasAttempts ? "Across all attempts" : "No attempts yet" },
    {
      icon: Award,
      color: "#f48c06",
      label: "Pass Rate",
      value: hasAttempts ? `${metrics.passRate}%` : "–",
      note: `${metrics.passedQuizzes} / ${metrics.distinctQuizzes} quizzes passed`,
    },
    { icon: BookOpen, color: "#2f327d", label: "Study Items", value: String(items.length), note: `${untriedQuizzes.length} quizzes not tried` },
  ];

  /** Opens a quiz in the backend-driven viewer. */
  const openQuiz = (quizId: string) => onNavigate("view-quiz", quizId);

  return (
    <div className="min-h-screen bg-white">
      <Navigation
        onNavigate={onNavigate}
        onSignOut={onSignOut ?? (() => {})}
        currentPage="dashboard"
        currentUser={currentUser ?? { name: "Learner", email: "" }}
        isAdmin={false}
      />

      <div className="max-w-[1680px] mx-auto px-[120px] py-16">
        {/* Header */}
        <div className="mb-12">
          <h1 className="font-['Poppins',sans-serif] text-[44px] text-[#2f327d] mb-4">My Dashboard</h1>
          <p className="font-['Poppins',sans-serif] text-[20px] text-[#696984]">Track your learning progress and achievements</p>
        </div>

        {isLoading ? (
          <div className="py-10 text-center text-gray-500" data-testid="dashboard-loading">Loading dashboard...</div>
        ) : error ? (
          <Alert variant="destructive" data-testid="dashboard-error">
            <AlertCircle />
            <AlertDescription className="flex items-center justify-between gap-4">
              <span>{error}</span>
              <Button variant="outline" size="sm" onClick={() => void load()} data-testid="dashboard-retry-btn">Retry</Button>
            </AlertDescription>
          </Alert>
        ) : (
          <>
            {/* Stats grid */}
            <div className="grid grid-cols-4 gap-6 mb-12">
              {stats.map((stat) => (
                <Card key={stat.label} className="p-6 rounded-[20px] shadow-[0px_18.83px_47.08px_0px_rgba(47,50,125,0.1)]" data-testid={`dashboard-stat-${stat.label.toLowerCase().replace(/[^a-z]+/g, "-")}`}>
                  <div style={{ marginBottom: 16 }}>
                    <IconTile icon={stat.icon} color={stat.color} />
                  </div>
                  <p className="font-['Poppins',sans-serif] text-[32px] text-[#252641] mb-2">{stat.value}</p>
                  <p className="font-['Poppins',sans-serif] text-[16px] text-[#696984] mb-1">{stat.label}</p>
                  <p className="font-['Poppins',sans-serif] text-[14px] text-[#49bbbd]">{stat.note}</p>
                </Card>
              ))}
            </div>

            <div className="grid grid-cols-3 gap-8">
              <div className="col-span-2">
                <LibraryBreakdownPanel items={items} />
              </div>
              <div className="col-span-1">
                <QuizzesToTryPanel quizzes={untriedQuizzes} onOpen={openQuiz} />
              </div>
            </div>

            <div className="mt-8">
              <RecentAttemptsPanel attempts={attempts} onOpen={openQuiz} />
            </div>
          </>
        )}
      </div>
    </div>
  );
}
