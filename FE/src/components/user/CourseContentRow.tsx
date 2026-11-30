import type { MouseEvent } from "react";
import { CheckCircle, Pencil, PlayCircle, Trash2 } from "lucide-react";
import { Card } from "../ui/card";
import { Button } from "../ui/button";
import { Badge } from "../ui/badge";
import type { LibraryItem } from "../shared/useContentLibrary";
import { EDIT_ACCENT } from "../shared/EditContentButton";
import { CONTENT_TYPE_META, formatItemCount } from "../shared/contentTypeMeta";

interface CourseContentRowProps {
  item: LibraryItem;
  /** 1-based position of the item inside the course. */
  position: number;
  /** True when the learner already has an attempt on this quiz. */
  completed: boolean;
  onOpen: (item: LibraryItem) => void;
  /** Course Owner/Co-Instructor action; the button is hidden when omitted. */
  onEdit?: (item: LibraryItem) => void;
  /** Course Owner/Co-Instructor action; the button is hidden when omitted. */
  onDelete?: (item: LibraryItem) => void;
}

/**
 * One learning material row in the course content list.
 * @param props - Item data, position, completion flag, open handler and optional manage actions.
 */
export default function CourseContentRow({ item, position, completed, onOpen, onEdit, onDelete }: CourseContentRowProps) {
  const meta = CONTENT_TYPE_META[item.kind];
  const TypeIcon = meta.icon;
  const countLabel = formatItemCount(item.kind, item.itemCount);

  return (
    <Card
      className="p-6 rounded-[20px] shadow-[0px_18.83px_47.08px_0px_rgba(47,50,125,0.1)] transition-all hover:shadow-xl cursor-pointer"
      onClick={() => onOpen(item)}
      data-testid={`course-content-item-${item.id}`}
    >
      <div className="flex items-center gap-6">
        {/* Position */}
        <div className="flex items-center justify-center size-[50px] rounded-full bg-gray-100">
          <span className="font-['Poppins',sans-serif] text-[20px] text-[#252641]">{position}</span>
        </div>

        {/* Type icon */}
        <div className="p-3 rounded-[12px]" style={{ backgroundColor: `${meta.color}20` }}>
          <TypeIcon className="size-6" style={{ color: meta.color }} />
        </div>

        {/* Title and metadata */}
        <div className="flex-1" style={{ minWidth: 0 }}>
          <h3 className="font-['Poppins',sans-serif] text-[20px] text-[#252641] mb-1 line-clamp-1">{item.title}</h3>
          <div className="flex items-center gap-4">
            <Badge style={{ backgroundColor: meta.color }}>{meta.label}</Badge>
            {countLabel && (
              <span className="font-['Poppins',sans-serif] text-[14px] text-[#696984]">{countLabel}</span>
            )}
            <span className="font-['Poppins',sans-serif] text-[14px] text-[#696984]">
              By {item.creatorName || "Unknown"}
            </span>
          </div>
        </div>

        {/* Manage actions (course Owners and Co-Instructors) */}
        {onEdit && (
          <Button
            variant="outline"
            className="h-[50px] rounded-[12px]"
            style={{ color: EDIT_ACCENT, borderColor: EDIT_ACCENT }}
            onClick={(e: MouseEvent) => {
              e.stopPropagation();
              onEdit(item);
            }}
            title="Edit content"
            data-testid={`course-content-edit-btn-${item.id}`}
          >
            <Pencil className="size-4" />
          </Button>
        )}
        {onDelete && (
          <Button
            variant="outline"
            className="h-[50px] rounded-[12px]"
            style={{ color: "#e63946" }}
            onClick={(e: MouseEvent) => {
              e.stopPropagation();
              onDelete(item);
            }}
            title="Delete content"
            data-testid={`course-content-delete-btn-${item.id}`}
          >
            <Trash2 className="size-4" />
          </Button>
        )}

        {/* Status / action */}
        {completed ? (
          <div className="p-3 bg-green-100 rounded-full" title="Attempted">
            <CheckCircle className="size-5 text-green-600" />
          </div>
        ) : (
          <Button
            className="h-[50px] px-6 rounded-[12px] bg-[#49bbbd] hover:bg-[#3a9a9c]"
            data-testid={`course-content-open-btn-${item.id}`}
          >
            <PlayCircle className="size-5 mr-2" />
            Start
          </Button>
        )}
      </div>
    </Card>
  );
}
