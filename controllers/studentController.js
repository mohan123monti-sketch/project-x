import { prisma } from '../config/database.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { uploadSingle } from '../middleware/upload.js';
import emailService from '../config/email.js';

// Get current student's profile
export const getMyProfile = asyncHandler(async (req, res) => {
  const profile = await prisma.studentProfile.findUnique({
    where: { userId: req.user.id },
    include: {
      user: {
        select: {
          id: true,
          email: true,
          name: true,
          profilePicture: true
        }
      },
      mentor: {
        select: {
          id: true,
          name: true,
          email: true
        }
      }
    }
  });

  if (!profile) {
    return res.status(404).json({
      success: false,
      message: 'Student profile not found'
    });
  }

  res.json({
    success: true,
    data: profile
  });
});

// Save/update profile data
export const saveProfile = asyncHandler(async (req, res) => {
  const profileData = req.body;
  
  // Check if profile exists
  const existingProfile = await prisma.studentProfile.findUnique({
    where: { userId: req.user.id }
  });

  let profile;
  if (existingProfile) {
    // Update existing profile
    profile = await prisma.studentProfile.update({
      where: { userId: req.user.id },
      data: {
        ...profileData,
        updatedAt: new Date()
      }
    });
  } else {
    // Create new profile
    profile = await prisma.studentProfile.create({
      data: {
        ...profileData,
        userId: req.user.id,
        mentorId: req.user.id // This should be updated based on actual mentor assignment
      }
    });
  }

  // Create audit log
  await prisma.auditLog.create({
    data: {
      userId: req.user.id,
      userName: req.user.name,
      action: 'PROFILE_UPDATED',
      details: 'Student profile updated'
    }
  });

  res.json({
    success: true,
    message: 'Profile saved successfully',
    data: profile
  });
});

// Submit profile (lock it)
export const submitProfile = asyncHandler(async (req, res) => {
  const profile = await prisma.studentProfile.update({
    where: { userId: req.user.id },
    data: {
      profileStatus: 'LOCKED',
      profileSubmitted: true,
      updatedAt: new Date()
    }
  });

  // Send notification to mentor
  await prisma.notification.create({
    data: {
      userId: profile.mentorId,
      message: `${req.user.name} has submitted their profile for review`,
      type: 'info'
    }
  });

  // Send email to mentor
  const mentor = await prisma.user.findUnique({
    where: { id: profile.mentorId }
  });

  if (mentor) {
    await emailService.sendEmail(
      mentor.email,
      'Student Profile Submitted',
      `<p>Dear ${mentor.name},</p><p>${req.user.name} has submitted their profile for review.</p>`
    );
  }

  // Create audit log
  await prisma.auditLog.create({
    data: {
      userId: req.user.id,
      userName: req.user.name,
      action: 'PROFILE_SUBMITTED',
      details: 'Student profile submitted for review'
    }
  });

  res.json({
    success: true,
    message: 'Profile submitted successfully',
    data: profile
  });
});

// Request edit unlock
export const requestEdit = asyncHandler(async (req, res) => {
  const profile = await prisma.studentProfile.update({
    where: { userId: req.user.id },
    data: {
      editRequestPending: true,
      updatedAt: new Date()
    }
  });

  // Send notification to mentor
  await prisma.notification.create({
    data: {
      userId: profile.mentorId,
      message: `${req.user.name} has requested to edit their profile`,
      type: 'info'
    }
  });

  // Create audit log
  await prisma.auditLog.create({
    data: {
      userId: req.user.id,
      userName: req.user.name,
      action: 'EDIT_REQUESTED',
      details: 'Student requested profile edit access'
    }
  });

  res.json({
    success: true,
    message: 'Edit request sent successfully',
    data: profile
  });
});

// Upload document
export const uploadDocument = asyncHandler(async (req, res) => {
  const { docType } = req.params;
  const file = req.file;

  if (!file) {
    return res.status(400).json({
      success: false,
      message: 'No file uploaded'
    });
  }

  // Update profile with document path
  const updateData = {};
  updateData[docType] = file.filename;

  const profile = await prisma.studentProfile.update({
    where: { userId: req.user.id },
    data: updateData
  });

  res.json({
    success: true,
    message: 'Document uploaded successfully',
    data: {
      filename: file.filename,
      originalName: file.originalname,
      size: file.size,
      mimetype: file.mimetype
    }
  });
});

