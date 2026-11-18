import { HelpCircle } from "lucide-react";
import { Card } from "../ui/card";
import type { AttemptSummaryDto, ContentKind } from "../../types/content";
import type { LibraryItem } from "../shared/useContentLibrary";
import { CONTENT_TYPE_META, formatDate, formatItemCount } from "../shared/contentTypeMeta";
import { attemptPercent, isAttemptPassed } from "../../utils/quizScoring";

const CARD_CLASS = "rounded-[20px] shadow-[0px_18.83px_47.08px_0px_rgba(47,50,125,0.1)]";
const KIND_ORDER: ContentKind[] = ["quiz", "flashcard", "document", "video"];

/** Muted placeholder shown when a panel has no data. */
const EmptyNote = ({ text, testId }: { text: string; testId: string }) => (
  <p className="font-['Poppins',sans-serif] text-[16px] text-[#696984] py-6 text-center" data-testid={testId}>{text}</p>
);

/**
 * Horizontal bar breakdown of the study items available to the learner, per content kind.
 * @param props - Catalog rows visible to the learner.
 */
export function LibraryBreakdownPanel({ items }: { items: LibraryItem[] }) {
  const counts = KIND_ORDER.map((kind) => ({ kind, count: items.filter((i) => i.kind === kind).length }));
  const max = Math.max(1, ...counts.map((c) => c.count));

  return (
    <Card className={`p-8 ${CARD_CLASS}`} data-testid="dashboard-library-breakdown">
      <div className="flex items-center justify-between mb-8">
        <h2 className="font-['Poppins',sans-serif] text-[24px] text-[#252641]">Study Library</h2>
        <p className="font-['Poppins',sans-serif] text-[16px] text-[#49bbbd]">{items.length} items available</p>
      </div>
      {items.length === 0 ? (
        <EmptyNote text="No study materials are available yet." testId="dashboard-library-empty" />
      ) : (
        <div className="space-y-5">
          {counts.map(({ kind, count }) => {
            const meta = CONTENT_TYPE_META[kind];
            return (
              <div key={kind}>
                <div className="flex items-center justify-between mb-2">
                  <span className="font-['Poppins',sans-serif] text-[16px] text-[#252641]">{meta.label}</span>
                  <span className="font-['Poppins',sans-serif] text-[14px] text-[#696984]">{count}</span>
                </div>
                <div className="w-full bg-gray-100 rounded-full" style={{ height: 10 }}>
                  <div className="rounded-full" style={{ height: 10, width: `${(count / max) * 100}%`, backgroundColor: meta.color }} />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}

/**
 * Quizzes the learner has not attempted yet (up to five).
 * @param props - Untried quizzes and the open handler.
 */
export function QuizzesToTryPanel({ quizzes, onOpen }: { quizzes: LibraryItem[]; onOpen: (id: string) => void }) {
  return (
    <Card className={`p-6 ${CARD_CLASS}`} data-testid="dashboard-quizzes-to-try">
      <div className="flex items-center gap-3 mb-6">
        <HelpCircle className="size-6 text-[#545ae8]" />
        <h2 className="font-['Poppins',sans-serif] text-[24px] text-[#252641]">Quizzes to Try</h2>
      </div>
      {quizzes.length === 0 ? (
        <EmptyNote text="You have tried every available quiz." testId="dashboard-quizzes-empty" />
      ) : (
        <div className="space-y-3">
          {quizzes.slice(0, 5).map((quiz) => (
            <button
              key={quiz.id}
              onClick={() => onOpen(quiz.id)}
              className="w-full text-left p-4 bg-gray-50 hover:bg-gray-100 rounded-[12px] border-l-4 border-[#545ae8] transition-colors"
              data-testid={`dashboard-quiz-btn-${quiz.id}`}
            >
              <p className="font-['Poppins',sans-serif] text-[16px] text-[#252641] mb-1 line-clamp-1">{quiz.title}</p>
              <p className="font-['Poppins',sans-serif] text-[14px] text-[#696984]">
                {formatItemCount("quiz", quiz.itemCount) ?? "Quiz"} · {quiz.courseTitle || "Public"}
              </p>
            </button>
          ))}
        </div>
      )}
    </Card>
  );
}

/**
 * Most recent quiz attempts with score and pass/fail status.
 * @param props - Attempts (newest first) and the open handler.
 */
export function RecentAttemptsPanel({ attempts, onOpen }: { attempts: AttemptSummaryDto[]; onOpen: (quizId: string) => void }) {
  return (
    <Card className={`${CARD_CLASS} overflow-hidden`} data-testid="dashboard-recent-attempts">
      <div className="p-6 bg-[#9DCCFF] bg-opacity-10">
        <h2 className="font-['Poppins',sans-serif] text-[24px] text-[#252641]">Recent Attempts</h2>
      </div>
      <div className="p-6">
        {attempts.length === 0 ? (
          <EmptyNote text="You have not attempted any quiz yet. Pick one to get started!" testId="dashboard-attempts-empty" />
        ) : (
          <div className="space-y-4">
            {attempts.slice(0, 5).map((attempt) => {
              const passed = isAttemptPassed(attempt);
              return (
                <button
                  key={attempt.id}
                  onClick={() => onOpen(attempt.quizId)}
                  className="w-full flex items-center justify-between p-4 bg-gray-50 hover:bg-gray-100 rounded-[12px] text-left transition-colors"
                  data-testid={`dashboard-attempt-${attempt.id}`}
                >
                  <div className="flex items-center gap-3" style={{ minWidth: 0 }}>
                    <span className={`px-3 py-1 rounded-full text-[12px] text-white font-['Poppins',sans-serif] ${passed ? "bg-[#49bbbd]" : "bg-[#e63946]"}`}>
                      {passed ? "passed" : "not passed"}
                    </span>
                    <h3 className="font-['Poppins',sans-serif] text-[18px] text-[#252641] line-clamp-1">{attempt.quizTitle}</h3>
                  </div>
                  <div className="text-right">
                    <p className="font-['Poppins',sans-serif] text-[24px] text-[#49bbbd]">{attemptPercent(attempt)}%</p>
                    <p className="font-['Poppins',sans-serif] text-[14px] text-[#696984]">{formatDate(attempt.finishedAt ?? attempt.startedAt)}</p>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </Card>
  );
}
