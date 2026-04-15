import express from 'express';
import {
  getClasses,
  createClass,
  getClass,
  getClassStudents,
  getAttendanceByDate,
  saveAttendance,
  updateAttendance,
  getMyAttendanceSummary
} from '../controllers/attendanceController.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { validate } from '../utils/validation.js';
import { classSchema, attendanceSchema } from '../utils/validation.js';

const router = express.Router();

// Class routes
router.get('/classes', authenticate, authorize('class_advisor', 'hod', 'cluster_hod', 'vice_principal', 'principal', 'technical_director', 'admin'), getClasses);
router.post('/classes', authenticate, authorize('admin'), validate(classSchema), createClass);
router.get('/classes/:classId', authenticate, getClass);
router.get('/classes/:classId/students', authenticate, getClassStudents);

// Attendance routes
router.get('/class/:classId/date/:date', authenticate, getAttendanceByDate);
router.post('/', authenticate, authorize('class_advisor'), validate(attendanceSchema), saveAttendance);
router.put('/class/:classId/date/:date', authenticate, authorize('class_advisor'), updateAttendance);

// Student attendance
router.get('/student/me/summary', authenticate, authorize('student'), getMyAttendanceSummary);

export default router;
