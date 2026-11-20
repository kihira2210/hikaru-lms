import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { createOrganizationCourse } from "../../services/adminApi";
import type { CourseDto } from "../../services/orgApi";

interface CreateCourseModalProps {
  organizations: { id: string; name: string }[];
  /** Organization preselected in the selector (e.g. the scoped organization). */
  defaultOrgId?: string;
  onClose: () => void;
  /** Called with the new course after a successful POST /org/:id/course. */
  onCreated: (course: CourseDto) => void;
}

const FIELD_STYLE = { width: "100%", height: 48, borderRadius: 12, border: "1px solid #e5e7eb", padding: "0 12px", background: "white" };
const LABEL_CLASS = "font-['Poppins',sans-serif] text-[14px] text-[#252641] mb-2 block";

/**
 * Lightweight modal form that creates a course inside a selected organization.
 * Layout uses inline styles because the Tailwind stylesheet is pre-built.
 * @param props - Selectable organizations and close/created callbacks.
 */
export default function CreateCourseModal({ organizations, defaultOrgId, onClose, onCreated }: CreateCourseModalProps) {
  const [orgId, setOrgId] = useState(defaultOrgId ?? organizations[0]?.id ?? "");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /** Validates the form and submits the new course. */
  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!orgId || !title.trim()) {
      setError("Please select an organization and enter a course title.");
      return;
    }
    setIsSubmitting(true);
    setError(null);
    try {
      const course = await createOrganizationCourse(orgId, {
        title: title.trim(),
        description: description.trim() || undefined,
      });
      toast.success(`Course "${course.title}" created.`);
      onCreated(course);
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : "Failed to create the course.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      style={{ position: "fixed", inset: 0, zIndex: 50, background: "rgba(0,0,0,0.4)", display: "flex", alignItems: "center", justifyContent: "center" }}
      onClick={() => !isSubmitting && onClose()}
      data-testid="create-course-modal"
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        style={{ background: "white", borderRadius: 20, padding: 32, width: 520, maxWidth: "90vw", display: "flex", flexDirection: "column", gap: 20 }}
      >
        <h2 className="font-['Poppins',sans-serif] text-[24px] text-[#2f327d]">Create Course</h2>

        <div>
          <label className={LABEL_CLASS} htmlFor="create-course-org">Organization</label>
          <select id="create-course-org" value={orgId} onChange={(e) => setOrgId(e.target.value)} style={FIELD_STYLE} data-testid="create-course-org-select">
            {organizations.map((org) => (
              <option key={org.id} value={org.id}>{org.name}</option>
            ))}
          </select>
        </div>

        <div>
          <label className={LABEL_CLASS} htmlFor="create-course-title">Title</label>
          <Input id="create-course-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Introduction to Databases" data-testid="create-course-title-input" />
        </div>

        <div>
          <label className={LABEL_CLASS} htmlFor="create-course-description">Description (optional)</label>
          <textarea
            id="create-course-description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={3}
            style={{ ...FIELD_STYLE, height: "auto", padding: 12, resize: "vertical" }}
            data-testid="create-course-description-input"
          />
        </div>

        {error && (
          <p className="text-[14px]" style={{ color: "#e63946" }} data-testid="create-course-error">{error}</p>
        )}

        <div style={{ display: "flex", justifyContent: "flex-end", gap: 12 }}>
          <Button type="button" variant="outline" onClick={onClose} disabled={isSubmitting} data-testid="create-course-cancel-btn">
            Cancel
          </Button>
          <Button type="submit" disabled={isSubmitting} className="bg-[#49bbbd] hover:bg-[#3a9a9c] text-white" data-testid="create-course-submit-btn">
            {isSubmitting ? "Creating..." : "Create Course"}
          </Button>
        </div>
      </form>
    </div>
  );
}
