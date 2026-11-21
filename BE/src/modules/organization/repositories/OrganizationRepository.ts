import { prisma } from '../../../config/prisma';
import { ACTIVE_STATUS } from '../organization.types';

/**
 * Data Access Layer for Organization entities (Aligned with Fig. 16 & schema.prisma).
 */
export class OrganizationRepository {
  /**
   * Finds an organization by ID.
   * @param orgId - Organization ID.
   * @returns The organization, or null when it does not exist.
   */
  async findById(orgId: string) {
    return prisma.organization.findUnique({ where: { id: orgId } });
  }

  /**
   * Retrieves organizations the user owns or belongs to (organization- or course-level membership).
   * @param userId - User ID.
   * @returns Organizations with course/member counts, newest first (empty when none).
   */
  async findOrganizationsByUser(userId: string) {
    return prisma.organization.findMany({
      where: {
        OR: [{ ownerId: userId }, { members: { some: { userId, status: ACTIVE_STATUS } } }],
      },
      include: { _count: { select: { courses: true, members: true } } },
      orderBy: { createdAt: 'desc' },
    });
  }

  /**
   * Creates an organization and the owner's organization-level `ORG_ADMIN` membership in one write.
   * @param data - Organization name, unique slug, description and owner ID.
   * @returns The created organization.
   */
  async createOrganizationWithOwner(data: { name: string; slug: string; description?: string; ownerId: string }) {
    return prisma.organization.create({
      data: {
        name: data.name,
        slug: data.slug,
        description: data.description,
        ownerId: data.ownerId,
        isVerified: true,
        members: {
          create: { userId: data.ownerId, courseId: null, role: 'ORG_ADMIN', status: ACTIVE_STATUS },
        },
      },
    });
  }

  /**
   * Updates organization profile fields.
   * @param orgId - Organization ID.
   * @param data - Fields to update.
   * @returns The updated organization.
   */
  async updateOrganization(orgId: string, data: { name?: string; description?: string | null }) {
    return prisma.organization.update({ where: { id: orgId }, data });
  }

  /**
   * Deletes an organization; courses and memberships cascade at the database level.
   * @param orgId - Organization ID.
   */
  async deleteOrganization(orgId: string) {
    return prisma.organization.delete({ where: { id: orgId } });
  }
}
