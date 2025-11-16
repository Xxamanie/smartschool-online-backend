"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.errorHandler = exports.AppError = void 0;
const logger_1 = __importDefault(require("../config/logger"));
class AppError extends Error {
    constructor(message, statusCode) {
        super(message);
        this.statusCode = statusCode;
        this.status = `${statusCode}`.startsWith('4') ? 'fail' : 'error';
        this.isOperational = true;
        Error.captureStackTrace(this, this.constructor);
    }
}
exports.AppError = AppError;
const errorHandler = (err, req, res, next) => {
    let error = { ...err };
    error.message = err.message;
    // Log error
    logger_1.default.error('Error:', {
        error: err,
        url: req.url,
        method: req.method,
        body: req.body,
        user: req.user || 'unauthenticated'
    });
    // Prisma Error handling
    if (error.name === 'PrismaClientKnownRequestError') {
        const message = 'Database operation failed';
        return res.status(400).json({
            status: 'error',
            message,
            error: process.env.NODE_ENV === 'development' ? error : {}
        });
    }
    // JWT Error handling
    if (error.name === 'JsonWebTokenError') {
        const message = 'Invalid token. Please log in again!';
        return res.status(401).json({
            status: 'error',
            message,
            error: process.env.NODE_ENV === 'development' ? error : {}
        });
    }
    // JWT Expiration error
    if (error.name === 'TokenExpiredError') {
        const message = 'Your token has expired! Please log in again.';
        return res.status(401).json({
            status: 'error',
            message,
            error: process.env.NODE_ENV === 'development' ? error : {}
        });
    }
    // Default error response
    res.status(error.statusCode || 500).json({
        status: 'error',
        message: error.message || 'Internal server error',
        ...(process.env.NODE_ENV === 'development' && { error })
    });
};
exports.errorHandler = errorHandler;
