import dotenv from 'dotenv';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

// Resolve JWT secret: env variable -> local file -> auto-generated fallback
function getJwtSecret(): string {
  if (process.env.JWT_SECRET && process.env.JWT_SECRET.length > 0) {
    return process.env.JWT_SECRET;
  }

  const secretFilePath = path.resolve(__dirname, '../../jwt_secret.txt');
  if (fs.existsSync(secretFilePath)) {
    return fs.readFileSync(secretFilePath, 'utf-8').trim();
  }

  // Fallback to ephemeral secret (sessions will not survive restarts)
  console.warn(
    '[SECURITY WARNING] No JWT_SECRET configured. Generating ephemeral secret. ' +
    'Sessions are instance-isolated and will not survive restarts.'
  );
  return crypto.randomBytes(32).toString('hex');
}

export const config = {
  port: parseInt(process.env.PORT || '3001', 10),
  nodeEnv: process.env.NODE_ENV || 'development',

  db: {
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432', 10),
    username: process.env.DB_USER || 'finance_user',
    password: process.env.DB_PASSWORD || 'finance_pass_dev',
    database: process.env.DB_NAME || 'finance_assistant',
    dialect: 'postgres' as const,
  },

  redis: {
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT || '6379', 10),
  },

  jwt: {
    secret: getJwtSecret(),
    accessTokenExpiry: '15m',
    refreshTokenExpiry: '7d',
    cookieOptions: {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax' as const,
      path: '/',
    },
  },

  openai: {
    apiKey: process.env.OPENAI_API_KEY || '',
  },

  cors: {
    origin: process.env.FRONTEND_URL || 'http://localhost:3000',
  },

  upload: {
    maxFileSize: 10 * 1024 * 1024, // 10MB
    allowedImageTypes: ['image/jpeg', 'image/png', 'image/webp', 'image/heic'],
    allowedCsvTypes: ['text/csv', 'application/vnd.ms-excel'],
    uploadDir: path.resolve(__dirname, '../../uploads'),
  },
};
