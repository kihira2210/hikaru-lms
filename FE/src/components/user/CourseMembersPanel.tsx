import { useCallback, useEffect, useState, type FormEvent } from "react";
import { AlertCircle, Trash2, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { Card } from "../ui/card";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Alert, AlertDescription } from "../ui/alert";
import { errorMessage } from "../shared/ModalShell";
import { orgApi, type CourseMemberDto, type CourseMemberRole } from "../../services/orgApi";
import { COURSE_ROLE_COLORS, COURSE_ROLE_LABELS } from "../../services/permissions";

interface CourseMembersPanelProps {
  orgId: string;
  courseId: string;
  /** True for the course Owner: enables add / role switch / remove actions. */
  canManageMembers: boolean;
  /** Called after a roster mutation (e.g. to refresh member counts). */
  onChanged?: () => void;
}

const FONT = "font-['Poppins',sans-serif]";
const SELECT_STYLE = { height: 40, borderRadius: 10, border: "1px solid #e5e7eb", padding: "0 10px", background: "white" };
/** Labels of assignable membership roles. */
const MEMBER_ROLE_LABELS: Record<CourseMemberRole, string> = { STUDENT: "Student", TEACHER: "Co-Instructor" };

/**
 * "Members" tab of CourseDetail: course roster (any member) plus, for the Owner, an add-by-email
 * form, a Student ↔ Co-Instructor switcher and a remove action per member.
 * @param props - Course identifiers and whether the caller owns the course.
 */
export default function CourseMembersPanel({ orgId, courseId, canManageMembers, onChanged }: CourseMembersPanelProps) {
  const [members, setMembers] = useState<CourseMemberDto[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [newRole, setNewRole] = useState<CourseMemberRole>("STUDENT");
  const [busyId, setBusyId] = useState<string | null>(null);

  /** Fetches the course roster. */
  const load = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      setMembers(await orgApi.getCourseMembers(orgId, courseId));
    } catch (err) {
      setError(errorMessage(err, "Failed to load course members."));
    } finally {
      setIsLoading(false);
    }
  }, [orgId, courseId]);

  useEffect(() => {
    void load();
  }, [load]);

  /** Runs a member mutation with a busy flag, toast feedback and a roster refresh. */
  const mutate = async (id: string, action: () => Promise<unknown>, success: string) => {
    setBusyId(id);
    try {
      await action();
      toast.success(success);
      await load();
      onChanged?.();
      return true;
    } catch (err) {
      toast.error(errorMessage(err, "The member update failed."));
      return false;
    } finally {
      setBusyId(null);
    }
  };

  /** Adds a member by email. */
  const handleAdd = async (e: FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return void toast.error("Please enter the member's email.");
    const ok = await mutate("new", () => orgApi.addCourseMember(orgId, courseId, { email: email.trim(), role: newRole }), "Member added.");
    if (ok) setEmail("");
  };

  /** Confirms and removes a member. */
  const handleRemove = (member: CourseMemberDto) => {
    if (!window.confirm(`Remove ${member.fullName || member.email} from this course?`)) return;
    void mutate(member.id, () => orgApi.removeCourseMember(orgId, courseId, member.id), "Member removed.");
  };

  const roleOf = (member: CourseMemberDto): CourseMemberRole => (member.role === "TEACHER" ? "TEACHER" : "STUDENT");
  /** Owners (organization owner / course creator) have a fixed role and cannot be removed. */
  const isOwnerRow = (member: CourseMemberDto) => member.isOwner === true || member.role === "OWNER";

  return (
    <div data-testid="course-members-panel">
      {canManageMembers && (
        <form onSubmit={handleAdd} className="flex items-center gap-3 mb-8" style={{ flexWrap: "wrap" }} data-testid="add-member-form">
          <Input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="member@example.com"
            className="h-[48px] rounded-[12px]"
            style={{ width: 320 }}
            data-testid="add-member-email-input"
          />
          <select value={newRole} onChange={(e) => setNewRole(e.target.value as CourseMemberRole)} style={{ ...SELECT_STYLE, height: 48 }} data-testid="add-member-role-select">
            <option value="STUDENT">Student</option>
            <option value="TEACHER">Co-Instructor</option>
          </select>
          <Button type="submit" disabled={busyId === "new"} className="h-[48px] px-6 rounded-[12px] bg-[#49bbbd] hover:bg-[#3a9a9c]" data-testid="add-member-submit-btn">
            <UserPlus className="size-4 mr-2" />
            {busyId === "new" ? "Adding..." : "Add Member"}
          </Button>
        </form>
      )}

      {error && (
        <Alert variant="destructive" className="mb-6" data-testid="course-members-error">
          <AlertCircle />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      {isLoading && <div className="py-10 text-center text-gray-500" data-testid="course-members-loading">Loading members...</div>}
      {!isLoading && !error && members.length === 0 && (
        <div className="py-10 text-center text-gray-500" data-testid="course-members-empty">No members have joined this course yet.</div>
      )}

      <div className="space-y-3">
        {members.map((member) => (
          <Card key={member.id} className="p-5 rounded-[16px]" data-testid={`course-member-row-${member.id}`}>
            <div className="flex items-center justify-between" style={{ gap: 16 }}>
              <div style={{ minWidth: 0 }}>
                <p className={`${FONT} text-[18px] text-[#252641]`}>{member.fullName || member.email}</p>
                <p className={`${FONT} text-[14px] text-[#696984]`}>{member.email}</p>
              </div>
              <div className="flex items-center gap-3">
                {member.status !== "ACTIVE" && <Badge variant="secondary">{member.status}</Badge>}
                {isOwnerRow(member) ? (
                  <Badge style={{ background: COURSE_ROLE_COLORS.OWNER }} data-testid={`member-owner-badge-${member.id}`}>
                    {COURSE_ROLE_LABELS.OWNER}
                  </Badge>
                ) : canManageMembers ? (
                  <select
                    value={roleOf(member)}
                    disabled={busyId === member.id}
                    onChange={(e) => {
                      const role = e.target.value as CourseMemberRole;
                      void mutate(member.id, () => orgApi.updateCourseMemberRole(orgId, courseId, member.id, role), `Role changed to ${MEMBER_ROLE_LABELS[role]}.`);
                    }}
                    style={SELECT_STYLE}
                    data-testid={`member-role-select-${member.id}`}
                  >
                    <option value="STUDENT">Student</option>
                    <option value="TEACHER">Co-Instructor</option>
                  </select>
                ) : (
                  <Badge className={roleOf(member) === "TEACHER" ? "bg-[#545ae8]" : "bg-[#49bbbd]"}>{MEMBER_ROLE_LABELS[roleOf(member)]}</Badge>
                )}
                {canManageMembers && !isOwnerRow(member) && (
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={busyId === member.id}
                    style={{ color: "#e63946" }}
                    onClick={() => handleRemove(member)}
                    data-testid={`member-remove-btn-${member.id}`}
                  >
                    <Trash2 className="size-4" />
                  </Button>
                )}
              </div>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
