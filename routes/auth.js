import express from 'express';
import { login, localLogin, verify, forgotPassword, changePassword, sendAdmissionCredentials, addAdmissionProspect, getAdmissionProspects, approveAdmissionProspect } from '../controllers/authController.js';
import { validate } from '../utils/validation.js';
import { loginSchema, changePasswordSchema, forgotPasswordSchema, admissionProspectSchema, approveAdmissionSchema } from '../utils/validation.js';
import { authenticate } from '../middleware/auth.js';

const router = express.Router();

// Public routes
router.post('/login', validate(loginSchema), login);
router.post('/local-login', validate(loginSchema), localLogin);
router.post('/verify', verify);
router.post('/forgot-password', validate(forgotPasswordSchema), forgotPassword);
router.post('/change-password', validate(changePasswordSchema), changePassword);

// Admission routes (protected)
router.post('/send-admission-credentials', authenticate, sendAdmissionCredentials);
router.post('/admission-prospects', authenticate, validate(admissionProspectSchema), addAdmissionProspect);
router.get('/admission-prospects', authenticate, getAdmissionProspects);
router.post('/admission-prospects/:id/approve', authenticate, validate(approveAdmissionSchema), approveAdmissionProspect);

export default router;
