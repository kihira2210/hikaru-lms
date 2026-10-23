import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { UserRepository, TokenRepository } from './identity.repositories';

const JWT_SECRET = process.env.JWT_SECRET || 'hikaru-super-secret-jwt-key-2026';
const JWT_REFRESH_SECRET =
  process.env.JWT_REFRESH_SECRET || 'hikaru-refresh-secret-key-2026';

/**
 * Business logic for JWT generation, verification, and refresh rotation.
 */
export class TokenManagementModule {
  private tokenRepository: TokenRepository;

  constructor() {
    this.tokenRepository = new TokenRepository();
  }

  /**
   * Generates both Access Token (24h) and Refresh Token (7d).
   */
  async issueTokens(user: { id: string; email: string; role: string }) {
    const payload = {
      userId: user.id,
      email: user.email,
      role: String(user.role),
    };

    const accessToken = jwt.sign(payload, JWT_SECRET, { expiresIn: '24h' });
    const refreshToken = jwt.sign(payload, JWT_REFRESH_SECRET, {
      expiresIn: '7d',
    });

    const expiryDate = new Date();
    expiryDate.setDate(expiryDate.getDate() + 7);

    await this.tokenRepository.saveRefreshToken(
      user.id,
      refreshToken,
      expiryDate
    );

    return { accessToken, refreshToken };
  }

  /**
   * Validates a refresh token and rotates a new access token.
   */
  async refreshAccessToken(refreshToken: string) {
    const storedToken = await this.tokenRepository.findRefreshToken(refreshToken);
    if (!storedToken || storedToken.expiryDate < new Date()) {
      throw new Error('Refresh token is invalid or expired.');
    }

    return this.issueTokens({
      id: storedToken.user.id,
      email: storedToken.user.email,
      role: String(storedToken.user.role),
    });
  }
}

/**
 * Business logic for user registration and credential verification.
 */
export class AuthenticationModule {
  private userRepository: UserRepository;
  private tokenModule: TokenManagementModule;

  constructor() {
    this.userRepository = new UserRepository();
    this.tokenModule = new TokenManagementModule();
  }

  /**
   * Registers a new user account and returns authentication tokens.
   */
  async register(input: {
    email: string;
    username: string;
    password: string;
    fullName: string;
    role?: string;
  }) {
    const existingEmail = await this.userRepository.findByIdentifier(input.email);
    if (existingEmail) {
      throw new Error('Email is already registered.');
    }

    const existingUsername = await this.userRepository.findByIdentifier(
      input.username
    );
    if (existingUsername) {
      throw new Error('Username is already taken.');
    }

    const passwordHash = await bcrypt.hash(input.password, 10);
    const newUser = await this.userRepository.create({
      email: input.email,
      username: input.username,
      passwordHash,
      fullName: input.fullName,
      role: input.role,
    });

    const tokens = await this.tokenModule.issueTokens(newUser);
    return {
      user: this.sanitizeUser(newUser),
      ...tokens,
    };
  }

  /**
   * Authenticates a user via email/username and password.
   */
  async login(identifier: string, passwordPlain: string) {
    const user = await this.userRepository.findByIdentifier(identifier);
    if (!user) {
      throw new Error('Invalid email/username or password.');
    }

    const isPasswordValid = await bcrypt.compare(
      passwordPlain,
      user.passwordHash
    );
    if (!isPasswordValid) {
      throw new Error('Invalid email/username or password.');
    }

    if (user.status === 'BANNED') {
      throw new Error('User account has been banned.');
    }

    const tokens = await this.tokenModule.issueTokens(user);
    return {
      user: this.sanitizeUser(user),
      ...tokens,
    };
  }

  private sanitizeUser(user: any) {
    const { passwordHash, ...safeUser } = user;
    return safeUser;
  }
}

/**
 * Business logic for user profile retrieval and updates.
 */
export class UserModule {
  private userRepository: UserRepository;

  constructor() {
    this.userRepository = new UserRepository();
  }

  /**
   * Retrieves the currently authenticated user's profile.
   */
  async getCurrentUser(userId: string) {
    const user = await this.userRepository.findById(userId);
    if (!user) {
      throw new Error('User not found.');
    }
    const { passwordHash, ...safeUser } = user;
    return safeUser;
  }

  /**
   * Updates the currently authenticated user's profile details.
   */
  async updateCurrentUser(
    userId: string,
    payload: { fullName?: string; avatarUrl?: string; bio?: string }
  ) {
    const updated = await this.userRepository.updateProfile(userId, payload);
    const { passwordHash, ...safeUser } = updated;
    return safeUser;
  }
}