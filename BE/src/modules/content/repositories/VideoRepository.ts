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
  }) {
    throw new Error('VideoRepository.createVideo is not implemented.');
  }

  /**
   * Finds a video by ID.
   * @param videoId - Video ID.
   * @returns The video record or null when not found.
   */
  async findVideoById(videoId: string) {
    throw new Error('VideoRepository.findVideoById is not implemented.');
  }

  /**
   * Updates video metadata.
   * @param videoId - Video ID.
   * @param data - Columns to update.
   * @returns The updated video record.
   */
  async updateVideo(videoId: string, data: Record<string, unknown>) {
    throw new Error('VideoRepository.updateVideo is not implemented.');
  }

  /**
   * Deletes a video.
   * @param videoId - Video ID.
   */
  async deleteVideo(videoId: string) {
    throw new Error('VideoRepository.deleteVideo is not implemented.');
  }
}
