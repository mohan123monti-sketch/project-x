import { prisma } from '../config/database.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import emailService from '../config/email.js';

// Get OD requests (scoped by role)
export const getODRequests = asyncHandler(async (req, res) => {
  let whereClause = {};

  // Role-based filtering
  if (req.user.role === 'student') {
    const studentProfile = await prisma.studentProfile.findUnique({
      where: { userId: req.user.id }
    });
    if (studentProfile) {
      whereClause.studentId = studentProfile.id;
    }
  } else if (req.user.role === 'mentor' || req.user.role === 'class_advisor') {
    // Get students assigned to this mentor
    const mentorStudents = await prisma.studentProfile.findMany({
      where: { mentorId: req.user.id },
      select: { id: true }
    });
    whereClause.studentId = { in: mentorStudents.map(s => s.id) };
  } else if (req.user.role === 'hod' || req.user.role === 'cluster_hod') {
    // Get students in this department
    const deptStudents = await prisma.studentProfile.findMany({
      where: { department: req.user.department?.name },
      select: { id: true }
    });
    whereClause.studentId = { in: deptStudents.map(s => s.id) };
  }

  const odRequests = await prisma.oDRequest.findMany({
    where: whereClause,
    include: {
      student: {
        select: {
          id: true,
          name: true,
          registerNumber: true,
          email: true,
          department: true,
          year: true,
          section: true,
          semester: true
        }
      }
    },
    orderBy: { createdAt: 'desc' }
  });

  res.json({
    success: true,
    data: odRequests
  });
});

// Student submits an OD request
export const submitOD = asyncHandler(async (req, res) => {
  const { dates, reason, daysRequested, parentsInformed, mentorId, hodId } = req.body;

  // Get student profile
  const studentProfile = await prisma.studentProfile.findUnique({
    where: { userId: req.user.id }
  });

  if (!studentProfile) {
    return res.status(404).json({
      success: false,
      message: 'Student profile not found'
    });
  }

  // Create OD request
  const odRequest = await prisma.oDRequest.create({
    data: {
      studentId: studentProfile.id,
      studentName: studentProfile.name,
      year: studentProfile.year,
      branch: studentProfile.courseBranch,
      section: studentProfile.section,
      registerNumber: studentProfile.registerNumber,
      semester: studentProfile.semester,
      dates: JSON.stringify(dates),
      reason,
      daysRequested,
      parentsInformed,
      mentorId: mentorId || studentProfile.mentorId,
      hodId: hodId,
      mentorApproval: 'pending',
      hodApproval: 'pending'
    }
  });

  // Send notification to mentor
  await prisma.notification.create({
    data: {
      userId: mentorId || studentProfile.mentorId,
      message: `${studentProfile.name} has submitted an OD request for ${daysRequested} day(s)`,
      type: 'info'
    }
  });

  // Send email to mentor
  const mentor = await prisma.user.findUnique({
    where: { id: mentorId || studentProfile.mentorId }
  });

  if (mentor) {
    await emailService.sendEmail(
      mentor.email,
      'New OD Request',
      `<p>Dear ${mentor.name},</p><p>${studentProfile.name} has submitted an OD request for ${daysRequested} day(s).</p><p><strong>Dates:</strong> ${dates.join(', ')}</p><p><strong>Reason:</strong> ${reason}</p>`
    );
  }

  // Create audit log
  await prisma.auditLog.create({
    data: {
      userId: req.user.id,
      userName: req.user.name,
      action: 'OD_REQUESTED',
      details: `OD requested for ${daysRequested} day(s): ${dates.join(', ')}`
    }
  });

  res.json({
    success: true,
    message: 'OD request submitted successfully',
    data: odRequest
  });
});

// Upload attachment
export const uploadAttachment = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { type } = req.query;
  const file = req.file;

  if (!file) {
    return res.status(400).json({
      success: false,
      message: 'No file uploaded'
    });
  }

  // Update OD request with attachment
  const updateData = {};
  const fileUrl = `/uploads/od/${file.filename}`;
  
  switch (type) {
    case 'brochure':
      updateData.brochureUrl = fileUrl;
      break;
    case 'registration_proof':
      updateData.registrationProofUrl = fileUrl;
      break;
    case 'participation_cert':
      updateData.participationCertUrl = fileUrl;
      break;
    default:
      return res.status(400).json({
        success: false,
        message: 'Invalid attachment type'
      });
  }

  const odRequest = await prisma.oDRequest.update({
    where: { id },
    data: updateData
  });

  res.json({
    success: true,
    message: 'Attachment uploaded successfully',
    data: {
      filename: file.filename,
      originalName: file.originalname,
      size: file.size,
      mimetype: file.mimetype,
      url: fileUrl
    }
  });
});

