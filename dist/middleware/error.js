"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.errorHandler = void 0;
const errorHandler = (err, req, res, next) => {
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
exports.errorHandler = errorHandler;
