import { KnowledgeGap, MaterialKind, RecommendedMaterial } from "../../../services/apiClient";
import type { StudyItem } from "../../shared/RelatedStudyMaterial";

/** App route that renders each material kind. */
export const MATERIAL_ROUTES: Record<MaterialKind, string> = {
  DOCUMENT: "view-document",
  FLASHCARD_DECK: "view-flashcard",
};

/**
 * Flattens the materials of all knowledge gaps into unique, actionable study items.
 * The first gap that recommends a material becomes its displayed reason.
 * @param gaps - Knowledge gaps returned by the AI advisor.
 * @param onOpenMaterial - Navigation callback invoked when an item is clicked.
 * @returns De-duplicated study items for RelatedStudyMaterial.
 */
export function toStudyItems(
  gaps: KnowledgeGap[],
  onOpenMaterial: (material: RecommendedMaterial) => void
): StudyItem[] {
  const seen = new Map<string, StudyItem>();
  gaps.forEach((gap) =>
    (gap.relatedMaterials ?? []).forEach((material) => {
      if (seen.has(material.id)) return;
      seen.set(material.id, {
        id: material.id,
        label: material.title,
        kind: material.kind,
        reason: gap.concept,
        onClick: () => onOpenMaterial(material),
      });
    })
  );
  return [...seen.values()];
}
