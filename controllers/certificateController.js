import { prisma } from '../config/database.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { getFileUrl } from '../middleware/upload.js';

// Get student certificates
export const getCertificates = asyncHandler(async (req, res) => {
  let whereClause = {};

  // Role-based filtering
  if (req.user.role === 'student') {
    const studentProfile = await prisma.studentProfile.findUnique({
      where: { userId: req.user.id }
    });
    if (studentProfile) {
      whereClause.studentId = studentProfile.id;
    }
  } else if (req.user.role === 'parent') {
    whereClause.studentId = req.user.childStudentId;
  }

  const certificates = await prisma.certificate.findMany({
    where: whereClause,
    include: {
      student: {
        select: {
          id: true,
          name: true,
          registerNumber: true,
          email: true
        }
      }
    },
    orderBy: { createdAt: 'desc' }
  });

  res.json({
    success: true,
    data: certificates
  });
});

// Upload certificate
export const uploadCertificate = asyncHandler(async (req, res) => {
  const { title, category, issuedBy, date, skills, description } = req.body;
  const file = req.file;

  if (!file) {
    return res.status(400).json({
      success: false,
      message: 'No file uploaded'
    });
  }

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

  const fileUrl = getFileUrl(file.filename, 'certificates/');

  const certificate = await prisma.certificate.create({
    data: {
      studentId: studentProfile.id,
      title,
      category,
      issuedBy,
      date,
      skills: JSON.stringify(skills),
      description,
      fileUrl,
      status: 'Self_Uploaded'
    }
  });

  // Send notification to mentor
  await prisma.notification.create({
    data: {
      userId: studentProfile.mentorId,
      message: `${studentProfile.name} has uploaded a new certificate: ${title}`,
      type: 'info'
    }
  });

  // Create audit log
  await prisma.auditLog.create({
    data: {
      userId: req.user.id,
      userName: req.user.name,
      action: 'CERTIFICATE_UPLOADED',
      details: `Uploaded certificate: ${title}`
    }
  });

  res.json({
    success: true,
    message: 'Certificate uploaded successfully',
    data: certificate
  });
});

// Verify certificate (mentor/admin)
export const verifyCertificate = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { status } = req.body;

  const certificate = await prisma.certificate.findUnique({
    where: { id },
    include: {
      student: {
        select: {
          id: true,
          name: true,
          userId: true,
          mentorId: true
        }
      }
    }
  });

  if (!certificate) {
    return res.status(404).json({
      success: false,
      message: 'Certificate not found'
    });
  }

  // Check permissions
  if (req.user.role === 'mentor' || req.user.role === 'class_advisor') {
    if (certificate.student.mentorId !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Access denied. You can only verify certificates for your assigned students.'
      });
    }
  }

  const updatedCertificate = await prisma.certificate.update({
    where: { id },
    data: { status }
  });

  // Send notification to student
  await prisma.notification.create({
    data: {
      userId: certificate.student.userId,
      message: `Your certificate "${certificate.title}" has been ${status}`,
      type: status === 'Verified' ? 'success' : 'info'
    }
  });

  // Create audit log
  await prisma.auditLog.create({
    data: {
      userId: req.user.id,
      userName: req.user.name,
      action: 'CERTIFICATE_VERIFIED',
      details: `${status} certificate: ${certificate.title} for ${certificate.student.name}`
    }
  });

  res.json({
    success: true,
    message: `Certificate ${status} successfully`,
    data: updatedCertificate
  });
});

// Delete certificate
export const deleteCertificate = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const certificate = await prisma.certificate.findUnique({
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

  if (!certificate) {
    return res.status(404).json({
      success: false,
      message: 'Certificate not found'
    });
  }

  // Check permissions
  if (req.user.role === 'student') {
    const studentProfile = await prisma.studentProfile.findUnique({
      where: { userId: req.user.id }
    });
    if (certificate.studentId !== studentProfile?.id) {
      return res.status(403).json({
        success: false,
        message: 'Access denied. You can only delete your own certificates.'
      });
    }
  }

  await prisma.certificate.delete({
    where: { id }
  });

  // Create audit log
  await prisma.auditLog.create({
    data: {
      userId: req.user.id,
      userName: req.user.name,
      action: 'CERTIFICATE_DELETED',
      details: `Deleted certificate: ${certificate.title} for ${certificate.student.name}`
    }
  });

  res.json({
    success: true,
    message: 'Certificate deleted successfully'
  });
});

// Get certificate by ID
export const getCertificate = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const certificate = await prisma.certificate.findUnique({
    where: { id },
    include: {
      student: {
        select: {
          id: true,
          name: true,
          registerNumber: true,
          email: true
        }
      }
    }
  });

  if (!certificate) {
    return res.status(404).json({
      success: false,
      message: 'Certificate not found'
    });
  }

  res.json({
    success: true,
    data: certificate
  });
});
