import { useState, type FormEvent } from "react";
import { KeyRound } from "lucide-react";
import { toast } from "sonner";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { orgApi } from "../../services/orgApi";
import { errorMessage } from "../shared/ModalShell";

interface JoinCourseFormProps {
  /** Called after a successful enrollment so the course list can refresh. */
  onJoined: () => void;
}

/**
 * Inline "Join Course with Code" form (POST /org/course/join-by-code).
 * @param props - Callback fired after joining.
 */
export default function JoinCourseForm({ onJoined }: JoinCourseFormProps) {
  const [code, setCode] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  /** Submits the invite code and reports the outcome. */
  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const inviteCode = code.trim();
    if (!inviteCode) {
      toast.error("Please enter a course invite code.");
      return;
    }
    setIsSubmitting(true);
    try {
      const result = await orgApi.joinCourseByCode(inviteCode);
      toast.success(result.alreadyJoined ? `You are already enrolled in "${result.course.title}".` : `Joined "${result.course.title}".`);
      setCode("");
      onJoined();
    } catch (err) {
      toast.error(errorMessage(err, "Unable to join the course."));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} style={{ display: "flex", alignItems: "center", gap: 12 }} data-testid="join-course-form">
      <div style={{ position: "relative", width: 260 }}>
        <KeyRound className="size-5 text-[#696984]" style={{ position: "absolute", left: 14, top: "50%", transform: "translateY(-50%)" }} />
        <Input
          value={code}
          onChange={(e) => setCode(e.target.value)}
          placeholder="Invite code (e.g. HKR-AB12CD)"
          className="h-[60px] rounded-[12px]"
          style={{ paddingLeft: 44 }}
          data-testid="join-course-code-input"
        />
      </div>
      <Button
        type="submit"
        variant="outline"
        disabled={isSubmitting}
        className="h-[60px] px-6 rounded-[12px] border-[#49bbbd] text-[#49bbbd]"
        data-testid="join-course-submit-btn"
      >
        {isSubmitting ? "Joining..." : "Join Course with Code"}
      </Button>
    </form>
  );
}
