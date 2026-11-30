import { Prisma } from '@prisma/client';
import { prisma } from '../../../config/prisma';

/**
 * Data Access Layer for Document entities.
 */
export class DocumentRepository {
  private readonly db = prisma;

  /**
   * Persists a new study document.
   * @param data - Document columns already mapped from the API payload.
   * @returns The created document record.
   */
  async createDocument(data: {
    creatorId: string;
    title: string;
    description?: string;
    fileUrl: string;
    fileType?: string;
    extractedText?: string;
    courseId?: string;
    isPublic: boolean;
  }) {
    return await this.db.document.create({ data });
  }

  /**
   * Finds a document by ID.
   * @param documentId - Document ID.
   * @returns The document record or null when not found.
   */
  async findDocumentById(documentId: string) {
    return await this.db.document.findUnique({ where: { id: documentId } });
  }

  /**
   * Lists lightweight metadata of every document attached to a course.
   * @param courseId - Course ID.
   * @returns Document IDs, titles and descriptions.
   */
  async findDocumentsByCourseId(courseId: string) {
    return await this.db.document.findMany({
      where: { courseId },
      select: { id: true, title: true, description: true },
      orderBy: { orderIndex: 'asc' },
    });
  }

  /**
   * Returns the subset of the given IDs that exist as documents.
   * @param documentIds - Candidate document IDs.
   * @returns IDs that exist in the database.
   */
  async findExistingDocumentIds(documentIds: string[]): Promise<string[]> {
    if (documentIds.length === 0) return [];
    const rows = await this.db.document.findMany({ where: { id: { in: documentIds } }, select: { id: true } });
    return rows.map(row => row.id);
  }

  /**
   * Updates document metadata and content.
   * @param documentId - Document ID.
   * @param data - Columns to update.
   * @returns The updated document record.
   */
  async updateDocument(documentId: string, data: Prisma.DocumentUncheckedUpdateInput) {
    return await this.db.document.update({ where: { id: documentId }, data });
  }

  /**
   * Deletes a document.
   * @param documentId - Document ID.
   */
  async deleteDocument(documentId: string) {
    await this.db.document.delete({ where: { id: documentId } });
  }
}
