import express from 'express';
import {
  getODRequests,
  submitOD,
  uploadAttachment,
  mentorApproval,
  hodApproval,
  parentConfirmOD
} from '../controllers/odController.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { uploadSingle } from '../middleware/upload.js';
import { validate } from '../utils/validation.js';
import { odRequestSchema, odActionSchema } from '../utils/validation.js';

const router = express.Router();

// Get OD requests (role-based)
router.get('/', authenticate, getODRequests);

// Submit OD request (student only)
router.post('/', authenticate, authorize('student'), validate(odRequestSchema), submitOD);

// Upload attachment
router.post('/:id/upload', authenticate, uploadSingle('file'), uploadAttachment);

// Mentor approval/rejection
router.put('/:id/mentor-approval', authenticate, authorize('mentor', 'class_advisor'), validate(odActionSchema), mentorApproval);

// HOD approval/rejection
router.put('/:id/hod-approval', authenticate, authorize('hod', 'cluster_hod'), hodApproval);

// Parent confirmation
router.put('/:id/parent-confirmation', authenticate, authorize('parent'), parentConfirmOD);

export default router;
