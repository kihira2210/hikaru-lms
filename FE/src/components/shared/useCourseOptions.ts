import { useEffect, useState } from "react";
import { orgApi } from "../../services/orgApi";
import { canManageCourse } from "../../services/permissions";

/** Minimal course entry rendered by the course selector. */
export interface CourseOption {
  id: string;
  title: string;
  organizationName?: string;
}

/**
 * Loads the courses the signed-in user may attach content to: courses from GET /org/my
 * where `myRole` is OWNER or INSTRUCTOR (the backend rejects any other course with 403).
 * @returns The manageable course options, a loading flag and an error message (null when none).
 */
export function useCourseOptions() {
  const [courses, setCourses] = useState<CourseOption[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      try {
        // 1. /org/my returns every related course with the caller's contextual role
        const mine = await orgApi.getMyOrganizations();
        // 2. Keep only courses the user owns or co-teaches
        const options = mine.courses
          .filter((course) => canManageCourse(course.myRole))
          .map((course) => ({ id: course.id, title: course.title, organizationName: course.organization?.name }));
        if (!cancelled) setCourses(options.sort((a, b) => a.title.localeCompare(b.title)));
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
