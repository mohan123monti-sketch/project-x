import express from 'express';
import {
  getLeaves,
  createLeave,
  actionLeave,
  approveLeave,
  rejectLeave,
  parentConfirmLeave
} from '../controllers/leaveController.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { validate } from '../utils/validation.js';
import { leaveRequestSchema, leaveActionSchema } from '../utils/validation.js';

const router = express.Router();

// Get leave requests (role-based)
router.get('/', authenticate, getLeaves);

// Create leave request (student only)
router.post('/', authenticate, authorize('student'), validate(leaveRequestSchema), createLeave);

// Approve/reject leave (mentor/HOD)
router.put('/:id/approval', authenticate, authorize('mentor', 'class_advisor', 'hod', 'cluster_hod'), validate(leaveActionSchema), actionLeave);

// Explicit approve/reject
router.post('/:id/approve', authenticate, authorize('mentor', 'class_advisor', 'hod', 'cluster_hod'), approveLeave);
router.post('/:id/reject', authenticate, authorize('mentor', 'class_advisor', 'hod', 'cluster_hod'), rejectLeave);

// Parent confirmation
router.put('/:id/parent-confirmation', authenticate, authorize('parent'), parentConfirmLeave);

export default router;
