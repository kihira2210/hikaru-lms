import { useCallback, useEffect, useState, type MouseEvent } from "react";
import { AlertCircle, BookOpen, Building2, CheckCircle, Crown, Pencil, Plus, Trash2, Users } from "lucide-react";
import { toast } from "sonner";
import Navigation from "../shared/NavigationHeader";
import { Card } from "../ui/card";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import { Alert, AlertDescription } from "../ui/alert";
import CreateOrganizationModal from "../shared/CreateOrganizationModal";
import { errorMessage } from "../shared/ModalShell";
import { orgApi, type OrganizationDto } from "../../services/orgApi";
import { formatDate } from "../shared/contentTypeMeta";

interface UserMyOrganizationProps {
  onNavigate: (page: string, data?: any) => void;
  onSignOut?: () => void;
  currentUser?: { name: string; email: string; avatar?: string };
}

const FONT = "font-['Poppins',sans-serif]";

/** Compact icon + label + value statistic of an organization card. */
const OrgStat = ({ icon: Icon, label, value }: { icon: typeof BookOpen; label: string; value: number }) => (
  <div>
    <div className="flex items-center gap-2 mb-2">
      <Icon className="size-5 text-[#696984]" />
      <p className={`${FONT} text-[14px] text-[#696984]`}>{label}</p>
    </div>
    <p className={`${FONT} text-[20px] text-[#252641]`}>{value}</p>
  </div>
);

/**
 * Unified "Organizations" screen of the User workspace (GET /org/my): every user can create
 * organizations, owners see an Owner badge plus Edit/Delete actions, and each card opens
 * the organization's course list.
 * @param props - Navigation callbacks and the signed-in user.
 */
