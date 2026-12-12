import React from "react";
import { FileText, Layers } from "lucide-react";
import { Card } from "../ui/card";
import { Skeleton } from "../ui/skeleton";

/** Kind of a study material; drives the rendered icon. */
export type StudyItemKind = "DOCUMENT" | "FLASHCARD_DECK";

/** One study link. Uses `onClick` (in-app routing) when provided, otherwise `href`. */
export interface StudyItem {
  label: string;
  id?: string;
  href?: string;
  kind?: StudyItemKind;
  /** Short explanation shown under the label, e.g. the related knowledge gap. */
  reason?: string;
  onClick?: () => void;
}

/** Viewer a recommended material returns to on "Back" instead of its default origin. */
export interface MaterialReturnTarget {
  page: string;
  contentId: string;
}

/** Navigation payload opening a material viewer with an explicit return target. */
export interface MaterialNavigation {
  id: string;
  returnTo: MaterialReturnTarget;
}

/**
 * Builds the payload that opens a recommended material and returns to its attempt result.
 * @param materialId - ID of the document or flashcard deck to open.
 * @param attemptId - Attempt whose result screen "Back" should reopen.
 * @returns Payload accepted by `onNavigate` for viewer routes.
 */
export const openFromAttempt = (materialId: string, attemptId: string): MaterialNavigation => ({
  id: materialId,
  returnTo: { page: "view-attempt", contentId: attemptId },
});

interface RelatedStudyMaterialProps {
  items?: StudyItem[];
  title?: string;
  isLoading?: boolean;
  emptyText?: string;
}

const ICON_CLASS = "w-4 h-4 shrink-0 text-[#49bbbd]";

/** Returns the icon matching a material kind (documents by default). */
const KindIcon = ({ kind }: { kind?: StudyItemKind }) =>
  kind === "FLASHCARD_DECK" ? <Layers className={ICON_CLASS} /> : <FileText className={ICON_CLASS} />;

/**
 * Sidebar card listing study materials, either static links or AI recommendations.
 * @param props - Items to render, an optional title, loading flag and empty-state text.
 */
export default function RelatedStudyMaterial({
  items = [],
  title = "Related Study Material",
  isLoading = false,
  emptyText = "No materials found.",
}: RelatedStudyMaterialProps) {
  const linkClass = "flex w-full items-start gap-3 text-left text-sm text-[#252641] hover:text-[#49bbbd] cursor-pointer";

  return (
    <Card className="p-4 rounded-[12px] shadow-sm" data-testid="related-study-material">
      <div className="mb-3 flex items-center justify-between">
        <div className="text-sm font-semibold text-[#252641]">{title}</div>
      </div>
      <ul className="space-y-2">
        {isLoading ? (
          [0, 1, 2].map((i) => (
            <li key={i} data-testid="study-material-skeleton">
              <Skeleton className="h-4 w-full" />
            </li>
          ))
        ) : items.length === 0 ? (
          <li className="text-sm text-gray-500" data-testid="study-material-empty">{emptyText}</li>
        ) : (
          items.map((it, idx) => {
            const body = (
              <>
                <span className="mt-0.5"><KindIcon kind={it.kind} /></span>
                <span className="flex flex-col">
                  <span>{it.label}</span>
                  {it.reason && <span className="text-xs text-gray-500">{it.reason}</span>}
                </span>
              </>
            );
            return (
              <li key={it.id ?? idx}>
                {it.onClick ? (
                  <button type="button" className={linkClass} onClick={it.onClick} data-testid="study-material-item">
                    {body}
                  </button>
                ) : (
                  <a className={linkClass} href={it.href ?? "#"} data-testid="study-material-item">
                    {body}
                  </a>
                )}
              </li>
            );
          })
        )}
      </ul>
    </Card>
  );
}
