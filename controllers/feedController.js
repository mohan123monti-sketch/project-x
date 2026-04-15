import { prisma } from '../config/database.js';
import { asyncHandler } from '../middleware/errorHandler.js';

// Get campus feed posts
export const getFeed = asyncHandler(async (req, res) => {
  const { page = 1, limit = 20, type } = req.query;
  const skip = (page - 1) * limit;

  let whereClause = {
    status: 'published'
  };

  if (type) {
    whereClause.type = type;
  }

  // Role-based filtering
  if (req.user.role === 'student' || req.user.role === 'parent') {
    // Students and parents see only published posts
    whereClause.status = 'published';
  } else if (req.user.role === 'admin' || req.user.role === 'principal') {
    // Admin and principal see all posts
    delete whereClause.status;
  }

  const feedPosts = await prisma.feedPost.findMany({
    where: whereClause,
    include: {
      author: {
        select: {
          id: true,
          name: true,
          email: true,
          role: true
        }
      }
    },
    orderBy: { createdAt: 'desc' },
    skip: parseInt(skip),
    take: parseInt(limit)
  });

  const total = await prisma.feedPost.count({ where: whereClause });

  res.json({
    success: true,
    data: feedPosts,
    total,
    page: parseInt(page),
    limit: parseInt(limit)
  });
});

// Create a feed post (admin/principal)
export const createFeedPost = asyncHandler(async (req, res) => {
  const { title, content, type, studentName, department } = req.body;

  const feedPost = await prisma.feedPost.create({
    data: {
      title,
      content,
      type,
      authorRole: req.user.role,
      studentName,
      department,
      status: req.user.role === 'admin' ? 'submitted_to_admin' : 'draft'
    },
    include: {
      author: {
        select: {
          id: true,
          name: true,
          email: true,
          role: true
        }
      }
    }
  });

  // Create audit log
  await prisma.auditLog.create({
    data: {
      userId: req.user.id,
      userName: req.user.name,
      action: 'FEED_POST_CREATED',
      details: `Created feed post: ${title}`
    }
  });

  res.json({
    success: true,
    message: 'Feed post created successfully',
    data: feedPost
  });
});

// Delete a feed post (admin/principal)
export const deleteFeedPost = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const feedPost = await prisma.feedPost.findUnique({
    where: { id }
  });

  if (!feedPost) {
    return res.status(404).json({
      success: false,
      message: 'Feed post not found'
    });
  }

  // Check permissions
  if (req.user.role !== 'admin' && req.user.role !== 'principal') {
    return res.status(403).json({
      success: false,
      message: 'Access denied. Only admin and principal can delete feed posts.'
    });
  }

  await prisma.feedPost.delete({
    where: { id }
  });

  // Create audit log
  await prisma.auditLog.create({
    data: {
      userId: req.user.id,
      userName: req.user.name,
      action: 'FEED_POST_DELETED',
      details: `Deleted feed post: ${feedPost.title}`
    }
  });

  res.json({
    success: true,
    message: 'Feed post deleted successfully'
  });
});

// Update feed post status (admin/principal)
export const updateFeedPostStatus = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { status } = req.body;

  const feedPost = await prisma.feedPost.update({
    where: { id },
    data: { status },
    include: {
      author: {
        select: {
          id: true,
          name: true,
          email: true,
          role: true
        }
      }
    }
  });

  // Create audit log
  await prisma.auditLog.create({
    data: {
      userId: req.user.id,
      userName: req.user.name,
      action: 'FEED_POST_STATUS_UPDATED',
      details: `Updated feed post status to ${status}: ${feedPost.title}`
    }
  });

  res.json({
    success: true,
    message: 'Feed post status updated successfully',
    data: feedPost
  });
});

// Get feed post by ID
export const getFeedPost = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const feedPost = await prisma.feedPost.findUnique({
    where: { id },
    include: {
      author: {
        select: {
          id: true,
          name: true,
          email: true,
          role: true
        }
      }
    }
  });

  if (!feedPost) {
    return res.status(404).json({
      success: false,
      message: 'Feed post not found'
    });
  }

  res.json({
    success: true,
    data: feedPost
  });
});
