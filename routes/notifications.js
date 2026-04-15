import express from 'express';
import Joi from 'joi';
import {
  getNotifications,
  markRead,
  markAllRead,
  deleteNotification,
  getUnreadCount
} from '../controllers/notificationController.js';
import { authenticate } from '../middleware/auth.js';
import { validateParams, validateQuery } from '../utils/validation.js';

const router = express.Router();

// Get notifications for current user
router.get('/', authenticate, validateQuery({
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(30)
}), getNotifications);

// Get unread count
router.get('/unread-count', authenticate, getUnreadCount);

// Mark notification as read
router.put('/:id/read', authenticate, validateParams({
  id: Joi.string().required()
}), markRead);

// Mark all notifications as read
router.put('/read-all', authenticate, markAllRead);

// Delete notification
router.delete('/:id', authenticate, validateParams({
  id: Joi.string().required()
}), deleteNotification);

export default router;
