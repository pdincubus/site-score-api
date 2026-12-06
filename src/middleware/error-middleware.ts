import type { NextFunction, Request, Response } from 'express';
import { AppError } from '../errors/app-error.js';

function notFoundMiddleware(_req: Request, res: Response) {
    res.status(404).json({
        error: 'Not found'
    });
}

function errorMiddleware(err: unknown, _req: Request, res: Response, _next: NextFunction) {
    if (err instanceof AppError) {
        res.status(err.statusCode).json({ error: err.message });
        return;
    }

    // Parser errors may retain the entire request body, including credentials.
    if (err instanceof Error && 'type' in err) {
        if (err.type === 'entity.parse.failed') {
            res.status(400).json({ error: 'Invalid JSON' });
            return;
        }
        if (err.type === 'entity.too.large') {
            res.status(413).json({ error: 'Request body too large' });
            return;
        }
    }

    console.error('Unexpected request failure', { status: 500 });
    res.status(500).json({ error: 'Something went wrong' });
}

export { notFoundMiddleware, errorMiddleware };
