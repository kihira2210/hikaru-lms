import { useEffect, useState } from "react";
import { orgApi, type CourseDto } from "../../services/orgApi";

/** Minimal course entry rendered by the course selector. */
export interface CourseOption {
  id: string;
  title: string;
  organizationName?: string;
}

/**
 * Loads every course the signed-in user can attach content to: courses returned by
 * GET /org/my plus the courses of each of the user's organizations (GET /org/:id/courses),
 * de-duplicated by ID.
 * @returns The course options, a loading flag and an error message (null when none).
 */
export function useCourseOptions() {
  const [courses, setCourses] = useState<CourseOption[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      try {
        // 1. Fetch the user's organizations and directly accessible courses
        const mine = await orgApi.getMyOrganizations();
        const orgNames = new Map(mine.organizations.map((org) => [org.id, org.name]));

        // 2. Fetch each organization's courses; a single failing org must not break the list
        const perOrg = await Promise.allSettled(
          mine.organizations.map((org) => orgApi.getOrganizationCourses(org.id))
        );
        const orgCourses = perOrg.flatMap((r) => (r.status === "fulfilled" ? r.value : []));

        // 3. Merge and de-duplicate by course ID
        const byId = new Map<string, CourseOption>();
        [...mine.courses, ...orgCourses].forEach((course: CourseDto) => {
          if (byId.has(course.id)) return;
          byId.set(course.id, {
            id: course.id,
            title: course.title,
            organizationName: course.organization?.name ?? orgNames.get(course.organizationId),
          });
        });
        if (!cancelled) setCourses([...byId.values()].sort((a, b) => a.title.localeCompare(b.title)));
      } catch (err) {
        console.error("Failed to load course options", err);
        if (!cancelled) setError(err instanceof Error && err.message ? err.message : "Failed to load courses.");
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  return { courses, isLoading, error };
}
