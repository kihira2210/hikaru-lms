import { useCallback, useEffect, useState } from "react";
import { AlertCircle, BookOpen, Building2, CheckCircle, Users } from "lucide-react";
import Navigation from "../shared/NavigationHeader";
import { Card } from "../ui/card";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import { Alert, AlertDescription } from "../ui/alert";
import { orgApi, type OrganizationDto } from "../../services/orgApi";
import { formatDate } from "../shared/contentTypeMeta";

interface UserMyOrganizationProps {
  onNavigate: (page: string, data?: any) => void;
  onSignOut?: () => void;
  currentUser?: { name: string; email: string; avatar?: string };
}

/** Small label/value statistic inside an organization card. */
const OrgStat = ({ icon: Icon, label, value }: { icon: typeof Users; label: string; value: string | number }) => (
  <div>
    <div className="flex items-center gap-2 mb-2">
      <Icon className="size-5 text-[#696984]" />
      <p className="font-['Poppins',sans-serif] text-[14px] text-[#696984]">{label}</p>
    </div>
    <p className="font-['Poppins',sans-serif] text-[20px] text-[#252641]">{value}</p>
  </div>
);

/**
 * Learner "My Organizations" screen backed by GET /org/my.
 * Each card opens the organization's course list.
 * @param props - Navigation callbacks and the signed-in user.
 */
export default function UserMyOrganization({ onNavigate, onSignOut, currentUser }: UserMyOrganizationProps) {
  const [organizations, setOrganizations] = useState<OrganizationDto[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  /** Fetches the learner's organizations. */
  const load = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await orgApi.getMyOrganizations();
      setOrganizations(response.organizations ?? []);
    } catch (err) {
      console.error("Failed to load organizations", err);
      setError(err instanceof Error && err.message ? err.message : "Failed to load organizations.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  /** Opens the course list of an organization. */
  const openCourses = (org: OrganizationDto) => onNavigate("organization-courses", { id: org.id, name: org.name });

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
          You are not a member of any organization yet.
        </div>
      );
    }
    return (
      <div className="space-y-6" style={{ maxWidth: 1100 }}>
        {organizations.map((org) => (
          <Card
            key={org.id}
            className="p-8 rounded-[20px] shadow-[0px_18.83px_47.08px_0px_rgba(47,50,125,0.1)] hover:shadow-xl transition-all"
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
                    {org.description || `Created ${formatDate(org.createdAt)}`}
                  </p>
                </div>
              </div>
              {org.isVerified && (
                <Badge className="bg-[#49bbbd]">
                  <CheckCircle className="size-4 mr-1" />
                  Verified
                </Badge>
              )}
            </div>

            <div className="grid grid-cols-3 gap-6">
              <OrgStat icon={BookOpen} label="Courses" value={org._count?.courses ?? 0} />
              <OrgStat icon={Users} label="Members" value={org._count?.members ?? 0} />
              <div className="flex items-end">
                <button
                  onClick={() => openCourses(org)}
                  className="font-['Poppins',sans-serif] text-[16px] text-[#49bbbd] hover:underline"
                  data-testid={`org-view-courses-btn-${org.id}`}
                >
                  View Courses →
                </button>
              </div>
            </div>
          </Card>
        ))}
      </div>
    );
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
        <div className="mb-12">
          <h1 className="font-['Poppins',sans-serif] text-[44px] text-[#2f327d] mb-4">My Organizations</h1>
          <p className="font-['Poppins',sans-serif] text-[20px] text-[#696984]">Organizations you're a member of</p>
        </div>
        {renderBody()}
      </div>
    </div>
  );
}
