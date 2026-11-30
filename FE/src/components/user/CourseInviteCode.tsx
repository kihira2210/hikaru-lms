import { useState } from "react";
import { RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import { orgApi } from "../../services/orgApi";
import { errorMessage } from "../shared/ModalShell";

interface CourseInviteCodeProps {
  orgId: string;
  courseId: string;
  inviteCode: string;
  /** True for the course Owner: shows the regenerate action (FR-07 / UC-04). */
  canRegenerate: boolean;
  /** Receives the freshly issued code. */
  onChanged: (inviteCode: string) => void;
}

/**
 * Invite code badge of a course; the Owner can rotate it (the old code stops working immediately).
 * @param props - Course identifiers, current code, permission and change callback.
 */
export default function CourseInviteCode({ orgId, courseId, inviteCode, canRegenerate, onChanged }: CourseInviteCodeProps) {
  const [isBusy, setIsBusy] = useState(false);

  /** Confirms, then requests a new invite code from the backend. */
  const handleRegenerate = async () => {
    if (!window.confirm(`Generate a new invite code? The current code "${inviteCode}" will stop working.`)) return;
    setIsBusy(true);
    try {
      const result = await orgApi.regenerateInviteCode(orgId, courseId);
      onChanged(result.inviteCode);
      toast.success(`New invite code: ${result.inviteCode}`);
    } catch (err) {
      toast.error(errorMessage(err, "Failed to regenerate the invite code."));
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <span className="inline-flex items-center gap-2">
      <Badge variant="outline" data-testid="course-invite-code">Invite code: {inviteCode}</Badge>
      {canRegenerate && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={isBusy}
          onClick={() => void handleRegenerate()}
          title="Generate a new invite code"
          data-testid="course-invite-regenerate-btn"
        >
          <RefreshCw className={`size-4 ${isBusy ? "animate-spin" : ""}`} />
          <span className="ml-1">{isBusy ? "Regenerating..." : "New code"}</span>
        </Button>
      )}
    </span>
  );
}