// Get all students (staff only)
export const getStudents = asyncHandler(async (req, res) => {
  const { page = 1, limit = 20 } = req.query;
  const skip = (page - 1) * limit;

  const students = await prisma.studentProfile.findMany({
    include: {
      user: {
        select: {
          id: true,
          email: true,
          name: true,
          profilePicture: true
        }
      },
      mentor: {
        select: {
          id: true,
          name: true,
          email: true
        }
      }
    },
    skip: parseInt(skip),
    take: parseInt(limit),
    orderBy: { createdAt: 'desc' }
  });

  const total = await prisma.studentProfile.count();

  res.json({
    success: true,
    data: students,
    total,
    page: parseInt(page),
    limit: parseInt(limit)
  });
});

// Get specific student by ID (staff only)
export const getStudent = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const student = await prisma.studentProfile.findUnique({
    where: { id },
    include: {
      user: {
        select: {
          id: true,
          email: true,
          name: true,
          profilePicture: true
        }
      },
      mentor: {
        select: {
          id: true,
          name: true,
          email: true
        }
      }
    }
  });

  if (!student) {
    return res.status(404).json({
      success: false,
      message: 'Student not found'
    });
  }

  res.json({
    success: true,
    data: student
  });
});

// Approve edit request (mentor only)
export const approveEdit = asyncHandler(async (req, res) => {
  const { studentId } = req.params;

  // Check if mentor has access to this student
  const student = await prisma.studentProfile.findUnique({
    where: { id: studentId }
  });

  if (!student || student.mentorId !== req.user.id) {
    return res.status(403).json({
      success: false,
      message: 'Access denied. You can only approve edits for your assigned students.'
    });
  }

  // Update profile
  const updatedProfile = await prisma.studentProfile.update({
    where: { id: studentId },
    data: {
      editRequestPending: false,
      tempUnlockExpiry: new Date(Date.now() + 24 * 60 * 60 * 1000), // 24 hours
      updatedAt: new Date()
    }
  });

  // Send notification to student
  await prisma.notification.create({
    data: {
      userId: student.userId,
      message: 'Your profile edit request has been approved. You can now edit your profile.',
      type: 'success'
    }
  });

  // Send email to student
  const studentUser = await prisma.user.findUnique({
    where: { id: student.userId }
  });

  if (studentUser) {
    await emailService.sendEmail(
      studentUser.email,
      'Profile Edit Request Approved',
      `<p>Dear ${studentUser.name},</p><p>Your profile edit request has been approved. You can now edit your profile.</p>`
    );
  }

  // Create audit log
  await prisma.auditLog.create({
    data: {
      userId: req.user.id,
      userName: req.user.name,
      action: 'EDIT_APPROVED',
      details: `Approved edit request for student ${studentId}`
    }
  });

  res.json({
    success: true,
    message: 'Edit request approved successfully',
    data: updatedProfile
  });
});

// Request quota edit
export const requestQuotaEdit = asyncHandler(async (req, res) => {
  const { studentId } = req.params;

  const student = await prisma.studentProfile.update({
    where: { id: studentId },
    data: {
      quotaEditRequested: true,
      updatedAt: new Date()
    }
  });

  // Send notification to admin
  const admins = await prisma.user.findMany({
    where: { role: 'admin' }
  });

  for (const admin of admins) {
    await prisma.notification.create({
      data: {
        userId: admin.id,
        message: `${student.name} has requested to edit their admission quota`,
        type: 'info'
      }
    });
  }

  // Create audit log
  await prisma.auditLog.create({
    data: {
      userId: req.user.id,
      userName: req.user.name,
      action: 'QUOTA_EDIT_REQUESTED',
      details: `Requested quota edit for student ${studentId}`
    }
  });

  res.json({
    success: true,
    message: 'Quota edit request sent successfully',
    data: student
  });
});

// Request scholarship edit
export const requestScholarshipEdit = asyncHandler(async (req, res) => {
  const { studentId } = req.params;

  const student = await prisma.studentProfile.update({
    where: { id: studentId },
    data: {
      scholarshipEditRequested: true,
      updatedAt: new Date()
    }
  });

  // Send notification to admin
  const admins = await prisma.user.findMany({
    where: { role: 'admin' }
  });

  for (const admin of admins) {
    await prisma.notification.create({
      data: {
        userId: admin.id,
        message: `${student.name} has requested to edit their scholarship details`,
        type: 'info'
      }
    });
  }

  // Create audit log
  await prisma.auditLog.create({
    data: {
      userId: req.user.id,
      userName: req.user.name,
      action: 'SCHOLARSHIP_EDIT_REQUESTED',
      details: `Requested scholarship edit for student ${studentId}`
    }
  });

  res.json({
    success: true,
    message: 'Scholarship edit request sent successfully',
    data: student
  });
});
