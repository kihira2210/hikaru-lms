import { useEffect, useState } from "react";
import { Sparkles } from "lucide-react";
import { Card } from "../ui/card";
import { Progress } from "../ui/progress";
import { aiApi, type AIQuotaDto } from "../../services/aiApi";

/**
 * Compact AI allowance card (GET /ai/quota, FR-04 / UC-02): remaining AI requests today.
 * Failures are shown inline and never block the settings screen.
 */
export default function AIQuotaCard() {
  const [quota, setQuota] = useState<AIQuotaDto | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    aiApi
      .getQuota()
      .then((data) => alive && setQuota(data))
      .catch(() => alive && setError("AI quota unavailable."));
    return () => {
      alive = false;
    };
  }, []);

  const percent = quota && quota.dailyRequestLimit > 0 ? (quota.remainingRequestsToday / quota.dailyRequestLimit) * 100 : 0;

  return (
    <Card className="p-6 rounded-[20px] shadow-[0px_18.83px_47.08px_0px_rgba(47,50,125,0.1)] mt-6" data-testid="settings-ai-quota">
      <div className="flex items-center gap-2 mb-3">
        <Sparkles className="size-5 text-[#56b4b8]" />
        <span className="font-['Poppins',sans-serif] text-[18px] text-[#252641]">AI requests today</span>
      </div>
      {error && <p className="text-sm text-gray-500" data-testid="settings-ai-quota-error">{error}</p>}
      {!error && !quota && <p className="text-sm text-gray-500">Loading...</p>}
      {quota && (
        <>
          <p className="font-['Poppins',sans-serif] text-[24px] text-[#2f327d] mb-2" data-testid="settings-ai-quota-remaining">
            {quota.remainingRequestsToday} / {quota.dailyRequestLimit}
          </p>
          <Progress value={percent} className="h-2 mb-2" />
          <p className="text-xs text-gray-500">
            {quota.isBlocked ? "AI features are blocked for this account." : "Remaining requests reset daily (UTC)."}
          </p>
        </>
      )}
    </Card>
  );
}
