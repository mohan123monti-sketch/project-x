import express from 'express';
import {
  getMyResults,
  getStudentResults,
  uploadResult,
  editResult,
  deleteResult,
  getDownloadUrl,
  viewResult
} from '../controllers/resultController.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { uploadSingle } from '../middleware/upload.js';
import { validate } from '../utils/validation.js';
import { resultUploadSchema } from '../utils/validation.js';

const router = express.Router();

// Get results (role-based)
router.get('/me', authenticate, authorize('student'), getMyResults);
router.get('/student/:studentId', authenticate, authorize('mentor', 'class_advisor', 'hod', 'cluster_hod', 'vice_principal', 'principal', 'technical_director', 'admin'), getStudentResults);

// Upload result (mentor/admin)
router.post('/upload', authenticate, authorize('mentor', 'class_advisor', 'admin'), uploadSingle('file'), validate(resultUploadSchema), uploadResult);

// Edit/delete result (mentor/admin)
router.put('/:id', authenticate, authorize('mentor', 'class_advisor', 'admin'), editResult);
router.delete('/:id', authenticate, authorize('mentor', 'class_advisor', 'admin'), deleteResult);

// Download/view result
router.get('/:id/download', authenticate, getDownloadUrl);
router.get('/:id/view', authenticate, viewResult);

export default router;
