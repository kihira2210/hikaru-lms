import React from "react";
import { Lock, Pencil, Share2, Trash2, Users } from "lucide-react";
import { Card } from "../ui/card";
import { Badge } from "../ui/badge";
import { CONTENT_TYPE_META, formatDate, formatItemCount } from "./contentTypeMeta";
import type { LibraryItem } from "./useContentLibrary";
import { EDIT_ACCENT } from "./EditContentButton";
import { visibilityLabelOf, type VisibilityLabel } from "../../services/permissions";

/** Text/background colors of each visibility badge. */
const VISIBILITY_TONES: Record<VisibilityLabel, { color: string; bg: string }> = {
  Public: { color: "#0f766e", bg: "#ccfbf1" },
  "Course Only": { color: "#4338ca", bg: "#e0e7ff" },
  Private: { color: "#4b5563", bg: "#f3f4f6" },
};

interface LibraryContentCardProps {
  item: LibraryItem;
  onOpen: (item: LibraryItem) => void;
  /** Edit action; the button is hidden when omitted (e.g. content owned by someone else). */
  onEdit?: (item: LibraryItem) => void;
  /** Delete action; the button is hidden when omitted. */
  onDelete?: (item: LibraryItem) => void;
}

/**
 * Library card: type icon, visibility, course, creator and optional edit/delete actions.
 * Clicking the card body opens the viewer.
 * @param props - Content row plus open, edit and delete callbacks.
 */
export default function LibraryContentCard({ item, onOpen, onEdit, onDelete }: LibraryContentCardProps) {
  const meta = CONTENT_TYPE_META[item.kind];
  const TypeIcon = meta.icon;
  const countLabel = formatItemCount(item.kind, item.itemCount);

  return (
    <Card
      className="p-6 rounded-[20px] shadow-[0px_18.83px_47.08px_0px_rgba(47,50,125,0.1)] hover:shadow-xl transition-all cursor-pointer"
      onClick={() => onOpen(item)}
      data-testid={`library-card-${item.id}`}
    >
      <div className="flex items-start justify-between mb-4">
        <div className="p-3 rounded-[12px]" style={{ backgroundColor: `${meta.color}20` }}>
          <TypeIcon className="size-6" style={{ color: meta.color }} />
        </div>
        <div className="flex items-center gap-2">
          {(() => {
            const label = visibilityLabelOf(item);
            const tone = VISIBILITY_TONES[label];
            const Icon = label === "Public" ? Share2 : label === "Course Only" ? Users : Lock;
            return (
              <span
                style={{ display: "inline-flex", alignItems: "center", gap: 4, padding: "2px 10px", borderRadius: 999, fontSize: 12, fontWeight: 500, color: tone.color, backgroundColor: tone.bg }}
                data-testid={`library-visibility-${item.id}`}
              >
                <Icon style={{ width: 14, height: 14 }} />
                {label}
              </span>
            );
          })()}
          {onEdit && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation(); // Do not trigger the card's view action
              onEdit(item);
            }}
            className="p-1 rounded-md hover:bg-gray-100 cursor-pointer"
            title="Edit this content"
            data-testid={`library-edit-btn-${item.id}`}
          >
            <Pencil className="size-5" style={{ color: EDIT_ACCENT }} />
          </button>
          )}
          {onDelete && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation(); // Do not trigger the card's view action
              onDelete(item);
            }}
            className="p-1 rounded-md hover:bg-red-50 cursor-pointer"
            title="Delete this content"
            data-testid={`library-delete-btn-${item.id}`}
          >
            <Trash2 className="size-5 text-red-500" />
          </button>
          )}
        </div>
      </div>

      <h3 className="font-['Poppins',sans-serif] text-[20px] text-[#252641] mb-3 line-clamp-1">{item.title}</h3>

      <div className="space-y-2 mb-4">
        <div className="flex items-center justify-between">
          <Badge className="capitalize text-white" style={{ backgroundColor: meta.color }}>
            {meta.label}
          </Badge>
        </div>
        <p className="font-['Poppins',sans-serif] text-[14px] text-[#696984]">
          {item.courseTitle ?? "No course"}
          {countLabel && ` • ${countLabel}`}
        </p>
      </div>

      <div className="flex items-center justify-between pt-4 border-t">
        <p className="font-['Poppins',sans-serif] text-[14px] text-[#696984]">By {item.creatorName ?? "Unknown"}</p>
        <p className="font-['Poppins',sans-serif] text-[14px] text-[#696984]">{formatDate(item.createdAt)}</p>
      </div>
    </Card>
  );
}
