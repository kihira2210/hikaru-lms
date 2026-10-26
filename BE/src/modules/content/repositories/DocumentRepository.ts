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
    extractedText?: string;
    courseId?: string;
  }) {
    throw new Error('DocumentRepository.createDocument is not implemented.');
  }

  /**
   * Finds a document by ID.
   * @param documentId - Document ID.
   * @returns The document record or null when not found.
   */
  async findDocumentById(documentId: string) {
    throw new Error('DocumentRepository.findDocumentById is not implemented.');
  }

  /**
   * Updates document metadata and content.
   * @param documentId - Document ID.
   * @param data - Columns to update.
   * @returns The updated document record.
   */
  async updateDocument(documentId: string, data: Record<string, unknown>) {
    throw new Error('DocumentRepository.updateDocument is not implemented.');
  }

  /**
   * Deletes a document.
   * @param documentId - Document ID.
   */
  async deleteDocument(documentId: string) {
    throw new Error('DocumentRepository.deleteDocument is not implemented.');
  }
}
