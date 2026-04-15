import { prisma } from '../config/database.js';
import { asyncHandler } from '../middleware/errorHandler.js';

// Get all classes (scoped by role)
export const getClasses = asyncHandler(async (req, res) => {
  let whereClause = {};

  // Role-based filtering
  if (req.user.role === 'class_advisor') {
    whereClause.advisorId = req.user.id;
  } else if (req.user.role === 'hod' || req.user.role === 'cluster_hod') {
    whereClause.department = req.user.department?.name;
  }

  const classes = await prisma.class.findMany({
    where: whereClause,
    include: {
      advisor: {
        select: {
          id: true,
          name: true,
          email: true
        }
      },
      department: {
        select: {
          id: true,
          name: true
        }
      },
      _count: {
        select: {
          students: true
        }
      }
    },
    orderBy: { createdAt: 'desc' }
  });

  res.json({
    success: true,
    data: classes
  });
});

// Create a class (admin)
export const createClass = asyncHandler(async (req, res) => {
  const { department, year, section, advisorId, collegeId } = req.body;

  const newClass = await prisma.class.create({
    data: {
      department,
      year: year.toString(),
      section,
      advisorId,
      collegeId
    },
    include: {
      advisor: {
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
      action: 'CLASS_CREATED',
      details: `Created class: ${department} ${year} ${section}`
    }
  });

  res.json({
    success: true,
    message: 'Class created successfully',
    data: newClass
  });
});

// Get single class by ID
export const getClass = asyncHandler(async (req, res) => {
  const { classId } = req.params;

  const classData = await prisma.class.findUnique({
    where: { id: classId },
    include: {
      advisor: {
        select: {
          id: true,
          name: true,
          email: true
        }
      },
      department: {
        select: {
          id: true,
          name: true
        }
      },
      students: {
        select: {
          id: true,
          name: true,
          registerNumber: true,
          email: true
        },
        orderBy: { name: 'asc' }
      }
    }
  });

  if (!classData) {
    return res.status(404).json({
      success: false,
      message: 'Class not found'
    });
  }

  res.json({
    success: true,
    data: classData
  });
});

// Get all students in a class
export const getClassStudents = asyncHandler(async (req, res) => {
  const { classId } = req.params;

  const students = await prisma.studentProfile.findMany({
    where: {
      // Assuming you have a classId field in studentProfile or a relation
      // This might need adjustment based on your actual schema
    },
    include: {
      user: {
        select: {
          id: true,
          email: true,
          name: true,
          profilePicture: true
        }
      }
    },
    orderBy: { name: 'asc' }
  });

  res.json({
    success: true,
    data: students
  });
});

// Fetch attendance record for a date
export const getAttendanceByDate = asyncHandler(async (req, res) => {
  const { classId, date } = req.params;

  const attendance = await prisma.attendanceRecord.findFirst({
    where: {
      classId,
      date
    }
  });

  if (!attendance) {
    return res.json({
      success: true,
      data: null,
      message: 'No attendance record found for this date'
    });
  }

  res.json({
    success: true,
    data: {
      ...attendance,
      records: JSON.parse(attendance.records)
    }
  });
});

// Save new attendance record (POST)
export const saveAttendance = asyncHandler(async (req, res) => {
  const { classId, date, records } = req.body;

  // Check if attendance already exists for this date
  const existingAttendance = await prisma.attendanceRecord.findFirst({
    where: {
      classId,
      date
    }
  });

  if (existingAttendance) {
    return res.status(400).json({
      success: false,
      message: 'Attendance already exists for this date. Use update instead.'
    });
  }

  const attendance = await prisma.attendanceRecord.create({
    data: {
      classId,
      date,
      records: JSON.stringify(records)
    }
  });

  // Create notifications for absent students
  const absentStudents = records.filter(record => 
    record.fnStatus === 'absent' || record.anStatus === 'absent'
  );

  for (const student of absentStudents) {
    const studentProfile = await prisma.studentProfile.findFirst({
      where: { registerNumber: student.registerNumber }
    });

    if (studentProfile) {
      await prisma.notification.create({
        data: {
          userId: studentProfile.userId,
          message: `You were marked absent on ${date}`,
          type: 'warning'
        }
      });

      // Send email to parent if available
      if (studentProfile.parentEmail) {
        // You would implement email sending here
      }
    }
  }

  // Create audit log
  await prisma.auditLog.create({
    data: {
      userId: req.user.id,
      userName: req.user.name,
      action: 'ATTENDANCE_SAVED',
      details: `Saved attendance for class ${classId} on ${date}`
    }
  });

  res.json({
    success: true,
    message: 'Attendance saved successfully',
    data: attendance
  });
});

// Update existing attendance record (PUT)
export const updateAttendance = asyncHandler(async (req, res) => {
  const { classId, date } = req.params;
  const { records } = req.body;

  const attendance = await prisma.attendanceRecord.updateMany({
    where: {
      classId,
      date
    },
    data: {
      records: JSON.stringify(records),
      updatedAt: new Date()
    }
  });

  // Create audit log
  await prisma.auditLog.create({
    data: {
      userId: req.user.id,
      userName: req.user.name,
      action: 'ATTENDANCE_UPDATED',
      details: `Updated attendance for class ${classId} on ${date}`
    }
  });

  res.json({
    success: true,
    message: 'Attendance updated successfully',
    data: attendance
  });
});

// Student views own attendance summary
export const getMyAttendanceSummary = asyncHandler(async (req, res) => {
  const studentProfile = await prisma.studentProfile.findUnique({
    where: { userId: req.user.id }
  });

  if (!studentProfile) {
    return res.status(404).json({
      success: false,
      message: 'Student profile not found'
    });
  }

  // Get all attendance records for this student
  const attendanceRecords = await prisma.attendanceRecord.findMany({
    where: {
      // This would need to be adjusted based on how you store student attendance
      // You might need to parse the records JSON and filter by student register number
    }
  });

  // Calculate summary
  let present = 0;
  let absent = 0;
  let od = 0;
  const history = [];

  // This is a simplified version - you'd need to implement proper parsing
  attendanceRecords.forEach(record => {
    const records = JSON.parse(record.records);
    const studentRecord = records.find(r => r.registerNumber === studentProfile.registerNumber);
    
    if (studentRecord) {
      const fnStatus = studentRecord.fnStatus;
      const anStatus = studentRecord.anStatus;
      
      // Count FN session
      if (fnStatus === 'present') present++;
      else if (fnStatus === 'absent') absent++;
      else if (fnStatus === 'od') od++;
      
      // Count AN session
      if (anStatus === 'present') present++;
      else if (anStatus === 'absent') absent++;
      else if (anStatus === 'od') od++;
      
      history.push({
        date: record.date,
        status: fnStatus // Simplified - you might want to show both FN and AN
      });
    }
  });

  const total = present + absent + od;
  const percentage = total > 0 ? Math.round((present / total) * 100) : 0;

  res.json({
    success: true,
    data: {
      present,
      absent,
      od,
      total,
      percentage,
      history
    }
  });
});
