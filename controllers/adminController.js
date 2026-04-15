import { prisma } from '../config/database.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import bcrypt from 'bcryptjs';

// Get system statistics
export const getSystemStats = asyncHandler(async (req, res) => {
  const stats = {
    totalUsers: await prisma.user.count(),
    totalStudents: await prisma.studentProfile.count(),
    totalStaff: await prisma.user.count({
      where: { NOT: { role: 'student' } }
    }),
    totalClasses: await prisma.class.count(),
    totalDepartments: await prisma.department.count(),
    totalCampuses: await prisma.campus.count(),
    pendingAdmissions: await prisma.admissionProspect.count({
      where: { status: { in: ['pending_verification', 'pending_admin_approval'] } }
    }),
    pendingLeaves: await prisma.leaveRequest.count({
      where: { status: { in: ['pending_mentor', 'pending_hod'] } }
    }),
    pendingODs: await prisma.oDRequest.count({
      where: { status: { in: ['pending', 'approved'] } }
    }),
    totalCertificates: await prisma.certificate.count(),
    totalResults: await prisma.resultUpload.count(),
    totalNotifications: await prisma.notification.count(),
    unreadNotifications: await prisma.notification.count({
      where: { read: false }
    })
  };

  res.json({
    success: true,
    data: stats
  });
});

// Get all users with filtering
export const getUsers = asyncHandler(async (req, res) => {
  const { page = 1, limit = 20, role, department, campus } = req.query;
  const skip = (page - 1) * limit;

  let whereClause = {};

  if (role) {
    whereClause.role = role;
  }

  if (department) {
    whereClause.department = { name: department };
  }

  if (campus) {
    whereClause.campus = { name: campus };
  }

  const users = await prisma.user.findMany({
    where: whereClause,
    include: {
      department: {
        select: {
          id: true,
          name: true
        }
      },
      campus: {
        select: {
          id: true,
          name: true
        }
      },
      studentProfile: {
        select: {
          id: true,
          name: true,
          registerNumber: true,
          department: true,
          year: true,
          section: true
        }
      }
    },
    skip: parseInt(skip),
    take: parseInt(limit),
    orderBy: { createdAt: 'desc' }
  });

  const total = await prisma.user.count({ where: whereClause });

  res.json({
    success: true,
    data: users,
    total,
    page: parseInt(page),
    limit: parseInt(limit)
  });
});

// Create user
export const createUser = asyncHandler(async (req, res) => {
  const { email, password, name, role, departmentId, campusId } = req.body;

  // Check if user already exists
  const existingUser = await prisma.user.findUnique({
    where: { email }
  });

  if (existingUser) {
    return res.status(400).json({
      success: false,
      message: 'User with this email already exists'
    });
  }

  // Hash password
  const hashedPassword = await bcrypt.hash(password, 12);

  const user = await prisma.user.create({
    data: {
      email,
      password: hashedPassword,
      name,
      role,
      departmentId,
      campusId
    },
    include: {
      department: {
        select: {
          id: true,
          name: true
        }
      },
      campus: {
        select: {
          id: true,
          name: true
        }
      }
    }
  });

  // Create audit log
  await prisma.auditLog.create({
    data: {
      userId: req.user.id,
      userName: req.user.name,
      action: 'USER_CREATED',
      details: `Created user: ${name} (${email}) with role: ${role}`
    }
  });

  res.json({
    success: true,
    message: 'User created successfully',
    data: user
  });
});

// Update user
export const updateUser = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { name, role, departmentId, campusId, status } = req.body;

  const user = await prisma.user.update({
    where: { id },
    data: {
      name,
      role,
      departmentId,
      campusId
    },
    include: {
      department: {
        select: {
          id: true,
          name: true
        }
      },
      campus: {
        select: {
          id: true,
          name: true
        }
      }
    }
  });

  // Create audit log
  await prisma.auditLog.create({
    data: {
      userId: req.user.id,
      userName: req.user.name,
      action: 'USER_UPDATED',
      details: `Updated user: ${user.name} (${user.email})`
    }
  });

  res.json({
    success: true,
    message: 'User updated successfully',
    data: user
  });
});