export default function UserMyOrganization({ onNavigate, onSignOut, currentUser }: UserMyOrganizationProps) {
  const [organizations, setOrganizations] = useState<OrganizationDto[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editing, setEditing] = useState<OrganizationDto | null>(null);

  /** Fetches the user's organizations. */
  const load = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await orgApi.getMyOrganizations();
      setOrganizations(response.organizations ?? []);
    } catch (err) {
      console.error("Failed to load organizations", err);
      setError(errorMessage(err, "Failed to load organizations."));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  /** Opens the course list of an organization. */
  const openCourses = (org: OrganizationDto) =>
    onNavigate("organization-courses", { id: org.id, name: org.name, isOwner: !!org.isOwner });

  /** Closes the create/edit modal and refreshes the list. */
  const handleSaved = () => {
    setIsCreateOpen(false);
    setEditing(null);
    void load();
  };

  /** Confirms and deletes an owned organization. */
  const handleDelete = async (e: MouseEvent, org: OrganizationDto) => {
    e.stopPropagation();
    if (!window.confirm(`Delete "${org.name}" and all of its courses? This cannot be undone.`)) return;
    try {
      await orgApi.deleteOrganization(org.id);
      toast.success(`Organization "${org.name}" deleted.`);
      setOrganizations((prev) => prev.filter((o) => o.id !== org.id));
    } catch (err) {
      toast.error(errorMessage(err, "Failed to delete the organization."));
    }
  };

  const renderCard = (org: OrganizationDto) => (
    <Card
      key={org.id}
      onClick={() => openCourses(org)}
      className="p-8 rounded-[20px] shadow-[0px_18.83px_47.08px_0px_rgba(47,50,125,0.1)] hover:shadow-xl transition-all cursor-pointer"
      data-testid={`org-card-${org.id}`}
    >
      <div className="flex items-start justify-between mb-6" style={{ gap: 16 }}>
        <div className="flex items-center gap-4" style={{ minWidth: 0 }}>
          <div className="p-4 bg-[#49bbbd] bg-opacity-10 rounded-[12px]">
            <Building2 className="size-8 text-[#49bbbd]" />
          </div>
          <div style={{ minWidth: 0 }}>
            <h2 className={`${FONT} text-[24px] text-[#252641] mb-1`}>{org.name}</h2>
            <p className={`${FONT} text-[16px] text-[#696984]`}>{org.description || `Created ${formatDate(org.createdAt)}`}</p>
          </div>
        </div>
        <div className="flex items-center gap-2" style={{ flexShrink: 0 }}>
          {org.isOwner && (
            <Badge style={{ background: "#f48c06" }} data-testid={`org-owner-badge-${org.id}`}>
              <Crown className="size-4 mr-1" />
              Owner
            </Badge>
          )}
          {org.isVerified && (
            <Badge className="bg-[#49bbbd]">
              <CheckCircle className="size-4 mr-1" />
              Verified
            </Badge>
          )}
        </div>
      </div>

      <div className="grid grid-cols-3 gap-6">
        <OrgStat icon={BookOpen} label="Courses" value={org._count?.courses ?? 0} />
        <OrgStat icon={Users} label="Members" value={org._count?.members ?? 0} />
        <div className="flex items-end justify-end gap-2">
          {org.isOwner && (
            <>
              <Button
                variant="outline"
                size="sm"
                onClick={(e: MouseEvent) => {
                  e.stopPropagation();
                  setEditing(org);
                }}
                data-testid={`org-edit-btn-${org.id}`}
              >
                <Pencil className="size-4 mr-1" />
                Edit
              </Button>
              <Button
                variant="outline"
                size="sm"
                style={{ color: "#e63946" }}
                onClick={(e: MouseEvent) => void handleDelete(e, org)}
                data-testid={`org-delete-btn-${org.id}`}
              >
                <Trash2 className="size-4 mr-1" />
                Delete
              </Button>
            </>
          )}
        </div>
      </div>
    </Card>
  );

  const renderBody = () => {
    if (isLoading) {
      return <div className="py-10 text-center text-gray-500" data-testid="orgs-loading">Loading organizations...</div>;
    }
    if (error) {
      return (
        <Alert variant="destructive" data-testid="orgs-error">
          <AlertCircle />
          <AlertDescription className="flex items-center justify-between gap-4">
            <span>{error}</span>
            <Button variant="outline" size="sm" onClick={() => void load()} data-testid="orgs-retry-btn">Retry</Button>
          </AlertDescription>
        </Alert>
      );
    }
    if (organizations.length === 0) {
      return (
        <div className="py-10 text-center text-gray-500" data-testid="orgs-empty">
          You do not belong to any organization yet. Create one or join a course with an invite code.
        </div>
      );
    }
    return <div className="space-y-6" style={{ maxWidth: 1100 }}>{organizations.map(renderCard)}</div>;
  };

  return (
    <div className="min-h-screen bg-white">
      <Navigation
        onNavigate={onNavigate}
        onSignOut={onSignOut ?? (() => {})}
        currentPage="organization"
        currentUser={currentUser ?? { name: "User", email: "" }}
        isAdmin={false}
      />

      <div className="max-w-[1680px] mx-auto px-[120px] py-16">
        <div className="flex items-center justify-between mb-12" style={{ maxWidth: 1100 }}>
          <div>
            <h1 className={`${FONT} text-[44px] text-[#2f327d] mb-4`}>My Organizations</h1>
            <p className={`${FONT} text-[20px] text-[#696984]`}>Organizations you own or belong to</p>
          </div>
          <Button
            onClick={() => setIsCreateOpen(true)}
            className="h-[60px] px-8 rounded-[12px] bg-[#49bbbd] hover:bg-[#3a9a9c]"
            data-testid="add-org-btn"
          >
            <Plus className="size-5 mr-2" />
            Create Organization
          </Button>
        </div>
        {renderBody()}
      </div>

      {isCreateOpen && <CreateOrganizationModal onClose={() => setIsCreateOpen(false)} onCreated={handleSaved} />}
      {editing && <CreateOrganizationModal organization={editing} onClose={() => setEditing(null)} onCreated={handleSaved} />}
    </div>
  );
}
