import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../config';
import { JwtPayload } from '../types';

// JWT authentication middleware
export function authenticate(req: Request, res: Response, next: NextFunction): void {
  const token = req.cookies?.['__Host-access_token'] || req.cookies?.['access_token'];

  if (!token) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }

  try {
    // Hardcode expected algorithm — never derive from unverified token
    const decoded = jwt.verify(token, config.jwt.secret, {
      algorithms: ['HS256'],
    }) as JwtPayload;

    if (!decoded.userId || !decoded.email) {
      res.status(401).json({ error: 'Invalid token payload' });
      return;
    }

    (req as any).user = decoded;
    next();
  } catch (error) {
    if (error instanceof jwt.TokenExpiredError) {
      res.status(401).json({ error: 'Token expired', code: 'TOKEN_EXPIRED' });
      return;
    }
    res.status(401).json({ error: 'Invalid token' });
  }
}

// CSRF protection middleware (double-submit cookie)
export function csrfProtection(req: Request, res: Response, next: NextFunction): void {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    next();
    return;
  }

  const cookieToken = req.cookies?.['csrf_token'];
  const headerToken = req.headers['x-csrf-token'] as string;

  if (!cookieToken || !headerToken || cookieToken !== headerToken) {
    res.status(403).json({ error: 'CSRF token validation failed' });
    return;
  }

  next();
}

// Generate and set CSRF token cookie
export function setCsrfToken(req: Request, res: Response, next: NextFunction): void {
  if (!req.cookies?.['csrf_token']) {
    const crypto = require('crypto');
    const token = crypto.randomBytes(32).toString('hex');
    res.cookie('csrf_token', token, {
      httpOnly: false, // Must be readable by JS to send in header
      secure: config.nodeEnv === 'production',
      sameSite: 'lax',
      maxAge: 24 * 60 * 60 * 1000,
    });
  }
  next();
}
