import { Prisma } from '@prisma/client';
import { prisma } from '../../../config/prisma';

/**
 * Data Access Layer for Video entities.
 */
export class VideoRepository {
  private readonly db = prisma;

  /**
   * Persists a new educational video.
   * @param data - Video columns already mapped from the API payload.
   * @returns The created video record.
   */
  async createVideo(data: {
    creatorId: string;
    title: string;
    description?: string;
    fileUrl: string;
    durationSeconds?: number;
    courseId?: string;
    isPublic: boolean;
  }) {
    return await this.db.video.create({ data });
  }

  /**
   * Finds a video by ID.
   * @param videoId - Video ID.
   * @returns The video record or null when not found.
   */
  async findVideoById(videoId: string) {
    return await this.db.video.findUnique({ where: { id: videoId } });
  }

  /**
   * Updates video metadata.
   * @param videoId - Video ID.
   * @param data - Columns to update.
   * @returns The updated video record.
   */
  async updateVideo(videoId: string, data: Prisma.VideoUncheckedUpdateInput) {
    return await this.db.video.update({ where: { id: videoId }, data });
  }

  /**
   * Deletes a video.
   * @param videoId - Video ID.
   */
  async deleteVideo(videoId: string) {
    await this.db.video.delete({ where: { id: videoId } });
  }
}
