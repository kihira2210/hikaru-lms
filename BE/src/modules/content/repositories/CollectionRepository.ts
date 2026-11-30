import { prisma } from '../../../config/prisma';
import { ContentFilter, ContentSummary, ContentType } from '../content.types';
import { ViewerScope, canEditInScope } from '../content.access';

/** All content types served by the catalog. */
const ALL_TYPES: ContentType[] = ['QUIZ', 'FLASHCARD', 'DOCUMENT', 'VIDEO'];

/** Columns shared by Quiz, FlashcardDeck, Document and Video used for catalog rows. */
const SUMMARY_SELECT = {
  id: true,
  title: true,
  description: true,
  courseId: true,
  creatorId: true,
  isPublic: true,
  createdAt: true,
  course: { select: { title: true } },
  creator: { select: { fullName: true } },
} as const;

/** Raw catalog row as selected by Prisma (relations and optional `_count` not yet flattened). */
type RawSummaryRow = Omit<ContentSummary, 'type' | 'questionCount' | 'courseTitle' | 'creatorName'> & {
  course: { title: string } | null;
  creator: { fullName: string } | null;
  _count?: { questions?: number; cards?: number };
};

/**
 * Flattens a raw Prisma row into a clean, backward-compatible catalog summary.
 * @param row - Raw row including relations and `_count`.
 * @param type - Content type of the source table.
 * @returns The catalog summary with `questionCount`, `courseTitle` and `creatorName`.
 */
function toSummary({ course, creator, _count, ...row }: RawSummaryRow, type: ContentType): ContentSummary {
  return {
    ...row,
    type,
    questionCount: _count?.questions ?? _count?.cards ?? null,
    courseTitle: course?.title ?? null,
    creatorName: creator?.fullName ?? null,
  };
}

/**
 * Data Access Layer for Collection / CollectionItem entities and the content catalog.
 */
export class CollectionRepository {
  private readonly db = prisma;

  /**
   * Lists content items filtered by course, collection and type with pagination.
   * @param filter - Catalog filter and pagination options.
   * @param scope - Viewer scope (own, public and course-visible items; per-row `canEdit`).
   * @returns The matching content rows (newest first) and the total count.
   */
  async findContents(filter: ContentFilter, scope: ViewerScope) {
    return await this.queryCatalog({ ...filter, q: undefined }, scope);
  }

  /**
   * Searches content items by keyword, type, course and difficulty tag.
   * @param filter - Search keyword, filters and pagination options.
   * @param scope - Viewer scope (own, public and course-visible items; per-row `canEdit`).
   * @returns The matching content rows (newest first) and the total count.
   */
  async searchContents(filter: ContentFilter, scope: ViewerScope) {
    return await this.queryCatalog(filter, scope);
  }

  /**
   * Finds a collection by ID (ownership checks are done by the caller).
   * @param collectionId - Collection ID.
   * @returns The collection or null when not found.
   */
  async findCollectionById(collectionId: string) {
    return await this.db.collection.findUnique({ where: { id: collectionId } });
  }

  /**
   * Links a content resource to a collection, appended after existing items.
   * @param collectionId - Collection ID.
   * @param resourceId - ID of the Quiz / FlashcardDeck / Document / Video.
   * @param resourceType - Content type of the resource.
   * @returns The created collection item.
   */
  async addItem(collectionId: string, resourceId: string, resourceType: string) {
    const orderIndex = await this.db.collectionItem.count({ where: { collectionId } });
    return await this.db.collectionItem.create({ data: { collectionId, resourceId, resourceType, orderIndex } });
  }

  /**
   * Removes every collection link that points to a deleted resource.
   * @param resourceId - ID of the deleted resource.
   */
  async removeItemsByResource(resourceId: string) {
    await this.db.collectionItem.deleteMany({ where: { resourceId } });
  }

