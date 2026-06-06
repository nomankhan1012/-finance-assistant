import { Request, Response } from 'express';
import { AuthService } from '../services/authService';
import { config } from '../config';

export class AuthController {
  static async register(req: Request, res: Response): Promise<void> {
    try {
      const { name, email, password } = req.body;

      if (!name || !email || !password) {
        res.status(400).json({ error: 'Name, email, and password are required.' });
        return;
      }

      const result = await AuthService.register(name, email, password);
      
      res.cookie('access_token', result.accessToken, {
        httpOnly: true,
        secure: false,
        sameSite: 'lax',
        maxAge: 15 * 60 * 1000,
        path: '/',
      });

      res.cookie('refresh_token', result.refreshToken, {
        httpOnly: true,
        secure: false,
        sameSite: 'lax',
        maxAge: 7 * 24 * 60 * 60 * 1000,
        path: '/',
      });

      res.status(201).json({ user: result.user });
    } catch (error: any) {
      if (error.message.includes('already exists') || error.message.includes('Password must')) {
        res.status(400).json({ error: error.message });
        return;
      }
      res.status(500).json({ error: 'Registration failed. Please try again.' });
    }
  }

  static async login(req: Request, res: Response): Promise<void> {
    try {
      const { email, password } = req.body;

      if (!email || !password) {
        res.status(400).json({ error: 'Email and password are required.' });
        return;
      }

      const { user, accessToken, refreshToken } = await AuthService.login(email, password);

      res.cookie('access_token', accessToken, {
        httpOnly: true,
        secure: false,
        sameSite: 'lax',
        maxAge: 15 * 60 * 1000,
        path: '/',
      });

      res.cookie('refresh_token', refreshToken, {
        httpOnly: true,
        secure: false,
        sameSite: 'lax',
        maxAge: 7 * 24 * 60 * 60 * 1000,
        path: '/',
      });

      res.json({ user });
    } catch (error: any) {
      console.error('[Auth] Login error:', error);
      if (error.message && error.message.includes('Invalid email')) {
        res.status(401).json({ error: error.message });
        return;
      }
      res.status(500).json({ error: error.message || 'Login failed. Please try again.' });
    }
  }

  static async refresh(req: Request, res: Response): Promise<void> {
    try {
      const refreshToken = req.cookies?.['__Host-refresh_token'] || req.cookies?.['refresh_token'];

      if (!refreshToken) {
        res.status(401).json({ error: 'No refresh token provided.' });
        return;
      }

      const { accessToken } = await AuthService.refreshToken(refreshToken);

      const cookieName = config.nodeEnv === 'production' ? '__Host-access_token' : 'access_token';

      res.cookie(cookieName, accessToken, {
        ...config.jwt.cookieOptions,
        maxAge: 15 * 60 * 1000,
      });

      res.json({ success: true });
    } catch {
      res.status(401).json({ error: 'Invalid refresh token.' });
    }
  }

  static async logout(_req: Request, res: Response): Promise<void> {
    const cookieOptions = {
      httpOnly: true,
      secure: config.nodeEnv === 'production',
      sameSite: 'lax' as const,
      path: '/',
    };

    res.clearCookie('access_token', cookieOptions);
    res.clearCookie('refresh_token', cookieOptions);
    res.clearCookie('__Host-access_token', cookieOptions);
    res.clearCookie('__Host-refresh_token', cookieOptions);

    res.json({ success: true });
  }

  static async me(req: Request, res: Response): Promise<void> {
    try {
      const { User } = require('../models');
      const user = await User.findByPk((req as any).user.userId);
      if (!user) {
        res.status(404).json({ error: 'User not found.' });
        return;
      }
      res.json({ user: user.toSafeJSON() });
    } catch {
      res.status(500).json({ error: 'Failed to fetch user.' });
    }
  }
}
