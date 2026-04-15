import { prisma } from '../config/database.js';
import { asyncHandler } from '../middleware/errorHandler.js';

// Search students and staff
export const search = asyncHandler(async (req, res) => {
  const { q: query, type, page = 1, limit = 20 } = req.query;
  const skip = (page - 1) * limit;

  if (!query || query.trim().length < 2) {
    return res.status(400).json({
      success: false,
      message: 'Search query must be at least 2 characters long'
    });
  }

  const searchTerm = query.trim();

  let results = {
    students: [],
    staff: []
  };

  // Search students (if not type specified or type is 'students')
  if (!type || type === 'students') {
    const students = await prisma.studentProfile.findMany({
      where: {
        OR: [
          { name: { contains: searchTerm, mode: 'insensitive' } },
          { registerNumber: { contains: searchTerm, mode: 'insensitive' } },
          { email: { contains: searchTerm, mode: 'insensitive' } },
          { department: { contains: searchTerm, mode: 'insensitive' } },
          { studentLoginNumber: { contains: searchTerm, mode: 'insensitive' } }
        ]
      },
      include: {
        user: {
          select: {
            id: true,
            email: true,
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
      orderBy: { name: 'asc' }
    });

    results.students = students.map(student => ({
      id: student.id,
      name: student.name,
      register_number: student.registerNumber,
      department: student.department,
      year: student.year,
      section: student.section,
      profile_status: student.profileStatus,
      email: student.email,
      studentLoginNumber: student.studentLoginNumber,
      user: student.user,
      mentor: student.mentor
    }));
  }

  // Search staff (if not type specified or type is 'staff')
  if (!type || type === 'staff') {
    const staff = await prisma.user.findMany({
      where: {
        OR: [
          { name: { contains: searchTerm, mode: 'insensitive' } },
          { email: { contains: searchTerm, mode: 'insensitive' } },
          { role: { contains: searchTerm, mode: 'insensitive' } }
        ],
        NOT: {
          role: 'student' // Exclude students from staff search
        }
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
      },
      skip: parseInt(skip),
      take: parseInt(limit),
      orderBy: { name: 'asc' }
    });

    results.staff = staff.map(member => ({
      id: member.id,
      name: member.name,
      email: member.email,
      role: member.role,
      department: member.department,
      campus: member.campus,
      profilePicture: member.profilePicture
    }));
  }

  // Create audit log for search
  await prisma.auditLog.create({
    data: {
      userId: req.user.id,
      userName: req.user.name,
      action: 'SEARCH_PERFORMED',
      details: `Searched for: "${searchTerm}" (type: ${type || 'all'})`
    }
  });

  res.json({
    success: true,
    data: results,
    query: searchTerm,
    type: type || 'all',
    page: parseInt(page),
    limit: parseInt(limit)
  });
});

// Advanced search with filters
export const advancedSearch = asyncHandler(async (req, res) => {
  const {
    name,
    registerNumber,
    department,
    year,
    section,
    semester,
    role,
    email,
    page = 1,
    limit = 20
  } = req.query;

  const skip = (page - 1) * limit;
  let whereClause = {};

  // Build where clause based on provided filters
  const andConditions = [];

  if (name) {
    andConditions.push({ name: { contains: name, mode: 'insensitive' } });
  }

  if (registerNumber) {
    andConditions.push({ registerNumber: { contains: registerNumber, mode: 'insensitive' } });
  }

  if (department) {
    andConditions.push({ department: { contains: department, mode: 'insensitive' } });
  }

  if (year) {
    andConditions.push({ year: parseInt(year) });
  }

  if (section) {
    andConditions.push({ section: { contains: section, mode: 'insensitive' } });
  }

  if (semester) {
    andConditions.push({ semester: parseInt(semester) });
  }

  if (email) {
    andConditions.push({ email: { contains: email, mode: 'insensitive' } });
  }

  if (andConditions.length > 0) {
    whereClause.AND = andConditions;
  }

  let results = {
    students: [],
    staff: []
  };

  // Search students
  if (!role || role === 'student') {
    const students = await prisma.studentProfile.findMany({
      where: whereClause,
      include: {
        user: {
          select: {
            id: true,
            email: true,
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
      orderBy: { name: 'asc' }
    });

    results.students = students.map(student => ({
      id: student.id,
      name: student.name,
      register_number: student.registerNumber,
      department: student.department,
      year: student.year,
      section: student.section,
      semester: student.semester,
      profile_status: student.profileStatus,
      email: student.email,
      studentLoginNumber: student.studentLoginNumber,
      user: student.user,
      mentor: student.mentor
    }));
  }

  // Search staff
  if (role && role !== 'student') {
    const staffWhereClause = {};
    
    if (name) {
      staffWhereClause.name = { contains: name, mode: 'insensitive' };
    }
    
    if (email) {
      staffWhereClause.email = { contains: email, mode: 'insensitive' };
    }
    
    if (role) {
      staffWhereClause.role = role;
    }

    const staff = await prisma.user.findMany({
      where: staffWhereClause,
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
      },
      skip: parseInt(skip),
      take: parseInt(limit),
      orderBy: { name: 'asc' }
    });

    results.staff = staff.map(member => ({
      id: member.id,
      name: member.name,
      email: member.email,
      role: member.role,
      department: member.department,
      campus: member.campus,
      profilePicture: member.profilePicture
    }));
  }

  // Create audit log
  await prisma.auditLog.create({
    data: {
      userId: req.user.id,
      userName: req.user.name,
      action: 'ADVANCED_SEARCH_PERFORMED',
      details: `Advanced search with filters: ${JSON.stringify(req.query)}`
    }
  });

  res.json({
    success: true,
    data: results,
    filters: req.query,
    page: parseInt(page),
    limit: parseInt(limit)
  });
});
