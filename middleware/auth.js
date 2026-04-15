import { verifyToken } from '../utils/jwt.js';
import { prisma } from '../config/database.js';

export const authenticate = async (req, res, next) => {
  try {
    const token = req.header('Authorization')?.replace('Bearer ', '');
    
    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Access denied. No token provided.'
      });
    }

    const decoded = verifyToken(token);
    
    // Get user from database
    const user = await prisma.user.findUnique({
      where: { id: decoded.userId },
      include: {
        studentProfile: true,
        campus: true,
        department: true
      }
    });

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid token. User not found.'
      });
    }

    req.user = user;
    next();
  } catch (error) {
    res.status(401).json({
      success: false,
      message: 'Invalid token.',
      error: error.message
    });
  }
};

export const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Access denied. User not authenticated.'
      });
    }

    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: 'Access denied. Insufficient permissions.'
      });
    }

    next();
  };
};

// Role-based access control middleware
export const rbac = {
  // Student can only access their own data
  studentOwnData: (req, res, next) => {
    if (req.user.role === 'student') {
      const studentId = req.params.studentId || req.params.id || req.user.studentProfile?.id;
      if (studentId && studentId !== req.user.studentProfile?.id) {
        return res.status(403).json({
          success: false,
          message: 'Access denied. Students can only access their own data.'
        });
      }
    }
    next();
  },

  // Parent can only access their child's data
  parentOwnChildData: (req, res, next) => {
    if (req.user.role === 'parent') {
      const studentId = req.params.studentId || req.params.id;
      if (studentId && studentId !== req.user.childStudentId) {
        return res.status(403).json({
          success: false,
          message: 'Access denied. Parents can only access their child\'s data.'
        });
      }
    }
    next();
  },

  // Mentor can access their assigned students
  mentorOwnStudents: async (req, res, next) => {
    if (req.user.role === 'mentor' || req.user.role === 'class_advisor') {
      const studentId = req.params.studentId || req.params.id;
      if (studentId) {
        const student = await prisma.studentProfile.findUnique({
          where: { id: studentId },
          select: { mentorId: true }
        });

        if (!student || student.mentorId !== req.user.id) {
          return res.status(403).json({
            success: false,
            message: 'Access denied. You can only access your assigned students.'
          });
        }
      }
    }
    next();
  },

  // HOD can access their department data
  hodOwnDepartment: async (req, res, next) => {
    if (req.user.role === 'hod' || req.user.role === 'cluster_hod') {
      const studentId = req.params.studentId || req.params.id;
      if (studentId) {
        const student = await prisma.studentProfile.findUnique({
          where: { id: studentId },
          select: { department: true }
        });

        if (!student || student.department !== req.user.department?.name) {
          return res.status(403).json({
            success: false,
            message: 'Access denied. You can only access your department data.'
          });
        }
      }
    }
    next();
  }
};
