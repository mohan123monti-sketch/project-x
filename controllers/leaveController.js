import { prisma } from '../config/database.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import emailService from '../config/email.js';

// Get leave requests (scoped by role)
export const getLeaves = asyncHandler(async (req, res) => {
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

  const leaves = await prisma.leaveRequest.findMany({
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
          section: true
        }
      }
    },
    orderBy: { createdAt: 'desc' }
  });

  res.json({
    success: true,
    data: leaves
  });
});

// Student submits a leave request
export const createLeave = asyncHandler(async (req, res) => {
  const { fromDate, toDate, reason } = req.body;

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

  // Create leave request
  const leave = await prisma.leaveRequest.create({
    data: {
      studentId: studentProfile.id,
      studentName: studentProfile.name,
      department: studentProfile.department,
      fromDate,
      toDate,
      reason,
      mentorId: studentProfile.mentorId,
      status: 'pending_mentor'
    }
  });

  // Send notification to mentor
  await prisma.notification.create({
    data: {
      userId: studentProfile.mentorId,
      message: `${studentProfile.name} has requested leave from ${fromDate} to ${toDate}`,
      type: 'info'
    }
  });

  // Send email to mentor
  const mentor = await prisma.user.findUnique({
    where: { id: studentProfile.mentorId }
  });

  if (mentor) {
    await emailService.sendEmail(
      mentor.email,
      'New Leave Request',
      `<p>Dear ${mentor.name},</p><p>${studentProfile.name} has requested leave from ${fromDate} to ${toDate}.</p><p><strong>Reason:</strong> ${reason}</p>`
    );
  }

  // Create audit log
  await prisma.auditLog.create({
    data: {
      userId: req.user.id,
      userName: req.user.name,
      action: 'LEAVE_REQUESTED',
      details: `Leave requested from ${fromDate} to ${toDate}`
    }
  });

  res.json({
    success: true,
    message: 'Leave request submitted successfully',
    data: leave
  });
});

// Mentor / HOD approve or reject a leave
export const actionLeave = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { status, remarks } = req.body;

  const leave = await prisma.leaveRequest.findUnique({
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

  if (!leave) {
    return res.status(404).json({
      success: false,
      message: 'Leave request not found'
    });
  }

  // Check permissions
  if (req.user.role === 'mentor' || req.user.role === 'class_advisor') {
    if (leave.student.mentorId !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Access denied. You can only approve leaves for your assigned students.'
      });
    }
    
    // Update mentor approval
    const updatedLeave = await prisma.leaveRequest.update({
      where: { id },
      data: {
        mentorApproval: status === 'approved',
        status: status === 'approved' ? 'pending_hod' : 'rejected',
        remarks
      }
    });

    // If approved by mentor, notify HOD
    if (status === 'approved') {
      // Get HOD for the department
      const hod = await prisma.user.findFirst({
        where: { 
          role: 'hod',
          department: { name: leave.department }
        }
      });

      if (hod) {
        await prisma.notification.create({
          data: {
            userId: hod.id,
            message: `Leave request from ${leave.student.name} is pending your approval`,
            type: 'info'
          }
        });
      }
    }

    // Send email to student
    await emailService.sendLeaveApprovalEmail(
      leave.student.email,
      leave.student.name,
      status === 'approved' ? 'approved by mentor' : 'rejected',
      remarks
    );

    // Create audit log
    await prisma.auditLog.create({
      data: {
        userId: req.user.id,
        userName: req.user.name,
        action: `LEAVE_${status.toUpperCase()}_MENTOR`,
        details: `${status === 'approved' ? 'Approved' : 'Rejected'} leave request for ${leave.student.name}`
      }
    });

    return res.json({
      success: true,
      message: `Leave request ${status} successfully`,
      data: updatedLeave
    });
  }

  if (req.user.role === 'hod' || req.user.role === 'cluster_hod') {
    // Update HOD approval (final approval)
    const updatedLeave = await prisma.leaveRequest.update({
      where: { id },
      data: {
        hodApproval: status === 'approved',
        status,
        remarks
      }
    });

    // Send email to student
    await emailService.sendLeaveApprovalEmail(
      leave.student.email,
      leave.student.name,
      status,
      remarks
    );

    // Create audit log
    await prisma.auditLog.create({
      data: {
        userId: req.user.id,
        userName: req.user.name,
        action: `LEAVE_${status.toUpperCase()}_HOD`,
        details: `Final ${status} for leave request of ${leave.student.name}`
      }
    });

    return res.json({
      success: true,
      message: `Leave request ${status} successfully`,
      data: updatedLeave
    });
  }

  res.status(403).json({
    success: false,
    message: 'Access denied'
  });
});

