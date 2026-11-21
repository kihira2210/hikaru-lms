import { useState, type MouseEvent } from "react";
import { AlertCircle, BookOpen, Building2, Plus, Users } from "lucide-react";
import NavigationHeader from "../shared/NavigationHeader";
import { Card } from "../ui/card";
import { Button } from "../ui/button";
import { Badge } from "../ui/badge";
import { Alert, AlertDescription } from "../ui/alert";
import CreateOrganizationModal from "./CreateOrganizationModal";
import { useStaffOrganizations, type StaffOrganization } from "./useStaffOrganizations";
import { canCreateOrganization, getCurrentUserRole, isPlatformAdmin } from "../../services/permissions";

interface AdminMyOrganizationProps {
  onNavigate: (page: string, data?: any) => void;
  onSignOut?: () => void;
  currentUser?: { name: string; email: string; avatar?: string };
}

const STAT_VALUE = "font-['Poppins',sans-serif] text-[20px] text-[#252641]";
const STAT_LABEL = "font-['Poppins',sans-serif] text-[14px] text-[#696984]";

/**
 * Staff organization list: all organizations for SYS_ADMIN, the user's own otherwise.
 * Clicking a card opens the course list scoped to that organization.
 * @param props - Navigation callbacks and the signed-in staff member.
 */
export default function AdminMyOrganization({ onNavigate, onSignOut, currentUser }: AdminMyOrganizationProps) {
  const { organizations, isLoading, error, reload } = useStaffOrganizations();
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const role = getCurrentUserRole();
  const isSysAdmin = isPlatformAdmin(role);
  const showAddOrganization = canCreateOrganization(role);

  /** Opens the course list scoped to one organization. */
  const openCourses = (org: StaffOrganization) => onNavigate("course", { orgId: org.id });

  /** The inner button must not also trigger the card click. */
  const stop = (e: MouseEvent, action: () => void) => {
    e.stopPropagation();
    action();
  };

  const handleCreated = () => {
    setIsCreateOpen(false);
    void reload();
  };

  const renderCard = (org: StaffOrganization) => {
    const isActive = org.status === "ACTIVE";
    return (
      <Card
        key={org.id}
        onClick={() => openCourses(org)}
        className="p-8 rounded-[20px] shadow-[0px_18.83px_47.08px_0px_rgba(47,50,125,0.1)] hover:shadow-xl transition-all cursor-pointer"
        style={{ cursor: "pointer" }}
        data-testid={`org-card-${org.id}`}
      >
        <div className="flex items-start justify-between mb-6">
          <div className="flex items-center gap-4">
            <div className="p-4 bg-[#49bbbd] bg-opacity-10 rounded-[12px]">
              <Building2 className="size-8 text-[#49bbbd]" />
            </div>
            <div>
              <h2 className="font-['Poppins',sans-serif] text-[24px] text-[#252641] mb-1">{org.name}</h2>
              <p className="font-['Poppins',sans-serif] text-[16px] text-[#696984]">
                {org.description?.trim() || "No description provided."}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {org.isVerified && <Badge className="bg-[#545ae8]">Verified</Badge>}
            <Badge variant={isActive ? "default" : "secondary"} className={isActive ? "bg-[#49bbbd]" : "bg-gray-300"}>
              {org.status}
            </Badge>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4 mb-6">
          <div className="flex items-center gap-3">
            <Users className="size-5 text-[#696984]" />
            <div>
              <p className={STAT_VALUE}>{org.memberCount}</p>
              <p className={STAT_LABEL}>Members</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <BookOpen className="size-5 text-[#696984]" />
            <div>
              <p className={STAT_VALUE}>{org.courseCount}</p>
              <p className={STAT_LABEL}>Courses</p>
            </div>
          </div>
        </div>

        <div className="flex gap-3">
          <Button
            variant="outline"
            className="flex-1 h-[50px] rounded-[12px]"
            onClick={(e) => stop(e, () => openCourses(org))}
            data-testid={`org-view-courses-btn-${org.id}`}
          >
            <BookOpen className="size-4 mr-2" />
            View Courses
          </Button>
        </div>
      </Card>
    );
  };

  const renderContent = () => {
    if (isLoading) {
      return <div className="py-10 text-center text-gray-500" data-testid="orgs-loading">Loading organizations...</div>;
    }
    if (error) {
      return (
        <Alert variant="destructive" data-testid="orgs-error">
          <AlertCircle />
          <AlertDescription className="flex items-center justify-between gap-4">
            <span>{error}</span>
            <Button variant="outline" size="sm" onClick={() => void reload()} data-testid="orgs-retry-btn">Retry</Button>
          </AlertDescription>
        </Alert>
      );
    }
    if (organizations.length === 0) {
      return <div className="py-10 text-center text-gray-500" data-testid="orgs-empty">You do not belong to any organization yet.</div>;
    }
    return <div className="grid grid-cols-2 gap-8">{organizations.map(renderCard)}</div>;
  };

  return (
    <div className="min-h-screen bg-white">
      <NavigationHeader
        onNavigate={onNavigate}
        onSignOut={onSignOut ?? (() => {})}
        currentPage="organization"
        currentUser={currentUser ?? { name: "Admin" }}
        isAdmin={true}
      />

      <div className="max-w-[1680px] mx-auto px-[120px] py-16">
        <div className="flex items-center justify-between mb-12">
          <div>
            <h1 className="font-['Poppins',sans-serif] text-[44px] text-[#2f327d] mb-4">My Organizations</h1>
            <p className="font-['Poppins',sans-serif] text-[20px] text-[#696984]">
              {isSysAdmin ? "Manage all organizations in your platform" : "Organizations you belong to"}
            </p>
          </div>
          {showAddOrganization && (
            <Button
              onClick={() => setIsCreateOpen(true)}
              className="h-[60px] px-8 rounded-[12px] bg-[#49bbbd] hover:bg-[#3a9a9c]"
              data-testid="add-org-btn"
            >
              <Plus className="size-5 mr-2" />
              Add Organization
            </Button>
          )}
        </div>

        {renderContent()}
      </div>

      {isCreateOpen && <CreateOrganizationModal onClose={() => setIsCreateOpen(false)} onCreated={handleCreated} />}
    </div>
  );
}
