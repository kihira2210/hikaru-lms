import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Input } from "../ui/input";
import { orgApi, type CourseDto } from "../../services/orgApi";
import ModalShell, { MODAL_FIELD_STYLE, MODAL_LABEL_CLASS, errorMessage } from "./ModalShell";

/** Course statuses accepted by PUT /org/:id/course/:cid. */
const COURSE_STATUSES = ["DRAFT", "PUBLISHED", "ARCHIVED"];

interface CreateCourseModalProps {
  /** Organizations the user may create courses in (the organizations they own). */
  organizations: { id: string; name: string }[];
  /** Organization preselected in the selector (e.g. the scoped organization). */
  defaultOrgId?: string;
  /** When provided, the modal edits this course (PUT) instead of creating one. */
  course?: CourseDto;
  onClose: () => void;
  /** Called with the saved course after a successful create or update. */
  onCreated: (course: CourseDto) => void;
}

/**
 * Modal form that creates a course in an owned organization, or edits an owned course.
 * @param props - Selectable organizations, optional course to edit and close/saved callbacks.
 */
export default function CreateCourseModal({ organizations, defaultOrgId, course, onClose, onCreated }: CreateCourseModalProps) {
  const isEdit = !!course;
  const [orgId, setOrgId] = useState(course?.organizationId ?? defaultOrgId ?? organizations[0]?.id ?? "");
  const [title, setTitle] = useState(course?.title ?? "");
  const [description, setDescription] = useState(course?.description ?? "");
  const [category, setCategory] = useState(course?.category ?? "");
  const [status, setStatus] = useState(course?.status ?? "PUBLISHED");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /** Validates the form and submits the course. */
  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!orgId || !title.trim()) {
      setError("Please select an organization and enter a course title.");
      return;
    }
    setIsSubmitting(true);
    setError(null);
    try {
      const fields = { title: title.trim(), description: description.trim() || undefined, category: category.trim() || undefined };
      const saved = isEdit
        ? await orgApi.updateCourse(orgId, course.id, {
            ...fields,
            description: fields.description ?? null,
            category: fields.category ?? null,
            status,
          })
        : await orgApi.createCourse(orgId, fields);
      toast.success(`Course "${saved.title}" ${isEdit ? "updated" : "created"}.`);
      onCreated(saved);
    } catch (err) {
      setError(errorMessage(err, `Failed to ${isEdit ? "update" : "create"} the course.`));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <ModalShell
      title={isEdit ? "Edit Course" : "Create Course"}
      testId={isEdit ? "edit-course" : "create-course"}
      submitLabel={isEdit ? "Save Changes" : "Create Course"}
      isSubmitting={isSubmitting}
      error={error}
      onSubmit={handleSubmit}
      onClose={onClose}
    >
      {!isEdit && (
        <div>
          <label className={MODAL_LABEL_CLASS} htmlFor="course-form-org">Organization</label>
          <select id="course-form-org" value={orgId} onChange={(e) => setOrgId(e.target.value)} style={MODAL_FIELD_STYLE} data-testid="course-form-org-select">
            {organizations.map((org) => (
              <option key={org.id} value={org.id}>{org.name}</option>
            ))}
          </select>
        </div>
      )}
      <div>
        <label className={MODAL_LABEL_CLASS} htmlFor="course-form-title">Title</label>
        <Input id="course-form-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Introduction to Databases" data-testid="course-form-title-input" />
      </div>
      <div>
        <label className={MODAL_LABEL_CLASS} htmlFor="course-form-category">Category (optional)</label>
        <Input id="course-form-category" value={category} onChange={(e) => setCategory(e.target.value)} placeholder="e.g. Computer Science" data-testid="course-form-category-input" />
      </div>
      <div>
        <label className={MODAL_LABEL_CLASS} htmlFor="course-form-description">Description (optional)</label>
        <textarea
          id="course-form-description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          rows={3}
          style={{ ...MODAL_FIELD_STYLE, padding: 12, resize: "vertical" }}
          data-testid="course-form-description-input"
        />
      </div>
      {isEdit && (
        <div>
          <label className={MODAL_LABEL_CLASS} htmlFor="course-form-status">Status</label>
          <select id="course-form-status" value={status} onChange={(e) => setStatus(e.target.value)} style={MODAL_FIELD_STYLE} data-testid="course-form-status-select">
            {COURSE_STATUSES.map((s) => (
              <option key={s} value={s}>{s.charAt(0) + s.slice(1).toLowerCase()}</option>
            ))}
          </select>
        </div>
      )}
    </ModalShell>
  );
}
