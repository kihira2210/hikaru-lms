import React from "react";
import { Card } from "../ui/card";

interface ContentProgressProps {
  percent: number;
  page?: number;
  totalPages?: number;
}

export default function ContentProgress({ percent, page = 1, totalPages = 1 }: ContentProgressProps) {
  return (
    <Card className="p-4 rounded-[12px] shadow-sm">
      <div className="mb-3 flex items-center justify-between">
        <div className="text-sm font-semibold text-[#252641]">Content Progress</div>
      </div>
      <div className="mb-3">
        <div className="h-2 bg-gray-200 rounded-full overflow-hidden">
          <div className="h-full bg-[#49bbbd] rounded-full" style={{ width: `${percent}%` }} />
        </div>
        <div className="text-xs text-gray-500 mt-2">{percent}% complete (Page {page} of {totalPages})</div>
      </div>
    </Card>
  );
}
