import { prisma } from '../config/database.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { getFileUrl } from '../middleware/upload.js';

// Get current student's own results
export const getMyResults = asyncHandler(async (req, res) => {
  const studentProfile = await prisma.studentProfile.findUnique({
    where: { userId: req.user.id }
  });

  if (!studentProfile) {
    return res.status(404).json({
      success: false,
      message: 'Student profile not found'
    });
  }

  const results = await prisma.resultUpload.findMany({
    where: { studentId: studentProfile.id },
    orderBy: { semester: 'asc' }
  });

  res.json({
    success: true,
    data: results
  });
});

// Get results for a specific student (staff only)
export const getStudentResults = asyncHandler(async (req, res) => {
  const { studentId } = req.params;

  const results = await prisma.resultUpload.findMany({
    where: { studentId },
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
    orderBy: { semester: 'asc' }
  });

  res.json({
    success: true,
    data: results
  });
});

// Upload a result PDF (mentor/admin)
export const uploadResult = asyncHandler(async (req, res) => {
  const { studentId, semester } = req.body;
  const file = req.file;

  if (!file) {
    return res.status(400).json({
      success: false,
      message: 'No file uploaded'
    });
  }

  // Check if result already exists for this student and semester
  const existingResult = await prisma.resultUpload.findFirst({
    where: {
      studentId,
      semester: parseInt(semester)
    }
  });

  if (existingResult) {
    return res.status(400).json({
      success: false,
      message: 'Result already exists for this student and semester'
    });
  }

  const fileUrl = getFileUrl(file.filename, 'results/');

  const result = await prisma.resultUpload.create({
    data: {
      studentId,
      semester: parseInt(semester),
      fileName: file.originalname,
      uploadDate: new Date().toISOString().split('T')[0],
      fileUrl
    }
  });

  // Send notification to student
  const student = await prisma.studentProfile.findUnique({
    where: { id: studentId }
  });

  if (student) {
    await prisma.notification.create({
      data: {
        userId: student.userId,
        message: `Your result for Semester ${semester} has been uploaded`,
        type: 'success'
      }
    });
  }

  // Create audit log
  await prisma.auditLog.create({
    data: {
      userId: req.user.id,
      userName: req.user.name,
      action: 'RESULT_UPLOADED',
      details: `Uploaded result for student ${studentId}, semester ${semester}`
    }
  });

  res.json({
    success: true,
    message: 'Result uploaded successfully',
    data: result
  });
});

// Edit result metadata
export const editResult = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { semester, fileName } = req.body;

  const result = await prisma.resultUpload.update({
    where: { id },
    data: {
      ...(semester && { semester: parseInt(semester) }),
      ...(fileName && { fileName })
    }
  });

  // Create audit log
  await prisma.auditLog.create({
    data: {
      userId: req.user.id,
      userName: req.user.name,
      action: 'RESULT_EDITED',
      details: `Edited result ${id}`
    }
  });

  res.json({
    success: true,
    message: 'Result updated successfully',
    data: result
  });
});

// Delete a result
export const deleteResult = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const result = await prisma.resultUpload.delete({
    where: { id }
  });

  // Create audit log
  await prisma.auditLog.create({
    data: {
      userId: req.user.id,
      userName: req.user.name,
      action: 'RESULT_DELETED',
      details: `Deleted result ${id}`
    }
  });

  res.json({
    success: true,
    message: 'Result deleted successfully',
    data: result
  });
});

// Get download URL (for frontend)
export const getDownloadUrl = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const result = await prisma.resultUpload.findUnique({
    where: { id }
  });

  if (!result) {
    return res.status(404).json({
      success: false,
      message: 'Result not found'
    });
  }

  res.json({
    success: true,
    data: {
      downloadUrl: result.fileUrl,
      fileName: result.fileName
    }
  });
});

// View result (inline PDF)
export const viewResult = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const result = await prisma.resultUpload.findUnique({
    where: { id }
  });

  if (!result) {
    return res.status(404).json({
      success: false,
      message: 'Result not found'
    });
  }

  // In a real implementation, you would serve the file here
  // For now, return the URL
  res.json({
    success: true,
    data: {
      viewUrl: result.fileUrl,
      fileName: result.fileName
    }
  });
});
