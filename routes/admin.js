import express from 'express';
import {
  getSystemStats,
  getUsers,
  createUser,
  updateUser,
  deleteUser,
  getAuditLogs,
  getDepartments,
  getCampuses,
  createDepartment,
  createCampus
} from '../controllers/adminController.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { validate } from '../utils/validation.js';
import { registerSchema } from '../utils/validation.js';

const router = express.Router();

// All admin routes require admin role
router.use(authenticate, authorize('admin'));

// System stats
router.get('/stats', getSystemStats);

// User management
router.get('/users', getUsers);
router.post('/users', validate(registerSchema), createUser);
router.put('/users/:id', updateUser);
router.delete('/users/:id', deleteUser);

// Audit logs
router.get('/audit-logs', getAuditLogs);

// Department management
router.get('/departments', getDepartments);
router.post('/departments', createDepartment);

// Campus management
router.get('/campuses', getCampuses);
router.post('/campuses', createCampus);

export default router;
