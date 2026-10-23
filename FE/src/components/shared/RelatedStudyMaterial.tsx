import React from "react";
import { FileText } from "lucide-react";
import { Card } from "../ui/card";

interface StudyItem {
  label: string;
  href?: string;
}

interface RelatedStudyMaterialProps {
  items?: StudyItem[];
}

export default function RelatedStudyMaterial({ items = [] }: RelatedStudyMaterialProps) {
  return (
    <Card className="p-4 rounded-[12px] shadow-sm">
      <div className="mb-3 flex items-center justify-between">
        <div className="text-sm font-semibold text-[#252641]">Related Study Material</div>
      </div>
      <ul className="space-y-2">
        {items.length === 0 ? (
          <li className="text-sm text-gray-500">No materials found.</li>
        ) : (
          items.map((it, idx) => (
            <li key={idx}>
              <a className="flex items-center gap-3 text-sm text-[#252641] hover:text-[#49bbbd]" href={it.href ?? "#"}>
                <FileText className="w-4 h-4 text-[#49bbbd]" /> {it.label}
              </a>
            </li>
          ))
        )}
      </ul>
    </Card>
  );
}
