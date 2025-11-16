import { Request, Response, NextFunction } from 'express';

export const errorHandler = (err: any, req: Request, res: Response, next: NextFunction) => {
  console.error(err.stack);

  if (err.name === 'ValidationError') {
    return res.status(400).json({
      error: 'VALIDATION_ERROR',
      message: err.message,
      details: err.errors,
    });
  }

  if (err.name === 'PrismaClientKnownRequestError') {
    if (err.code === 'P2002') {
      return res.status(400).json({
        error: 'DUPLICATE_ERROR',
        message: 'A record with this value already exists',
        field: err.meta?.target,
      });
    }
  }

  res.status(500).json({
    error: 'SERVER_ERROR',
    message: 'Internal server error',
  });
};