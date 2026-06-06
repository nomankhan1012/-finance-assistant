import { Request, Response, NextFunction } from 'express';

/**
 * Global error handler middleware.
 * Catches all errors and returns generic messages to users.
 * Detailed errors are logged server-side only.
 */
export function errorHandler(err: Error, req: Request, res: Response, _next: NextFunction): void {
  // Log detailed error for developers — never expose to client
  console.error(`[ERROR] ${req.method} ${req.path}:`, {
    message: err.message,
    stack: process.env.NODE_ENV === 'development' ? err.stack : undefined,
  });

  // Check for specific known error types
  if (err.name === 'SequelizeValidationError' || err.name === 'SequelizeUniqueConstraintError') {
    res.status(400).json({ error: 'Validation error. Please check your input.' });
    return;
  }

  if (err.name === 'MulterError') {
    const multerError = err as any;
    if (multerError.code === 'LIMIT_FILE_SIZE') {
      res.status(400).json({ error: 'File too large. Maximum size is 10MB.' });
      return;
    }
    res.status(400).json({ error: 'File upload error.' });
    return;
  }

  // Generic error response — never expose internals
  res.status(500).json({ error: 'An unexpected error occurred. Please try again.' });
}
