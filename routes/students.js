import express from 'express';
import {
  getMyProfile,
  saveProfile,
  submitProfile,
  requestEdit,
  uploadDocument,
  getStudents,
  getStudent,
  approveEdit,
  requestQuotaEdit,
  requestScholarshipEdit
} from '../controllers/studentController.js';
import { authenticate, authorize, rbac } from '../middleware/auth.js';
import { uploadSingle } from '../middleware/upload.js';
import { validate } from '../utils/validation.js';
import { studentProfileSchema } from '../utils/validation.js';

const router = express.Router();

// Student routes (own profile)
router.get('/me', authenticate, authorize('student'), getMyProfile);
router.put('/me', authenticate, authorize('student'), saveProfile);
router.post('/me/submit', authenticate, authorize('student'), submitProfile);
router.post('/me/request-edit', authenticate, authorize('student'), requestEdit);
router.post('/me/documents/:docType', authenticate, authorize('student'), uploadSingle('file'), uploadDocument);

// Staff routes (all students)
router.get('/', authenticate, authorize('mentor', 'class_advisor', 'hod', 'cluster_hod', 'vice_principal', 'principal', 'technical_director', 'admin'), getStudents);
router.get('/:id', authenticate, authorize('mentor', 'class_advisor', 'hod', 'cluster_hod', 'vice_principal', 'principal', 'technical_director', 'admin'), getStudent);

// Mentor routes
router.post('/:id/approve-edit', authenticate, authorize('mentor', 'class_advisor'), rbac.mentorOwnStudents, approveEdit);

// Edit request routes
router.post('/:id/quota-request', authenticate, authorize('mentor', 'class_advisor', 'hod', 'cluster_hod', 'vice_principal', 'principal', 'technical_director', 'admin'), rbac.mentorOwnStudents, requestQuotaEdit);
router.post('/:id/scholarship-request', authenticate, authorize('mentor', 'class_advisor', 'hod', 'cluster_hod', 'vice_principal', 'principal', 'technical_director', 'admin'), rbac.mentorOwnStudents, requestScholarshipEdit);

export default router;
