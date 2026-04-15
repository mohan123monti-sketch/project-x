import express from 'express';
import {
  getCertificates,
  uploadCertificate,
  verifyCertificate,
  deleteCertificate,
  getCertificate
} from '../controllers/certificateController.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { uploadSingle } from '../middleware/upload.js';
import { validate } from '../utils/validation.js';
import { certificateSchema } from '../utils/validation.js';

const router = express.Router();

// Get certificates (role-based)
router.get('/', authenticate, getCertificates);

// Get specific certificate
router.get('/:id', authenticate, getCertificate);

// Upload certificate (student)
router.post('/', authenticate, authorize('student'), uploadSingle('file'), validate(certificateSchema), uploadCertificate);

// Verify certificate (mentor/admin)
router.put('/:id/verify', authenticate, authorize('mentor', 'class_advisor', 'admin'), verifyCertificate);

// Delete certificate (student/admin)
router.delete('/:id', authenticate, authorize('student', 'admin'), deleteCertificate);

export default router;