// Delete user
export const deleteUser = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const user = await prisma.user.findUnique({
    where: { id }
  });

  if (!user) {
    return res.status(404).json({
      success: false,
      message: 'User not found'
    });
  }

  await prisma.user.delete({
    where: { id }
  });

  // Create audit log
  await prisma.auditLog.create({
    data: {
      userId: req.user.id,
      userName: req.user.name,
      action: 'USER_DELETED',
      details: `Deleted user: ${user.name} (${user.email})`
    }
  });

  res.json({
    success: true,
    message: 'User deleted successfully'
  });
});

// Get audit logs
export const getAuditLogs = asyncHandler(async (req, res) => {
  const { page = 1, limit = 50, userId, action, startDate, endDate } = req.query;
  const skip = (page - 1) * limit;

  let whereClause = {};

  if (userId) {
    whereClause.userId = userId;
  }

  if (action) {
    whereClause.action = { contains: action, mode: 'insensitive' };
  }

  if (startDate || endDate) {
    whereClause.createdAt = {};
    if (startDate) {
      whereClause.createdAt.gte = new Date(startDate);
    }
    if (endDate) {
      whereClause.createdAt.lte = new Date(endDate);
    }
  }

  const auditLogs = await prisma.auditLog.findMany({
    where: whereClause,
    include: {
      user: {
        select: {
          id: true,
          name: true,
          email: true,
          role: true
        }
      }
    },
    skip: parseInt(skip),
    take: parseInt(limit),
    orderBy: { createdAt: 'desc' }
  });

  const total = await prisma.auditLog.count({ where: whereClause });

  res.json({
    success: true,
    data: auditLogs,
    total,
    page: parseInt(page),
    limit: parseInt(limit)
  });
});

// Get departments
export const getDepartments = asyncHandler(async (req, res) => {
  const departments = await prisma.department.findMany({
    include: {
      campus: {
        select: {
          id: true,
          name: true
        }
      },
      _count: {
        select: {
          users: true,
          classes: true
        }
      }
    },
    orderBy: { name: 'asc' }
  });

  res.json({
    success: true,
    data: departments
  });
});

// Get campuses
export const getCampuses = asyncHandler(async (req, res) => {
  const campuses = await prisma.campus.findMany({
    include: {
      principal: {
        select: {
          id: true,
          name: true,
          email: true
        }
      },
      _count: {
        select: {
          departments: true,
          users: true
        }
      }
    },
    orderBy: { name: 'asc' }
  });

  res.json({
    success: true,
    data: campuses
  });
});

// Create department
export const createDepartment = asyncHandler(async (req, res) => {
  const { name, campusId } = req.body;

  const department = await prisma.department.create({
    data: {
      name,
      campusId
    },
    include: {
      campus: {
        select: {
          id: true,
          name: true
        }
      }
    }
  });

  // Create audit log
  await prisma.auditLog.create({
    data: {
      userId: req.user.id,
      userName: req.user.name,
      action: 'DEPARTMENT_CREATED',
      details: `Created department: ${name}`
    }
  });

  res.json({
    success: true,
    message: 'Department created successfully',
    data: department
  });
});

// Create campus
export const createCampus = asyncHandler(async (req, res) => {
  const { name, principalId } = req.body;

  const campus = await prisma.campus.create({
    data: {
      name,
      principalId
    },
    include: {
      principal: {
        select: {
          id: true,
          name: true,
          email: true
        }
      }
    }
  });

  // Create audit log
  await prisma.auditLog.create({
    data: {
      userId: req.user.id,
      userName: req.user.name,
      action: 'CAMPUS_CREATED',
      details: `Created campus: ${name}`
    }
  });

  res.json({
    success: true,
    message: 'Campus created successfully',
    data: campus
  });
});
