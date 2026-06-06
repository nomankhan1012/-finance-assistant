import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { User } from '../models';
import { config } from '../config';
import { JwtPayload } from '../types';

const SALT_ROUNDS = 12;
const MIN_PASSWORD_LENGTH = 8;

export class AuthService {
  /**
   * Register a new user.
   * Password is hashed with bcrypt (salt rounds: 12).
   */
  static async register(name: string, email: string, password: string) {
    // Validate password strength
    if (!password || password.length < MIN_PASSWORD_LENGTH) {
      throw new Error(`Password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
    }

    // Check for existing user
    const existing = await User.findOne({ where: { email: email.toLowerCase().trim() } });
    if (existing) {
      throw new Error('An account with this email already exists.');
    }

    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

    const user = await User.create({
      name: name.trim(),
      email: email.toLowerCase().trim(),
      passwordHash,
    });

    const payload: JwtPayload = {
      userId: user.id,
      email: user.email,
    };

    const accessToken = jwt.sign(payload, config.jwt.secret, {
      algorithm: 'HS256',
      expiresIn: config.jwt.accessTokenExpiry,
    });

    const refreshToken = jwt.sign(
      { ...payload, type: 'refresh' },
      config.jwt.secret,
      {
        algorithm: 'HS256',
        expiresIn: config.jwt.refreshTokenExpiry,
      }
    );

    return {
      user: user.toSafeJSON(),
      accessToken,
      refreshToken,
    };
  }

  /**
   * Authenticate user and return tokens.
   */
  static async login(email: string, password: string) {
    const user = await User.findOne({
      where: { email: email.toLowerCase().trim() },
    });

    if (!user) {
      // Consistent timing — still hash to prevent timing attacks
      await bcrypt.hash(password, SALT_ROUNDS);
      throw new Error('Invalid email or password.');
    }

    const hash = user.getDataValue('passwordHash');
    if (!hash) {
      throw new Error('Invalid user data');
    }

    const isValid = await bcrypt.compare(password, hash);
    if (!isValid) {
      throw new Error('Invalid email or password.');
    }

    const payload: JwtPayload = {
      userId: user.id,
      email: user.email,
    };

    const accessToken = jwt.sign(payload, config.jwt.secret, {
      algorithm: 'HS256',
      expiresIn: config.jwt.accessTokenExpiry,
    });

    const refreshToken = jwt.sign(
      { ...payload, type: 'refresh' },
      config.jwt.secret,
      {
        algorithm: 'HS256',
        expiresIn: config.jwt.refreshTokenExpiry,
      }
    );

    return {
      user: user.toSafeJSON(),
      accessToken,
      refreshToken,
    };
  }

  /**
   * Refresh access token using refresh token.
   */
  static async refreshToken(refreshToken: string) {
    try {
      const decoded = jwt.verify(refreshToken, config.jwt.secret, {
        algorithms: ['HS256'],
      }) as JwtPayload & { type?: string };

      if ((decoded as any).type !== 'refresh') {
        throw new Error('Invalid token type');
      }

      // Verify user still exists
      const user = await User.findByPk(decoded.userId);
      if (!user) {
        throw new Error('User not found');
      }

      const payload: JwtPayload = {
        userId: user.id,
        email: user.email,
      };

      const newAccessToken = jwt.sign(payload, config.jwt.secret, {
        algorithm: 'HS256',
        expiresIn: config.jwt.accessTokenExpiry,
      });

      return { accessToken: newAccessToken };
    } catch {
      throw new Error('Invalid refresh token');
    }
  }
}
