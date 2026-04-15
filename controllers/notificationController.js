import { prisma } from '../config/database.js';
import { asyncHandler } from '../middleware/errorHandler.js';

// Get current user's notifications
export const getNotifications = asyncHandler(async (req, res) => {
  const { page = 1, limit = 30 } = req.query;
  const skip = (page - 1) * limit;

  const notifications = await prisma.notification.findMany({
    where: { userId: req.user.id },
    orderBy: { createdAt: 'desc' },
    skip: parseInt(skip),
    take: parseInt(limit)
  });

  const total = await prisma.notification.count({
    where: { userId: req.user.id }
  });

  const unreadCount = await prisma.notification.count({
    where: { 
      userId: req.user.id,
      read: false 
    }
  });

  res.json({
    success: true,
    data: notifications,
    total,
    unreadCount,
    page: parseInt(page),
    limit: parseInt(limit)
  });
});

// Mark one notification as read
export const markRead = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const notification = await prisma.notification.update({
    where: { 
      id,
      userId: req.user.id // Ensure user can only mark their own notifications
    },
    data: { read: true }
  });

  if (!notification) {
    return res.status(404).json({
      success: false,
      message: 'Notification not found'
    });
  }

  res.json({
    success: true,
    message: 'Notification marked as read',
    data: notification
  });
});

// Mark all notifications as read
export const markAllRead = asyncHandler(async (req, res) => {
  const result = await prisma.notification.updateMany({
    where: { 
      userId: req.user.id,
      read: false 
    },
    data: { read: true }
  });

  res.json({
    success: true,
    message: 'All notifications marked as read',
    data: { 
      updatedCount: result.count 
    }
  });
});

// Create notification (internal function)
export const createNotification = async (userId, message, type = 'info') => {
  try {
    await prisma.notification.create({
      data: {
        userId,
        message,
        type
      }
    });
    return { success: true };
  } catch (error) {
    console.error('Failed to create notification:', error);
    return { success: false, error: error.message };
  }
};

// Bulk create notifications
export const createBulkNotifications = async (notifications) => {
  try {
    await prisma.notification.createMany({
      data: notifications
    });
    return { success: true };
  } catch (error) {
    console.error('Failed to create bulk notifications:', error);
    return { success: false, error: error.message };
  }
};

// Delete notification
export const deleteNotification = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const notification = await prisma.notification.delete({
    where: { 
      id,
      userId: req.user.id // Ensure user can only delete their own notifications
    }
  });

  res.json({
    success: true,
    message: 'Notification deleted successfully',
    data: notification
  });
});

// Get unread count
export const getUnreadCount = asyncHandler(async (req, res) => {
  const unreadCount = await prisma.notification.count({
    where: { 
      userId: req.user.id,
      read: false 
    }
  });

  res.json({
    success: true,
    data: { unreadCount }
  });
});
