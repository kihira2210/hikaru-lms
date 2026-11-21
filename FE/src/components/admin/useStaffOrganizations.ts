import { useCallback, useEffect, useState } from "react";
import { getAdminOrgs } from "../../services/adminApi";
import { orgApi } from "../../services/orgApi";
import { getCurrentUserRole, isPlatformAdmin } from "../../services/permissions";

/** Organization shape shared by the staff screens, independent of the source endpoint. */
export interface StaffOrganization {
  id: string;
  name: string;
  description: string | null;
  status: string;
  isVerified: boolean;
  memberCount: number;
  courseCount: number;
}

/** Page size for GET /admin/orgs (backend caps `limit` at 100). */
const ORG_PAGE_SIZE = 100;

/**
 * Loads the organizations visible to the signed-in staff member:
 * every organization (GET /admin/orgs) for SYS_ADMIN, otherwise GET /org/my.
 * @returns Organizations, loading/error state and a reload function.
 */
export function useStaffOrganizations() {
  const [organizations, setOrganizations] = useState<StaffOrganization[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      if (isPlatformAdmin(getCurrentUserRole())) {
        const { items } = await getAdminOrgs({ page: 1, limit: ORG_PAGE_SIZE });
        setOrganizations(items);
      } else {
        const { organizations: orgs } = await orgApi.getMyOrganizations();
        setOrganizations(
          orgs.map((org) => ({
            ...org,
            memberCount: org._count?.members ?? 0,
            courseCount: org._count?.courses ?? 0,
          })),
        );
      }
    } catch (err) {
      console.error("Failed to load organizations", err);
      setError(err instanceof Error && err.message ? err.message : "Failed to load organizations.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { organizations, isLoading, error, reload };
}
