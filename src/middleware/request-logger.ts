import type { NextFunction, Request, Response } from 'express';

function requestLogger(req: Request, res: Response, next: NextFunction) {
    res.once('finish', () => {
        // Only log the route pattern registered by the application, never URL values.
        const route = typeof req.route?.path === 'string' ? req.route.path : '(unmatched)';
        console.log(`${req.method} ${route} ${res.statusCode}`);
    });
    next();
}

export { requestLogger };
