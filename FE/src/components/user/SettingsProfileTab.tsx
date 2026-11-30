import { useEffect, useState, type FormEvent } from "react";
import { AlertCircle, CheckCircle } from "lucide-react";
import { Card } from "../ui/card";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { Alert, AlertDescription } from "../ui/alert";
import { tokenStorage } from "../../services/httpClient";
import { formatAccountRole, userApi, type UserProfileDto } from "../../services/userApi";

const CARD_CLASS = "p-8 rounded-[20px] shadow-[0px_18.83px_47.08px_0px_rgba(47,50,125,0.1)]";

/**
 * Up to two initials of a name, used when the user has no avatar image.
 * @param name - Full name.
 */
const initialsOf = (name: string): string =>
  name.trim().split(/\s+/).slice(0, 2).map((part) => part.charAt(0).toUpperCase()).join("") || "U";

interface SettingsProfileTabProps {
  user: UserProfileDto;
  /** Called with the saved profile so the parent and the header can refresh. */
  onSaved: (user: UserProfileDto) => void;
  /** Reports whether the form holds unsaved edits (used to guard navigation). */
  onDirtyChange?: (dirty: boolean) => void;
}

/**
 * Profile tab: identity summary plus the editable full name (PATCH /user/me).
 * @param props - Loaded profile and the save callback.
 */
export default function SettingsProfileTab({ user, onSaved, onDirtyChange }: SettingsProfileTabProps) {
  const [fullName, setFullName] = useState(user.fullName);
  const [isSaving, setIsSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: "success" | "error"; text: string } | null>(null);

  // Re-sync the input when a fresh profile arrives
  useEffect(() => setFullName(user.fullName), [user.fullName]);

  const trimmed = fullName.trim();
  const isDirty = trimmed !== user.fullName;

  // Keep the parent informed so it can confirm before leaving with unsaved edits
  useEffect(() => {
    onDirtyChange?.(isDirty);
  }, [isDirty, onDirtyChange]);
  useEffect(() => () => onDirtyChange?.(false), [onDirtyChange]);

  /** Persists the full name and syncs the cached session profile. */
  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    // 1. Client-side validation
    if (!trimmed) {
      setFeedback({ kind: "error", text: "Full name cannot be empty." });
      return;
    }
    setIsSaving(true);
    setFeedback(null);
    try {
      // 2. Save on the backend, then 3. refresh the session cache used by the header
      const updated = await userApi.updateMe({ fullName: trimmed });
      tokenStorage.updateUserProfile({ fullName: updated.fullName });
      onSaved(updated);
      setFeedback({ kind: "success", text: "Profile updated successfully." });
    } catch (err) {
      console.error("Failed to update profile", err);
      setFeedback({ kind: "error", text: err instanceof Error && err.message ? err.message : "Failed to update profile." });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Card className={CARD_CLASS} data-testid="settings-profile-tab">
      {/* Identity summary */}
      <div className="flex items-center gap-6 mb-8 pb-8 border-b border-gray-200">
        <div
          className="rounded-full overflow-hidden flex items-center justify-center"
          style={{ width: 96, height: 96, flexShrink: 0, backgroundColor: "#56b4b8" }}
          data-testid="settings-profile-avatar"
        >
          {user.avatarUrl ? (
            <img src={user.avatarUrl} alt={user.fullName} className="w-full h-full object-cover" />
          ) : (
            <span className="font-['Poppins',sans-serif] text-white" style={{ fontSize: 36 }}>{initialsOf(user.fullName)}</span>
          )}
        </div>
        <div style={{ minWidth: 0 }}>
          <h2 className="font-['Poppins',sans-serif] text-[28px] text-[#252641] mb-1" data-testid="settings-profile-name">
            {user.fullName}
          </h2>
          <p className="font-['Poppins',sans-serif] text-[16px] text-[#696984] mb-2" data-testid="settings-profile-email">
            {user.email}
          </p>
          <Badge className="bg-[#49bbbd]" data-testid="settings-profile-role">{formatAccountRole(user)}</Badge>
        </div>
      </div>

      {/* Edit form */}
      <form className="space-y-6" onSubmit={handleSubmit}>
        <div className="space-y-2">
          <Label htmlFor="settings-full-name">Full Name</Label>
          <Input
            id="settings-full-name"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            maxLength={255}
            className="h-[60px] rounded-[12px]"
            data-testid="settings-fullname-input"
          />
        </div>
        <div className="space-y-2">
          <Label>Email</Label>
          <Input value={user.email} disabled className="h-[60px] rounded-[12px]" data-testid="settings-email-input" />
        </div>
        <div className="space-y-2">
          <Label>Role</Label>
          <Input value={formatAccountRole(user)} disabled className="h-[60px] rounded-[12px]" data-testid="settings-role-input" />
        </div>

        {feedback && (
          <Alert
            variant={feedback.kind === "error" ? "destructive" : "default"}
            data-testid={feedback.kind === "error" ? "settings-profile-error" : "settings-profile-success"}
          >
            {feedback.kind === "error" ? <AlertCircle /> : <CheckCircle className="text-green-600" />}
            <AlertDescription>{feedback.text}</AlertDescription>
          </Alert>
        )}

        <Button
          type="submit"
          disabled={isSaving || !isDirty}
          className="w-full h-[60px] rounded-[12px] bg-[#49bbbd] hover:bg-[#3a9a9c]"
          data-testid="settings-save-btn"
        >
          {isSaving ? "Saving..." : "Save Changes"}
        </Button>
      </form>
    </Card>
  );
}
