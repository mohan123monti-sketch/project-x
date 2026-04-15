import express from 'express';
import { search, advancedSearch } from '../controllers/searchController.js';
import { authenticate } from '../middleware/auth.js';

const router = express.Router();

// Basic search
router.get('/', authenticate, search);

// Advanced search with filters
router.post('/advanced', authenticate, advancedSearch);

export default router;