  /**
   * Runs the catalog query on every requested content table, merges the rows by
   * `createdAt` (desc) and slices the requested page.
   * @param filter - Catalog filter and pagination options.
   * @param scope - Viewer scope.
   */
  private async queryCatalog(filter: ContentFilter, scope: ViewerScope) {
    // Difficulty only exists on quiz questions, so it narrows the catalog to quizzes
    const types = filter.type ? [filter.type] : filter.difficulty ? ['QUIZ' as const] : ALL_TYPES;
    const take = filter.page * filter.limit;

    let collectionIds: Map<string, string[]> | null = null;
    if (filter.collectionId) {
      const items = await this.db.collectionItem.findMany({
        where: { collectionId: filter.collectionId },
        select: { resourceId: true, resourceType: true },
      });
      collectionIds = new Map();
      for (const item of items) {
        collectionIds.set(item.resourceType, [...(collectionIds.get(item.resourceType) ?? []), item.resourceId]);
      }
    }

    const results = await Promise.all(
      types.map(type => {
        const ids = collectionIds ? collectionIds.get(type) ?? [] : undefined;
        return this.queryType(type, this.buildWhere(filter, scope, ids), filter, take);
      }),
    );

    const merged = results
      .flatMap(r => r.rows)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice((filter.page - 1) * filter.limit, take)
      .map(row => ({ ...row, canEdit: canEditInScope(row, scope) }));
    return { items: merged, total: results.reduce((sum, r) => sum + r.total, 0) };
  }

  /**
   * Builds the shared WHERE clause (visibility, course, collection membership, keyword).
   * Visible = public items, the viewer's own items, and items of courses the viewer owns or
   * belongs to (ACTIVE); system admins see everything.
   * @param filter - Catalog filter.
   * @param scope - Viewer scope.
   * @param ids - Allowed resource IDs when filtering by collection.
   */
  private buildWhere(filter: ContentFilter, scope: ViewerScope, ids?: string[]) {
    const visibility = scope.isAdmin
      ? []
      : [{
          OR: [
            { isPublic: true },
            { creatorId: scope.userId },
            ...(scope.visibleCourseIds.length > 0 ? [{ courseId: { in: scope.visibleCourseIds } }] : []),
          ],
        }];
    return {
      AND: [
        ...visibility,
        ...(filter.courseId ? [{ courseId: filter.courseId }] : []),
        ...(ids ? [{ id: { in: ids } }] : []),
        ...(filter.q ? [{ OR: [{ title: { contains: filter.q } }, { description: { contains: filter.q } }] }] : []),
      ],
    };
  }

  /**
   * Queries one content table and maps rows to catalog summaries.
   * @param type - Content type (selects the table).
   * @param where - Shared WHERE clause.
   * @param filter - Catalog filter (used for quiz difficulty).
   * @param take - Maximum rows needed to build the requested page.
   */
  private async queryType(
    type: ContentType,
    where: ReturnType<CollectionRepository['buildWhere']>,
    filter: ContentFilter,
    take: number,
  ): Promise<{ rows: ContentSummary[]; total: number }> {
    const args = { where, select: SUMMARY_SELECT, orderBy: { createdAt: 'desc' as const }, take };
    const tag = (rows: RawSummaryRow[]) => rows.map(row => toSummary(row, type));

    switch (type) {
      case 'QUIZ': {
        const quizWhere = filter.difficulty
          ? { AND: [...where.AND, { questions: { some: { difficulty: filter.difficulty } } }] }
          : where;
        const [rows, total] = await Promise.all([
          this.db.quiz.findMany({
            ...args,
            where: quizWhere,
            select: { ...SUMMARY_SELECT, _count: { select: { questions: true } } },
          }),
          this.db.quiz.count({ where: quizWhere }),
        ]);
        return { rows: tag(rows), total };
      }
      case 'FLASHCARD': {
        const [rows, total] = await Promise.all([
          this.db.flashcardDeck.findMany({ ...args, select: { ...SUMMARY_SELECT, _count: { select: { cards: true } } } }),
          this.db.flashcardDeck.count({ where }),
        ]);
        return { rows: tag(rows), total };
      }
      case 'DOCUMENT': {
        const [rows, total] = await Promise.all([this.db.document.findMany(args), this.db.document.count({ where })]);
        return { rows: tag(rows), total };
      }
      case 'VIDEO': {
        const [rows, total] = await Promise.all([this.db.video.findMany(args), this.db.video.count({ where })]);
        return { rows: tag(rows), total };
      }
    }
  }
}
