import express from 'express';
import {
  getFeed,
  createFeedPost,
  deleteFeedPost,
  updateFeedPostStatus,
  getFeedPost
} from '../controllers/feedController.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { validate } from '../utils/validation.js';
import { feedPostSchema } from '../utils/validation.js';

const router = express.Router();

// Get feed posts (role-based)
router.get('/', authenticate, getFeed);

// Get specific feed post
router.get('/:id', authenticate, getFeedPost);

// Create feed post (admin/principal/vice_principal)
router.post('/', authenticate, authorize('admin', 'principal', 'vice_principal'), validate(feedPostSchema), createFeedPost);

// Update feed post status (admin/principal)
router.put('/:id/status', authenticate, authorize('admin', 'principal'), updateFeedPostStatus);

// Delete feed post (admin/principal)
router.delete('/:id', authenticate, authorize('admin', 'principal'), deleteFeedPost);

export default router;
