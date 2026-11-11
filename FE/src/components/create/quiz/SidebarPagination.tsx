import React from "react";
import {
  ChevronsLeft,
  ChevronsRight,
  ChevronLeft,
  ChevronRight,
  MoreHorizontal,
} from "lucide-react";
import { QUIZ_COLOR } from "./quiz.types";

interface SidebarPaginationProps {
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
}

const NAV_BTN =
  "p-1 rounded-md text-gray-500 hover:bg-gray-100 disabled:opacity-30 disabled:hover:bg-transparent";

/**
 * Computes the window of page numbers to display (max 3 around current page).
 * @param page - Current page (1-based).
 * @param totalPages - Total number of pages.
 */
const getVisiblePages = (page: number, totalPages: number): number[] => {
  if (totalPages <= 4) return Array.from({ length: totalPages }, (_, i) => i + 1);

  let start = Math.max(1, page - 1);
  let end = Math.min(totalPages, page + 1);
  if (page === 1) end = Math.min(totalPages, 3);
  else if (page === totalPages) start = Math.max(1, totalPages - 2);

  const pages: number[] = [];
  for (let i = start; i <= end; i++) pages.push(i);
  return pages;
};

/**
 * Compact pagination control for the question sidebar.
 * Renders nothing when there is only one page.
 */
export default function SidebarPagination({
  page,
  totalPages,
  onPageChange,
}: SidebarPaginationProps) {
  if (totalPages <= 1) return null;

  const pages = getVisiblePages(page, totalPages);
  const first = pages[0];
  const last = pages[pages.length - 1];

  return (
    <div className="flex items-center justify-center gap-1 w-full">
      <button onClick={() => onPageChange(1)} disabled={page === 1} className={NAV_BTN}>
        <ChevronsLeft className="w-4 h-4" />
      </button>
      <button
        onClick={() => onPageChange(Math.max(1, page - 1))}
        disabled={page === 1}
        className={NAV_BTN}
      >
        <ChevronLeft className="w-4 h-4" />
      </button>

      {first > 2 && <MoreHorizontal className="w-4 h-4 text-gray-400" />}

      {pages.map((p) => (
        <button
          key={p}
          onClick={() => onPageChange(p)}
          className={`w-8 h-8 rounded-lg text-sm font-semibold transition-all ${
            page === p
              ? "bg-[#545ae8] text-white shadow-md"
              : "text-gray-500 hover:bg-gray-100"
          }`}
          style={page === p ? { backgroundColor: QUIZ_COLOR } : {}}
        >
          {p}
        </button>
      ))}

      {totalPages - last > 1 && <MoreHorizontal className="w-4 h-4 text-gray-400" />}

      <button
        onClick={() => onPageChange(Math.min(totalPages, page + 1))}
        disabled={page === totalPages}
        className={NAV_BTN}
      >
        <ChevronRight className="w-4 h-4" />
      </button>
      <button
        onClick={() => onPageChange(totalPages)}
        disabled={page === totalPages}
        className={NAV_BTN}
      >
        <ChevronsRight className="w-4 h-4" />
      </button>
    </div>
  );
}
