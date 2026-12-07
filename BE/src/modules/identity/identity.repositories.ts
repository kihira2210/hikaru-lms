import { prisma } from '../../config/prisma';

/**
 * Data Access Layer for User entity operations (Aligned with Fig. 18 & schema.prisma).
 */
export class UserRepository {
  /**
   * Finds a user by email or username for authentication.
   */
  async findByIdentifier(identifier: string) {
    return prisma.user.findFirst({
      where: {
        OR: [{ email: identifier }, { username: identifier }],
      },
    });
  }

  /**
   * Finds a user by unique ID.
   */
  async findById(id: string) {
    return prisma.user.findUnique({
      where: { id },
    });
  }

  /**
   * Loads only the live account state (status and system role) used by the JWT guard.
   * @param id - User ID.
   * @returns The status and role, or null when the account no longer exists.
   */
  async findAccountState(id: string) {
    return prisma.user.findUnique({
      where: { id },
      select: { status: true, role: true },
    });
  }

  /**
   * Creates a new self-registered user. The system role is never taken from the client:
   * every new account starts with the database default role (`STUDENT`).
   */
  async create(data: {
    email: string;
    username: string;
    passwordHash: string;
    fullName: string;
  }) {
    return prisma.user.create({
      data: {
        email: data.email,
        username: data.username,
        passwordHash: data.passwordHash,
        fullName: data.fullName,
        role: 'STUDENT',
        status: 'ACTIVE',
      },
    });
  }

  /**
   * Updates user profile attributes.
   */
  async updateProfile(
    id: string,
    data: { fullName?: string; avatarUrl?: string; bio?: string }
  ) {
    return prisma.user.update({
      where: { id },
      data,
    });
  }
}

/**
 * Data Access Layer for Token lifecycle management (Matches `model Token` in schema.prisma).
 */
export class TokenRepository {
  /**
   * Persists a new refresh token for a user session.
   */
  async saveRefreshToken(userId: string, token: string, expiryDate: Date) {
    return prisma.token.create({
      data: {
        userId,
        token,
        expiryDate,
        invalidated: false,
      },
    });
  }

  /**
   * Retrieves an active (non-invalidated) refresh token record.
   */
  async findRefreshToken(token: string) {
    return prisma.token.findFirst({
      where: {
        token,
        invalidated: false,
      },
      include: { user: true },
    });
  }

  /**
   * Invalidates an existing refresh token.
   */
  async revokeToken(id: string) {
    return prisma.token.update({
      where: { id },
      data: { invalidated: true },
    });
  }
}