// Approve leave (explicit)
export const approveLeave = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const leave = await prisma.leaveRequest.findUnique({
    where: { id },
    include: {
      student: {
        select: {
          id: true,
          name: true,
          userId: true,
          email: true
        }
      }
    }
  });

  if (!leave) {
    return res.status(404).json({
      success: false,
      message: 'Leave request not found'
    });
  }

  // Update based on role
  let updateData = {};
  if (req.user.role === 'mentor' || req.user.role === 'class_advisor') {
    updateData = {
      mentorApproval: true,
      status: 'pending_hod'
    };
  } else if (req.user.role === 'hod' || req.user.role === 'cluster_hod') {
    updateData = {
      hodApproval: true,
      status: 'approved'
    };
  }

  const updatedLeave = await prisma.leaveRequest.update({
    where: { id },
    data: updateData
  });

  // Send email to student
  await emailService.sendLeaveApprovalEmail(
    leave.student.email,
    leave.student.name,
    'approved'
  );

  // Create audit log
  await prisma.auditLog.create({
    data: {
      userId: req.user.id,
      userName: req.user.name,
      action: 'LEAVE_APPROVED',
      details: `Approved leave request for ${leave.student.name}`
    }
  });

  res.json({
    success: true,
    message: 'Leave request approved successfully',
    data: updatedLeave
  });
});

// Reject leave (explicit)
export const rejectLeave = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { remarks } = req.body;

  const leave = await prisma.leaveRequest.findUnique({
    where: { id },
    include: {
      student: {
        select: {
          id: true,
          name: true,
          userId: true,
          email: true
        }
      }
    }
  });

  if (!leave) {
    return res.status(404).json({
      success: false,
      message: 'Leave request not found'
    });
  }

  // Update based on role
  let updateData = { status: 'rejected', remarks };
  if (req.user.role === 'mentor' || req.user.role === 'class_advisor') {
    updateData.mentorApproval = false;
  } else if (req.user.role === 'hod' || req.user.role === 'cluster_hod') {
    updateData.hodApproval = false;
  }

  const updatedLeave = await prisma.leaveRequest.update({
    where: { id },
    data: updateData
  });

  // Send email to student
  await emailService.sendLeaveApprovalEmail(
    leave.student.email,
    leave.student.name,
    'rejected',
    remarks
  );

  // Create audit log
  await prisma.auditLog.create({
    data: {
      userId: req.user.id,
      userName: req.user.name,
      action: 'LEAVE_REJECTED',
      details: `Rejected leave request for ${leave.student.name}`
    }
  });

  res.json({
    success: true,
    message: 'Leave request rejected successfully',
    data: updatedLeave
  });
});

// Parent confirms leave
export const parentConfirmLeave = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const leave = await prisma.leaveRequest.findUnique({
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

  if (!leave) {
    return res.status(404).json({
      success: false,
      message: 'Leave request not found'
    });
  }

  // Check if this parent is linked to this student
  if (req.user.role === 'parent' && req.user.childStudentId !== leave.student.id) {
    return res.status(403).json({
      success: false,
      message: 'Access denied. You can only confirm leaves for your child.'
    });
  }

  const updatedLeave = await prisma.leaveRequest.update({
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
      action: 'LEAVE_PARENT_CONFIRMED',
      details: `Parent confirmed leave for ${leave.student.name}`
    }
  });

  res.json({
    success: true,
    message: 'Leave confirmed by parent successfully',
    data: updatedLeave
  });
});
