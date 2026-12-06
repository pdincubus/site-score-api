import { Router, type RequestHandler } from 'express';
import { env } from '../config/env.js';
import { createRateLimit } from '../middleware/rate-limit.js';
import {
    getCurrentUser,
    login,
    logout,
    register
} from '../controllers/auth-controller.js';
import { asyncHandler } from '../middleware/async-handler.js';

const authRoutes = Router();

function authenticationLimit(): RequestHandler {
    const limit = createRateLimit({
        windowMs: 15 * 60 * 1000,
        max: env.nodeEnv === 'test' ? 1000 : 20,
        message: 'Too many authentication attempts, please try again later'
    });

    return (req, res, next) => {
        // Only JSON can carry credentials through the application's body parser.
        if (req.is('application/json')) {
            limit(req, res, next);
        } else {
            next();
        }
    };
}

/**
 * @openapi
 * /auth/register:
 *   post:
 *     summary: Register an administrator in tests or opt-in local development
 *     tags:
 *       - Auth
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/RegisterRequest'
 *     responses:
 *       201:
 *         description: User registered
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/User'
 *       400:
 *         description: Validation error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       403:
 *         description: Registration is closed for this private workspace
 *       409:
 *         description: User already exists
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
authRoutes.post('/register', authenticationLimit(), asyncHandler(register));

/**
 * @openapi
 * /auth/login:
 *   post:
 *     summary: Log in
 *     tags:
 *       - Auth
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/LoginRequest'
 *     responses:
 *       200:
 *         description: Logged in
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/User'
 *       400:
 *         description: Validation error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       401:
 *         description: Invalid credentials
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
authRoutes.post('/login', authenticationLimit(), asyncHandler(login));

/**
 * @openapi
 * /auth/logout:
 *   post:
 *     summary: Log out
 *     tags:
 *       - Auth
 *     security:
 *       - cookieAuth: []
 *     responses:
 *       204:
 *         description: Logged out
 */
authRoutes.post('/logout', asyncHandler(logout));

/**
 * @openapi
 * /auth/me:
 *   get:
 *     summary: Get current authenticated user
 *     tags:
 *       - Auth
 *     security:
 *       - cookieAuth: []
 *     responses:
 *       200:
 *         description: Current user
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/User'
 *       401:
 *         description: Not authenticated
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
authRoutes.get('/me', asyncHandler(getCurrentUser));

export { authRoutes };