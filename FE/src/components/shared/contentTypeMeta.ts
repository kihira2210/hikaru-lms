import { FileText, HelpCircle, Layers, Video, type LucideIcon } from "lucide-react";
import type { ContentKind } from "../../types/content";

/** Visual and routing metadata of a content kind. */
export interface ContentTypeMeta {
  icon: LucideIcon;
  /** Brand color of the kind (hex). */
  color: string;
  label: string;
  /** App page that displays this kind. */
  viewRoute: string;
}

/** Icon, color, label and viewer route per content kind. */
export const CONTENT_TYPE_META: Record<ContentKind, ContentTypeMeta> = {
  quiz: { icon: HelpCircle, color: "#545ae8", label: "Quiz", viewRoute: "view-quiz" },
  document: { icon: FileText, color: "#49bbbd", label: "Document", viewRoute: "view-document" },
  video: { icon: Video, color: "#e63946", label: "Video", viewRoute: "view-video" },
  flashcard: { icon: Layers, color: "#f48c06", label: "Flashcard", viewRoute: "view-flashcard" },
};

/**
 * Builds the size label of a content item (e.g. "5 Questions", "12 Cards").
 * @param kind - Content kind.
 * @param count - Question or card count from the catalog (null when not applicable).
 * @returns The label, or null when the kind has no countable children.
 */
export const formatItemCount = (kind: ContentKind, count: number | null): string | null => {
  if (count === null) return null;
  if (kind === "quiz") return `${count} Question${count === 1 ? "" : "s"}`;
  if (kind === "flashcard") return `${count} Card${count === 1 ? "" : "s"}`;
  return null;
};

/**
 * Formats an ISO timestamp as a short local date.
 * @param iso - ISO date string from the backend.
 */
export const formatDate = (iso: string): string => new Date(iso).toLocaleDateString();
