import { Bell, Info, Mail } from "lucide-react";
import { Card } from "../ui/card";
import { Button } from "../ui/button";
import { Switch } from "../ui/switch";
import type { UserProfileDto } from "../../services/userApi";
import { formatDate } from "../shared/contentTypeMeta";

const CARD_CLASS = "p-8 rounded-[20px] shadow-[0px_18.83px_47.08px_0px_rgba(47,50,125,0.1)]";
const TITLE_CLASS = "font-['Poppins',sans-serif] text-[24px] text-[#252641] mb-6";

/** Informational note explaining that a feature is not available in the MVP. */
const MvpNote = ({ text }: { text: string }) => (
  <div className="flex items-start gap-3 p-4 bg-gray-50 rounded-[12px] mb-6">
    <Info className="size-5 text-[#49bbbd]" style={{ flexShrink: 0, marginTop: 2 }} />
    <p className="font-['Poppins',sans-serif] text-[14px] text-[#696984]">{text}</p>
  </div>
);

/** Read-only label/value row. */
const InfoRow = ({ label, value, testId }: { label: string; value: string; testId: string }) => (
  <div className="flex items-center justify-between p-4 bg-gray-50 rounded-[12px]">
    <span className="font-['Poppins',sans-serif] text-[16px] text-[#696984]">{label}</span>
    <span className="font-['Poppins',sans-serif] text-[16px] text-[#252641]" data-testid={testId}>{value}</span>
  </div>
);

/** Notifications tab: delivery channels are not implemented yet, so switches are disabled. */
export function NotificationsTab() {
  const channels = [
    { icon: Mail, label: "Email Notifications", hint: "Updates about courses and quiz results" },
    { icon: Bell, label: "In-app Notifications", hint: "Alerts for new course materials" },
  ];
  return (
    <Card className={CARD_CLASS} data-testid="settings-notifications-tab">
      <h2 className={TITLE_CLASS}>Notification Preferences</h2>
      <MvpNote text="Notification delivery is not available in this version. These preferences will be enabled in a future release." />
      <div className="space-y-4">
        {channels.map((c) => (
          <div key={c.label} className="flex items-center justify-between p-4 bg-gray-50 rounded-[12px]">
            <div className="flex items-center gap-3">
              <c.icon className="size-5 text-[#49bbbd]" />
              <div>
                <p className="font-['Poppins',sans-serif] text-[18px] text-[#252641]">{c.label}</p>
                <p className="font-['Poppins',sans-serif] text-[14px] text-[#696984]">{c.hint}</p>
              </div>
            </div>
            <Switch checked={false} disabled />
          </div>
        ))}
      </div>
    </Card>
  );
}

/**
 * Security tab: real account/session facts; password change is not exposed by the backend yet.
 * @param props - Loaded profile and the sign-out handler.
 */
export function SecurityTab({ user, onSignOut }: { user: UserProfileDto; onSignOut: () => void }) {
  return (
    <Card className={CARD_CLASS} data-testid="settings-security-tab">
      <h2 className={TITLE_CLASS}>Security</h2>
      <div className="space-y-4 mb-6">
        <InfoRow label="Username" value={user.username} testId="settings-username" />
        <InfoRow label="Account Status" value={user.status} testId="settings-status" />
        <InfoRow label="Member Since" value={formatDate(user.createdAt)} testId="settings-created-at" />
        <InfoRow label="Last Profile Update" value={formatDate(user.updatedAt)} testId="settings-updated-at" />
      </div>
      <MvpNote text="Password changes are not available in this version. Contact your organization administrator if you need a reset." />
      <Button
        variant="outline"
        onClick={onSignOut}
        className="w-full h-[60px] rounded-[12px] text-red-600"
        data-testid="settings-signout-btn"
      >
        Sign Out of This Device
      </Button>
    </Card>
  );
}

/** Language the UI is actually rendered in (the stored `user.language` preference is not applied yet). */
const UI_LANGUAGE = "English";

/**
 * Read-only platform facts (the UI is English-only for now).
 * @param _props - Loaded profile; kept for a future per-user language preference.
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function PlatformTab(_props: { user: UserProfileDto }) {
  return (
    <Card className={CARD_CLASS} data-testid="settings-platform-tab">
      <h2 className={TITLE_CLASS}>Platform</h2>
      <div className="space-y-4">
        <InfoRow label="Platform" value="Hikaru LMS" testId="settings-platform-name" />
        <InfoRow label="Interface Language" value={UI_LANGUAGE} testId="settings-language" />
        <p className="font-['Poppins',sans-serif] text-[13px] text-[#696984]" style={{ marginTop: 6, paddingLeft: 16 }} data-testid="settings-language-note">
          Vietnamese localization is planned for a future release.
        </p>
        <InfoRow label="Time Zone" value={Intl.DateTimeFormat().resolvedOptions().timeZone} testId="settings-timezone" />
      </div>
    </Card>
  );
}
