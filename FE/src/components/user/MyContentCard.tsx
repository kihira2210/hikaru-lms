import React from "react";
import { Trash2 } from "lucide-react";
import { Card } from "../ui/card";
import { Button } from "../ui/button";
import { Badge } from "../ui/badge";
import { CONTENT_TYPE_META, formatDate, formatItemCount } from "../shared/contentTypeMeta";
import type { LibraryItem } from "../shared/useContentLibrary";
import { canEditContent } from "../../services/permissions";

interface MyContentCardProps {
  item: LibraryItem;
  onEdit: (item: LibraryItem) => void;
  onView: (item: LibraryItem) => void;
  onDelete: (item: LibraryItem) => void;
}

/**
 * "My Content" card of the history screen with View (and, when permitted, Edit / Delete) actions.
 * The action row is pinned to the bottom so cards of a grid row stay aligned.
 * @param props - Content row plus action callbacks.
 */
export default function MyContentCard({ item, onEdit, onView, onDelete }: MyContentCardProps) {
  const meta = CONTENT_TYPE_META[item.kind];
  const TypeIcon = meta.icon;
  const countLabel = formatItemCount(item.kind, item.itemCount);
  // Course materials are editable only by current course managers (a demoted creator cannot)
  const editable = canEditContent(item);

  return (
    <Card
      className="p-6 rounded-[20px] shadow-sm hover:shadow-md transition-all"
      style={{ display: "flex", flexDirection: "column", height: "100%" }}
      data-testid={`history-card-${item.id}`}>
      <div className="flex items-start justify-between mb-4">
        <div className="p-3 rounded-[12px]" style={{ backgroundColor: `${meta.color}20` }}>
          <TypeIcon className="size-6" style={{ color: meta.color }} />
        </div>
        <Badge className="bg-[#49bbbd]">{item.isPublic ? "Public" : "My Content"}</Badge>
      </div>

      <h3 className="font-['Poppins',sans-serif] text-[20px] text-[#252641] mb-3 line-clamp-1">{item.title}</h3>

      {countLabel && (
        <p className="font-['Poppins',sans-serif] text-[14px] mb-1 font-medium" style={{ color: meta.color }}>
          {countLabel}
        </p>
      )}
      <p className="font-['Poppins',sans-serif] text-[14px] text-[#696984] mb-1 truncate">
        {item.courseTitle ?? "No course"}
      </p>
      <p className="font-['Poppins',sans-serif] text-[14px] text-[#696984]" style={{ marginBottom: 16 }}>
        {meta.label} • {formatDate(item.createdAt)}
      </p>

      <div className="flex gap-3" style={{ marginTop: "auto" }}>
        {editable && (
          <Button
            variant="outline"
            className="flex-1 h-[50px] rounded-[12px] cursor-pointer"
            onClick={() => onEdit(item)}
            data-testid={`history-edit-btn-${item.id}`}
          >
            Edit
          </Button>
        )}
        <Button
          className="flex-1 h-[50px] rounded-[12px] bg-[#49bbbd] hover:bg-[#3a9a9c] cursor-pointer"
          onClick={() => onView(item)}
          data-testid={`history-view-btn-${item.id}`}
        >
          View
        </Button>
        {editable && (
          <Button
            variant="outline"
            className="h-[50px] w-[50px] p-0 rounded-[12px] cursor-pointer"
            onClick={() => onDelete(item)}
            title="Delete this content"
            data-testid={`history-delete-btn-${item.id}`}
          >
            <Trash2 className="size-5" style={{ color: "red" }} />
          </Button>
        )}
      </div>
    </Card>
  );
}