// Mentor approves or rejects OD
export const mentorApproval = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { status, remarks } = req.body;

  const odRequest = await prisma.oDRequest.findUnique({
    where: { id },
    include: {
      student: {
        select: {
          id: true,
          name: true,
          userId: true,
          email: true,
          mentorId: true
        }
      }
    }
  });

  if (!odRequest) {
    return res.status(404).json({
      success: false,
      message: 'OD request not found'
    });
  }

  // Check if mentor has access
  if (odRequest.student.mentorId !== req.user.id) {
    return res.status(403).json({
      success: false,
      message: 'Access denied. You can only approve OD requests for your assigned students.'
    });
  }

  // Update mentor approval
  const updatedOD = await prisma.oDRequest.update({
    where: { id },
    data: {
      mentorApproval: status
    }
  });

  // If approved by mentor, notify HOD
  if (status === 'approved') {
    // Get HOD for department
    const hod = await prisma.user.findFirst({
      where: { 
        role: 'hod',
        department: { name: odRequest.student.department }
      }
    });

    if (hod) {
      await prisma.notification.create({
        data: {
          userId: hod.id,
          message: `OD request from ${odRequest.student.name} is pending your approval`,
          type: 'info'
        }
      });
    }
  }

  // Send email to student
  await emailService.sendODApprovalEmail(
    odRequest.student.email,
    odRequest.student.name,
    status === 'approved' ? 'approved by mentor' : 'rejected',
    remarks
  );

  // Create audit log
  await prisma.auditLog.create({
    data: {
      userId: req.user.id,
      userName: req.user.name,
      action: `OD_${status.toUpperCase()}_MENTOR`,
      details: `${status === 'approved' ? 'Approved' : 'Rejected'} OD request for ${odRequest.student.name}`
    }
  });

  res.json({
    success: true,
    message: `OD request ${status} successfully`,
    data: updatedOD
  });
});

// HOD approves or rejects OD
export const hodApproval = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { status } = req.body;

  const odRequest = await prisma.oDRequest.findUnique({
    where: { id },
    include: {
      student: {
        select: {
          id: true,
          name: true,
          userId: true,
          email: true,
          department: true
        }
      }
    }
  });

  if (!odRequest) {
    return res.status(404).json({
      success: false,
      message: 'OD request not found'
    });
  }

  // Check if HOD has access to this department
  if (req.user.role === 'hod' && req.user.department?.name !== odRequest.student.department) {
    return res.status(403).json({
      success: false,
      message: 'Access denied. You can only approve OD requests for your department.'
    });
  }

  // Update HOD approval (final approval)
  const updatedOD = await prisma.oDRequest.update({
    where: { id },
    data: {
      hodApproval: status,
      status: status
    }
  });

  // Send email to student
  await emailService.sendODApprovalEmail(
    odRequest.student.email,
    odRequest.student.name,
    status
  );

  // Create audit log
  await prisma.auditLog.create({
    data: {
      userId: req.user.id,
      userName: req.user.name,
      action: `OD_${status.toUpperCase()}_HOD`,
      details: `Final ${status} for OD request of ${odRequest.student.name}`
    }
  });

  res.json({
    success: true,
    message: `OD request ${status} successfully`,
    data: updatedOD
  });
});

// Parent confirms OD
export const parentConfirmOD = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const odRequest = await prisma.oDRequest.findUnique({
    where: { id },
    include: {
      student: {
        select: {
          id: true,
          name: true,
          userId: true
        }
      }
    }
  });

  if (!odRequest) {
    return res.status(404).json({
      success: false,
      message: 'OD request not found'
    });
  }

  // Check if this parent is linked to this student
  if (req.user.role === 'parent' && req.user.childStudentId !== odRequest.student.id) {
    return res.status(403).json({
      success: false,
      message: 'Access denied. You can only confirm OD requests for your child.'
    });
  }

  const updatedOD = await prisma.oDRequest.update({
    where: { id },
    data: {
      parentConfirmation: true
    }
  });

  // Create audit log
  await prisma.auditLog.create({
    data: {
      userId: req.user.id,
      userName: req.user.name,
      action: 'OD_PARENT_CONFIRMED',
      details: `Parent confirmed OD for ${odRequest.student.name}`
    }
  });

  res.json({
    success: true,
    message: 'OD confirmed by parent successfully',
    data: updatedOD
  });
});
