import { Router } from 'express';
import { AppError } from '../errors/app-error.js';
import {
    createReportGroup,
    getProjectReportGroupTrends,
    getProjectReportGroups
} from '../controllers/report-group-controller.js';
import { importReportInsightsPreview } from '../controllers/report-insight-import-controller.js';
import {
    archiveReport,
    createReport,
    deleteReport,
    getProjectReports,
    getReportById,
    restoreReport,
    updateReport
} from '../controllers/report-controller.js';
import { asyncHandler } from '../middleware/async-handler.js';
import { createRateLimit } from '../middleware/rate-limit.js';
import { requireAuth } from '../middleware/require-auth.js';

const reportRoutes = Router();
const projectIdPattern = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const userImportRateLimit = createRateLimit({
    windowMs: 5 * 60 * 1000,
    max: 60,
    message: 'Too many PageSpeed imports, please try again later',
    getKey: (req) => req.currentUser!.id
});
const reportInsightImportRateLimit = createRateLimit({
    windowMs: 5 * 60 * 1000,
    max: 20,
    message: 'Too many PageSpeed imports, please try again later',
    getKey: (req) => `${req.currentUser!.id}:${req.params.projectId}`
});

/**
 * @openapi
 * /projects/{id}/report-groups:
 *   get:
 *     summary: Get report groups for a workspace project
 *     tags:
 *       - Reports
 *     security:
 *       - cookieAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: List of report groups
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 $ref: '#/components/schemas/ReportGroup'
 *       401:
 *         description: Not authenticated
 *       403:
 *         description: Forbidden
 *       404:
 *         description: Project not found
 */
reportRoutes.get(
    '/projects/:id/report-groups',
    asyncHandler(requireAuth),
    asyncHandler(getProjectReportGroups)
);

/**
 * @openapi
 * /projects/{id}/report-groups:
 *   post:
 *     summary: Create a report group for a workspace project
 *     tags:
 *       - Reports
 *     security:
 *       - cookieAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/CreateReportGroupRequest'
 *     responses:
 *       201:
 *         description: Report group created
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ReportGroup'
 *       400:
 *         description: Validation error
 *       401:
 *         description: Not authenticated
 *       403:
 *         description: Forbidden
 *       404:
 *         description: Project not found
 */
reportRoutes.post(
    '/projects/:id/report-groups',
    asyncHandler(requireAuth),
    asyncHandler(createReportGroup)
);

/**
 * @openapi
 * /projects/{id}/report-group-trends:
 *   get:
 *     summary: Get full report group trend history for a workspace project
 *     tags:
 *       - Reports
 *     security:
 *       - cookieAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *       - in: query
 *         name: groupId
 *         required: false
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: List of report group trends
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 $ref: '#/components/schemas/ReportGroupTrend'
 *       400:
 *         description: Validation error
 *       401:
 *         description: Not authenticated
 *       403:
 *         description: Forbidden
 *       404:
 *         description: Project or report group not found
 */
reportRoutes.get(
    '/projects/:id/report-group-trends',
    asyncHandler(requireAuth),
    asyncHandler(getProjectReportGroupTrends)
);

