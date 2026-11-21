import { useCallback, useEffect, useState } from "react";
import { AlertCircle, BadgeCheck, BookOpen, Building2, Search, Trash2, Users } from "lucide-react";
import { toast } from "sonner";
import NavigationHeader from "../shared/NavigationHeader";
import { Card } from "../ui/card";
import { Button } from "../ui/button";
import { Badge } from "../ui/badge";
import { Input } from "../ui/input";
import { Alert, AlertDescription } from "../ui/alert";
import { errorMessage } from "../shared/ModalShell";
import { deleteAdminOrg, getAdminOrgs, verifyAdminOrg, type AdminOrganizationDto } from "../../services/adminApi";

interface AdminOrganizationsProps {
  onNavigate: (page: string, data?: any) => void;
  onSignOut?: () => void;
  currentUser?: { name: string; email: string; avatar?: string };
}

const FONT = "font-['Poppins',sans-serif]";
/** Page size for GET /admin/orgs (backend caps `limit` at 100). */
const ORG_PAGE_SIZE = 100;

/**
 * Platform oversight of every organization (GET /admin/orgs): search, verify/unverify
 * (PATCH /admin/orgs/:id/verify) and delete (DELETE /admin/orgs/:id). SYS_ADMIN only.
 * @param props - Navigation callbacks and the signed-in administrator.
 */
export default function AdminOrganizations({ onNavigate, onSignOut, currentUser }: AdminOrganizationsProps) {
  const [organizations, setOrganizations] = useState<AdminOrganizationDto[]>([]);
  const [query, setQuery] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  /** Fetches organizations matching the search keyword. */
  const load = useCallback(async (q: string) => {
    setIsLoading(true);
    setError(null);
    try {
      const { items } = await getAdminOrgs({ q: q.trim() || undefined, page: 1, limit: ORG_PAGE_SIZE });
      setOrganizations(items);
    } catch (err) {
      setError(errorMessage(err, "Failed to load organizations."));
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Debounce the keyword search
  useEffect(() => {
    const timer = window.setTimeout(() => void load(query), 300);
    return () => window.clearTimeout(timer);
  }, [load, query]);

  /** Toggles the verification flag of an organization. */
  const handleVerify = async (org: AdminOrganizationDto) => {
    setBusyId(org.id);
    try {
      await verifyAdminOrg(org.id, !org.isVerified);
      setOrganizations((prev) => prev.map((o) => (o.id === org.id ? { ...o, isVerified: !org.isVerified } : o)));
      toast.success(`"${org.name}" ${org.isVerified ? "unverified" : "verified"}.`);
    } catch (err) {
      toast.error(errorMessage(err, "Failed to update verification."));
    } finally {
      setBusyId(null);
    }
  };

  /** Confirms and deletes an organization. */
  const handleDelete = async (org: AdminOrganizationDto) => {
    if (!window.confirm(`Delete "${org.name}" with all its courses and memberships? This cannot be undone.`)) return;
    setBusyId(org.id);
    try {
      await deleteAdminOrg(org.id);
      setOrganizations((prev) => prev.filter((o) => o.id !== org.id));
      toast.success(`Organization "${org.name}" deleted.`);
    } catch (err) {
      toast.error(errorMessage(err, "Failed to delete the organization."));
    } finally {
      setBusyId(null);
    }
  };

  const renderCard = (org: AdminOrganizationDto) => (
    <Card key={org.id} className="p-8 rounded-[20px] shadow-[0px_18.83px_47.08px_0px_rgba(47,50,125,0.1)]" data-testid={`admin-org-card-${org.id}`}>
      <div className="flex items-start justify-between mb-6" style={{ gap: 16 }}>
        <div className="flex items-center gap-4" style={{ minWidth: 0 }}>
          <div className="p-4 bg-[#49bbbd] bg-opacity-10 rounded-[12px]">
            <Building2 className="size-8 text-[#49bbbd]" />
          </div>
          <div style={{ minWidth: 0 }}>
            <h2 className={`${FONT} text-[24px] text-[#252641] mb-1`}>{org.name}</h2>
            <p className={`${FONT} text-[14px] text-[#696984]`}>Owner: {org.owner?.email ?? org.ownerId}</p>
          </div>
        </div>
        <div className="flex items-center gap-2" style={{ flexShrink: 0 }}>
          {org.isVerified && <Badge className="bg-[#545ae8]">Verified</Badge>}
          <Badge className={org.status === "ACTIVE" ? "bg-[#49bbbd]" : "bg-gray-300"}>{org.status}</Badge>
        </div>
      </div>
      <div className="flex items-center justify-between" style={{ gap: 16 }}>
        <div className="flex items-center gap-6">
          <span className={`${FONT} text-[16px] text-[#696984] flex items-center gap-2`}><Users className="size-5" />{org.memberCount} members</span>
          <span className={`${FONT} text-[16px] text-[#696984] flex items-center gap-2`}><BookOpen className="size-5" />{org.courseCount} courses</span>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" disabled={busyId === org.id} onClick={() => void handleVerify(org)} data-testid={`admin-org-verify-btn-${org.id}`}>
            <BadgeCheck className="size-4 mr-1" />
            {org.isVerified ? "Unverify" : "Verify"}
          </Button>
          <Button variant="outline" size="sm" disabled={busyId === org.id} style={{ color: "#e63946" }} onClick={() => void handleDelete(org)} data-testid={`admin-org-delete-btn-${org.id}`}>
            <Trash2 className="size-4 mr-1" />
            Delete
          </Button>
        </div>
      </div>
    </Card>
  );

  const renderContent = () => {
    if (isLoading) return <div className="py-10 text-center text-gray-500" data-testid="orgs-loading">Loading organizations...</div>;
    if (error) {
      return (
        <Alert variant="destructive" data-testid="orgs-error">
          <AlertCircle />
          <AlertDescription className="flex items-center justify-between gap-4">
            <span>{error}</span>
            <Button variant="outline" size="sm" onClick={() => void load(query)} data-testid="orgs-retry-btn">Retry</Button>
          </AlertDescription>
        </Alert>
      );
    }
    if (organizations.length === 0) return <div className="py-10 text-center text-gray-500" data-testid="orgs-empty">No organizations found.</div>;
    return <div className="grid grid-cols-2 gap-8">{organizations.map(renderCard)}</div>;
  };

  return (
    <div className="min-h-screen bg-white">
      <NavigationHeader onNavigate={onNavigate} onSignOut={onSignOut ?? (() => {})} currentPage="organization" currentUser={currentUser ?? { name: "Admin" }} isAdmin={true} />
      <div className="max-w-[1680px] mx-auto px-[120px] py-16">
        <div className="mb-12">
          <h1 className={`${FONT} text-[44px] text-[#2f327d] mb-4`}>Organizations</h1>
          <p className={`${FONT} text-[20px] text-[#696984]`}>Oversee, verify and remove organizations across the platform</p>
        </div>
        <div className="relative mb-8" style={{ maxWidth: 560 }}>
          <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 size-5 text-[#696984]" />
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search organizations..." className="h-[60px] pl-12 rounded-[80px]" data-testid="admin-org-search-input" />
        </div>
        {renderContent()}
      </div>
    </div>
  );
}
