import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { orgApi } from "../../services/orgApi";

interface CreateOrganizationModalProps {
  onClose: () => void;
  /** Called after a successful POST /org. */
  onCreated: () => void;
}

const FIELD_STYLE = { width: "100%", borderRadius: 12, border: "1px solid #e5e7eb", padding: 12, background: "white", resize: "vertical" as const };
const LABEL_CLASS = "font-['Poppins',sans-serif] text-[14px] text-[#252641] mb-2 block";

/**
 * Lightweight modal form that creates an organization owned by the signed-in user.
 * Layout uses inline styles because the Tailwind stylesheet is pre-built.
 * @param props - Close/created callbacks.
 */
export default function CreateOrganizationModal({ onClose, onCreated }: CreateOrganizationModalProps) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /** Validates the form and submits the new organization. */
  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError("Please enter an organization name.");
      return;
    }
    setIsSubmitting(true);
    setError(null);
    try {
      const org = await orgApi.createOrganization({ name: name.trim(), description: description.trim() || undefined });
      toast.success(`Organization "${org.name}" created.`);
      onCreated();
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : "Failed to create the organization.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      style={{ position: "fixed", inset: 0, zIndex: 50, background: "rgba(0,0,0,0.4)", display: "flex", alignItems: "center", justifyContent: "center" }}
      onClick={() => !isSubmitting && onClose()}
      data-testid="create-org-modal"
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        style={{ background: "white", borderRadius: 20, padding: 32, width: 520, maxWidth: "90vw", display: "flex", flexDirection: "column", gap: 20 }}
      >
        <h2 className="font-['Poppins',sans-serif] text-[24px] text-[#2f327d]">Add Organization</h2>

        <div>
          <label className={LABEL_CLASS} htmlFor="create-org-name">Name</label>
          <Input id="create-org-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. HCMUT Computer Science" data-testid="create-org-name-input" />
        </div>

        <div>
          <label className={LABEL_CLASS} htmlFor="create-org-description">Description (optional)</label>
          <textarea
            id="create-org-description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={3}
            style={FIELD_STYLE}
            data-testid="create-org-description-input"
          />
        </div>

        {error && (
          <p className="text-[14px]" style={{ color: "#e63946" }} data-testid="create-org-error">{error}</p>
        )}

        <div style={{ display: "flex", justifyContent: "flex-end", gap: 12 }}>
          <Button type="button" variant="outline" onClick={onClose} disabled={isSubmitting} data-testid="create-org-cancel-btn">
            Cancel
          </Button>
          <Button type="submit" disabled={isSubmitting} className="bg-[#49bbbd] hover:bg-[#3a9a9c] text-white" data-testid="create-org-submit-btn">
            {isSubmitting ? "Creating..." : "Create Organization"}
          </Button>
        </div>
      </form>
    </div>
  );
}
