import express from 'express';
import { getMetrics } from '../controllers/dashboardController.js';
import { authenticate } from '../middleware/auth.js';

const router = express.Router();

// Get dashboard metrics for current user
router.get('/metrics', authenticate, getMetrics);

export default router;
