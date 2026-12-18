/**
 * Lightweight URL router built on the Browser History API. Maps the App's page IDs and
 * their context identifiers to clean REST-like URLs and back, without external libraries.
 */

/** Signed-in workspace: platform administration or learning. */
export type Workspace = 'admin' | 'user';

/** Navigation state that a URL can encode. */
export interface RouteState {
  workspace: Workspace;
  /** App page ID (e.g. `dashboard`, `course-detail`, `view-quiz`, `edit-document`). */
  page: string;
  /** Organization of `organization-courses` and `course-detail`. */
  orgId?: string;
  /** Course of `course-detail`, or the preselected course of `quick-create`. */
  courseId?: string;
  /** Material ID of viewers/editors, or the attempt ID of `view-attempt`. */
  contentId?: string;
  /** Attempt result a recommended material returns to (material viewers only). */
  fromAttempt?: string;
}

/** Path of the sign-in screen. */
export const LOGIN_PATH = '/login';

/** URL segment of each material viewer page. */
const VIEW_SEGMENTS: Record<string, string> = {
  'view-quiz': 'quizzes',
  'view-flashcard': 'flashcards',
  'view-document': 'documents',
  'view-video': 'videos',
};

/** Editable content kinds accepted by `/edit/:type/:id`. */
const EDIT_KINDS = ['quiz', 'flashcard', 'document', 'video'];

/** Static user pages and their paths. */
const USER_PATHS: Record<string, string> = {
  home: '/dashboard',
  dashboard: '/dashboard',
  organization: '/organizations',
  course: '/courses',
  library: '/library',
  history: '/history',
  settings: '/settings',
  profile: '/settings',
};

/** Admin pages and their paths (`home` is the Admin landing page). */
const ADMIN_PATHS: Record<string, string> = {
  home: '/admin/reports',
  organization: '/admin/organizations',
  'manage-users': '/admin/users',
  report: '/admin/reports',
  settings: '/admin/settings',
  profile: '/admin/settings',
};

/**
 * Default landing route of a workspace.
 * @param workspace - Signed-in workspace.
 * @returns `/dashboard` for users, `/admin/reports` for admins.
 */
export function defaultRoute(workspace: Workspace): RouteState {
  return { workspace, page: workspace === 'admin' ? 'report' : 'dashboard' };
}

/** Encodes one path segment. */
const seg = (value: string): string => encodeURIComponent(value);

/** Appends a single query parameter when it has a value. */
const withQuery = (path: string, key: string, value?: string): string =>
  value ? `${path}?${key}=${encodeURIComponent(value)}` : path;

/**
 * Builds the canonical URL (path plus query) of a navigation state.
 * @param route - Navigation state.
 * @returns The URL, falling back to the workspace landing page for unknown pages.
 */
export function buildUrlFromRoute(route: RouteState): string {
  const { workspace, page, orgId, courseId, contentId, fromAttempt } = route;
  // 1. Admin workspace only has static pages
  if (workspace === 'admin') return ADMIN_PATHS[page] ?? ADMIN_PATHS.home;

  // 2. User pages carrying identifiers
  if (page === 'organization-courses' && orgId) return `/organizations/${seg(orgId)}/courses`;
  if (page === 'course-detail' && courseId) {
    return orgId ? `/courses/${seg(orgId)}/${seg(courseId)}` : `/courses/${seg(courseId)}`;
  }
  if (page === 'quick-create') return withQuery('/create', 'courseId', courseId);
  if (page === 'view-attempt' && contentId) return `/attempts/${seg(contentId)}`;
  if (VIEW_SEGMENTS[page] && contentId) {
    return withQuery(`/${VIEW_SEGMENTS[page]}/${seg(contentId)}`, 'fromAttempt', fromAttempt);
  }
  const editKind = page.startsWith('edit-') ? page.slice('edit-'.length) : '';
  if (EDIT_KINDS.includes(editKind) && contentId) return `/edit/${editKind}/${seg(contentId)}`;

  // 3. Content pages without an ID fall back to History, like the App renderer does
  if (page.startsWith('view-') || page.startsWith('edit-')) return USER_PATHS.history;
  return USER_PATHS[page] ?? USER_PATHS.home;
}

/**
 * Splits a pathname into decoded, non-empty segments.
 * @param pathname - Raw `location.pathname`.
 * @returns Decoded segments, or null when a segment is malformed.
 */
function splitPath(pathname: string): string[] | null {
  try {
    return pathname.split('/').filter(Boolean).map((part) => decodeURIComponent(part));
  } catch {
    return null;
  }
}

/**
 * Resolves a URL to a navigation state of the given workspace.
 * @param pathname - `location.pathname`.
 * @param search - `location.search`.
 * @param workspace - Workspace of the signed-in user.
 * @returns The route, or null for `/`, `/login`, unknown paths and the other workspace's paths.
 */
export function parseUrlToRoute(pathname: string, search: string, workspace: Workspace): RouteState | null {
  const parts = splitPath(pathname);
  if (!parts || parts.length === 0) return null;
  const query = new URLSearchParams(search);
  const [head, a, b] = parts;

  // 1. Admin workspace: only `/admin/<page>`
  if (workspace === 'admin') {
    if (head !== 'admin' || parts.length !== 2) return null;
    const page = Object.keys(ADMIN_PATHS).find((key) => key !== 'home' && key !== 'profile' && ADMIN_PATHS[key] === `/admin/${a}`);
    return page ? { workspace, page } : null;
  }

  // 2. User workspace: static single-segment pages
  if (parts.length === 1) {
    if (head === 'create') return { workspace, page: 'quick-create', courseId: query.get('courseId') || undefined };
    const page = Object.keys(USER_PATHS).find((key) => key !== 'home' && key !== 'profile' && USER_PATHS[key] === `/${head}`);
    return page ? { workspace, page } : null;
  }

  // 3. User workspace: pages carrying identifiers
  if (head === 'organizations' && parts.length === 3 && b === 'courses') {
    return { workspace, page: 'organization-courses', orgId: a };
  }
  if (head === 'courses' && parts.length === 3) return { workspace, page: 'course-detail', orgId: a, courseId: b };
  if (head === 'courses' && parts.length === 2) return { workspace, page: 'course-detail', courseId: a };
  if (head === 'attempts' && parts.length === 2) return { workspace, page: 'view-attempt', contentId: a };
  const viewPage = Object.keys(VIEW_SEGMENTS).find((key) => VIEW_SEGMENTS[key] === head);
  if (viewPage && parts.length === 2) {
    return { workspace, page: viewPage, contentId: a, fromAttempt: query.get('fromAttempt') || undefined };
  }
  if (head === 'edit' && parts.length === 3 && EDIT_KINDS.includes(a)) {
    return { workspace, page: `edit-${a}`, contentId: b };
  }
  return null;
}

/**
 * Current browser URL (path plus query), comparable with `buildUrlFromRoute`.
 * @returns `location.pathname + location.search`.
 */
export function currentUrl(): string {
  return `${window.location.pathname}${window.location.search}`;
}

/**
 * Writes a URL to the history stack, skipping writes that would not change it.
 * @param url - Target URL.
 * @param mode - `push` adds an entry; `replace` rewrites the current one.
 */
export function writeUrl(url: string, mode: 'push' | 'replace'): void {
  if (url === currentUrl()) return;
  if (mode === 'push') window.history.pushState(null, '', url);
  else window.history.replaceState(null, '', url);
}