/**
 * @openapi
 * /projects/{id}/reports:
 *   get:
 *     summary: Get reports for a workspace project
 *     tags:
 *       - Reports
 *     security:
 *       - cookieAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *       - in: query
 *         name: page
 *         required: false
 *         schema:
 *           type: integer
 *           example: 1
 *       - in: query
 *         name: limit
 *         required: false
 *         schema:
 *           type: integer
 *           example: 10
 *       - in: query
 *         name: search
 *         required: false
 *         schema:
 *           type: string
 *           example: homepage
 *       - in: query
 *         name: groupId
 *         required: false
 *         schema:
 *           type: string
 *       - in: query
 *         name: status
 *         required: false
 *         schema:
 *           type: string
 *           enum:
 *             - active
 *             - archived
 *             - all
 *           example: active
 *       - in: query
 *         name: sort
 *         required: false
 *         schema:
 *           type: string
 *           enum:
 *             - createdAt
 *             - title
 *           example: createdAt
 *       - in: query
 *         name: order
 *         required: false
 *         schema:
 *           type: string
 *           enum:
 *             - asc
 *             - desc
 *           example: desc
 *     responses:
 *       200:
 *         description: Paginated list of reports
 *       401:
 *         description: Not authenticated
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       403:
 *         description: Forbidden
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       404:
 *         description: Project not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
reportRoutes.get('/projects/:id/reports', asyncHandler(requireAuth), asyncHandler(getProjectReports));

/**
 * @openapi
 * /projects/{id}/reports:
 *   post:
 *     summary: Create a report for a project
 *     tags:
 *       - Reports
 *     security:
 *       - cookieAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/CreateReportRequest'
 *     responses:
 *       201:
 *         description: Report created
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Report'
 *       400:
 *         description: Validation error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       401:
 *         description: Not authenticated
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       403:
 *         description: Forbidden
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       404:
 *         description: Project not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
reportRoutes.post('/projects/:id/reports', asyncHandler(requireAuth), asyncHandler(createReport));

/**
 * @openapi
 * /projects/{projectId}/report-insight-imports:
 *   post:
 *     summary: Import PageSpeed report insights for review
 *     tags:
 *       - Reports
 *     security:
 *       - cookieAuth: []
 *     parameters:
 *       - in: path
 *         name: projectId
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/ReportInsightImportRequest'
 *     responses:
 *       200:
 *         description: Normalised report insights
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ReportInsights'
 *       400:
 *         description: Validation error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       401:
 *         description: Not authenticated
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       403:
 *         description: Forbidden
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       404:
 *         description: Project not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       429:
 *         description: Too many imports or PageSpeed quota issue
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       502:
 *         description: PageSpeed returned an unusable response
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       504:
 *         description: PageSpeed timed out
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
reportRoutes.post(
    '/projects/:projectId/report-insight-imports',
    asyncHandler(requireAuth),
    (req, _res, next) => {
        const { projectId } = req.params;
        if (typeof projectId !== 'string' || !projectIdPattern.test(projectId)) {
            next(new AppError('Invalid project ID', 400));
            return;
        }

        req.params.projectId = projectId.toLowerCase();
        next();
    },
    userImportRateLimit,
    reportInsightImportRateLimit,
    asyncHandler(importReportInsightsPreview)
);

/**
 * @openapi
 * /reports/{id}:
 *   get:
 *     summary: Get a workspace report by id
 *     tags:
 *       - Reports
 *     security:
 *       - cookieAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Report found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Report'
 *       404:
 *         description: Report not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       401:
 *         description: Not authenticated
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       403:
 *         description: Forbidden
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
reportRoutes.get('/reports/:id', asyncHandler(requireAuth), asyncHandler(getReportById));

/**
 * @openapi
 * /reports/{id}:
 *   patch:
 *     summary: Update a report
 *     tags:
 *       - Reports
 *     security:
 *       - cookieAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/UpdateReportRequest'
 *     responses:
 *       200:
 *         description: Report updated
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Report'
 *       400:
 *         description: Validation error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       401:
 *         description: Not authenticated
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       403:
 *         description: Forbidden
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       404:
 *         description: Report not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
reportRoutes.patch('/reports/:id', asyncHandler(requireAuth), asyncHandler(updateReport));

/**
 * @openapi
 * /reports/{id}/archive:
 *   post:
 *     summary: Archive a report
 *     tags:
 *       - Reports
 *     security:
 *       - cookieAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Report archived
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Report'
 *       401:
 *         description: Not authenticated
 *       403:
 *         description: Forbidden
 *       404:
 *         description: Report not found
 */
reportRoutes.post('/reports/:id/archive', asyncHandler(requireAuth), asyncHandler(archiveReport));

/**
 * @openapi
 * /reports/{id}/restore:
 *   post:
 *     summary: Restore an archived report
 *     tags:
 *       - Reports
 *     security:
 *       - cookieAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Report restored
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Report'
 *       401:
 *         description: Not authenticated
 *       403:
 *         description: Forbidden
 *       404:
 *         description: Report not found
 */
reportRoutes.post('/reports/:id/restore', asyncHandler(requireAuth), asyncHandler(restoreReport));

/**
 * @openapi
 * /reports/{id}:
 *   delete:
 *     summary: Delete a report
 *     tags:
 *       - Reports
 *     security:
 *       - cookieAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       204:
 *         description: Report deleted
 *       401:
 *         description: Not authenticated
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       403:
 *         description: Forbidden
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       404:
 *         description: Report not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
reportRoutes.delete('/reports/:id', asyncHandler(requireAuth), asyncHandler(deleteReport));

export { reportRoutes };
