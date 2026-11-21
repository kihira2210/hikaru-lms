import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Input } from "../ui/input";
import { orgApi, type OrganizationDto } from "../../services/orgApi";
import ModalShell, { MODAL_FIELD_STYLE, MODAL_LABEL_CLASS, errorMessage } from "./ModalShell";

interface CreateOrganizationModalProps {
  /** When provided, the modal edits this organization (PUT /org/:id) instead of creating one. */
  organization?: Pick<OrganizationDto, "id" | "name" | "description">;
  onClose: () => void;
  /** Called after a successful create or update. */
  onCreated: () => void;
}

/**
 * Modal form that creates an organization owned by the signed-in user, or edits an owned one.
 * @param props - Optional organization to edit and close/saved callbacks.
 */
export default function CreateOrganizationModal({ organization, onClose, onCreated }: CreateOrganizationModalProps) {
  const isEdit = !!organization;
  const [name, setName] = useState(organization?.name ?? "");
  const [description, setDescription] = useState(organization?.description ?? "");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /** Validates the form and submits the organization. */
  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError("Please enter an organization name.");
      return;
    }
    setIsSubmitting(true);
    setError(null);
    try {
      const payload = { name: name.trim(), description: description.trim() || undefined };
      const org = isEdit
        ? await orgApi.updateOrganization(organization.id, { ...payload, description: payload.description ?? null })
        : await orgApi.createOrganization(payload);
      toast.success(`Organization "${org.name}" ${isEdit ? "updated" : "created"}.`);
      onCreated();
    } catch (err) {
      setError(errorMessage(err, `Failed to ${isEdit ? "update" : "create"} the organization.`));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <ModalShell
      title={isEdit ? "Edit Organization" : "Create Organization"}
      testId={isEdit ? "edit-org" : "create-org"}
      submitLabel={isEdit ? "Save Changes" : "Create Organization"}
      isSubmitting={isSubmitting}
      error={error}
      onSubmit={handleSubmit}
      onClose={onClose}
    >
      <div>
        <label className={MODAL_LABEL_CLASS} htmlFor="org-form-name">Name</label>
        <Input id="org-form-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. HCMUT Computer Science" data-testid="org-form-name-input" />
      </div>
      <div>
        <label className={MODAL_LABEL_CLASS} htmlFor="org-form-description">Description (optional)</label>
        <textarea
          id="org-form-description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          rows={3}
          style={{ ...MODAL_FIELD_STYLE, padding: 12, resize: "vertical" }}
          data-testid="org-form-description-input"
        />
      </div>
    </ModalShell>
  );
}
