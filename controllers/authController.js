import bcrypt from 'bcryptjs';
import { prisma } from '../config/database.js';
import { generateToken } from '../utils/jwt.js';
import emailService from '../config/email.js';
import { asyncHandler } from '../middleware/errorHandler.js';

// Helper function to generate random password
const generateTempPassword = () => {
  return Math.random().toString(36).slice(-8) + Math.random().toString(36).slice(-8);
};

// Login
export const login = asyncHandler(async (req, res) => {
  const { email, password, role } = req.body;

  // Find user by email and role
  const user = await prisma.user.findUnique({
    where: { email },
    include: {
      studentProfile: true,
      campus: true,
      department: true
    }
  });

  if (!user) {
    return res.status(401).json({
      success: false,
      message: 'Invalid credentials'
    });
  }

  // Check if role matches
  if (user.role !== role) {
    return res.status(401).json({
      success: false,
      message: 'Role mismatch'
    });
  }

  // Check password
  const isPasswordValid = await bcrypt.compare(password, user.password);
  if (!isPasswordValid) {
    return res.status(401).json({
      success: false,
      message: 'Invalid credentials'
    });
  }

  // Check if student profile is active
  if (user.role === 'student' && user.studentProfile) {
    // You can add additional checks for student status here
    // For example, check if profile is submitted and approved
  }

  // Generate JWT token
  const token = generateToken({ userId: user.id, role: user.role });

  // Update last login (optional)
  await prisma.user.update({
    where: { id: user.id },
    data: { updatedAt: new Date() }
  });

  // Create audit log
  await prisma.auditLog.create({
    data: {
      userId: user.id,
      userName: user.name,
      action: 'LOGIN',
      details: `User logged in with role: ${user.role}`
    }
  });

  res.json({
    success: true,
    message: 'Login successful',
    data: {
      token,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        profilePicture: user.profilePicture,
        campus: user.campus,
        department: user.department,
        studentProfile: user.studentProfile
      }
    }
  });
});

// Local login for specific users
export const localLogin = asyncHandler(async (req, res) => {
  const { email, password, role } = req.body;

  // Find user by email and role
  const user = await prisma.user.findUnique({
    where: { email },
    include: {
      studentProfile: true
    }
  });

  if (!user) {
    return res.status(401).json({
      success: false,
      message: 'Invalid credentials'
    });
  }

  if (user.role !== role) {
    return res.status(401).json({
      success: false,
      message: 'Role mismatch'
    });
  }

  const isPasswordValid = await bcrypt.compare(password, user.password);
  if (!isPasswordValid) {
    return res.status(401).json({
      success: false,
      message: 'Invalid credentials'
    });
  }

  const token = generateToken({ userId: user.id, role: user.role });

  res.json({
    success: true,
    message: 'Login successful',
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role
    },
    requirePasswordChange: false
  });
});

// Verify token
export const verify = asyncHandler(async (req, res) => {
  const { token } = req.body;

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await prisma.user.findUnique({
      where: { id: decoded.userId },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        profilePicture: true
      }
    });

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'User not found'
      });
    }

    res.json({
      success: true,
      data: { user }
    });
  } catch (error) {
    res.status(401).json({
      success: false,
      message: 'Invalid token'
    });
  }
});

// Forgot password
export const forgotPassword = asyncHandler(async (req, res) => {
  const { email } = req.body;

  const user = await prisma.user.findUnique({
    where: { email }
  });

  if (!user) {
    return res.status(404).json({
      success: false,
      message: 'User not found'
    });
  }

  // Generate reset token (in production, you'd store this and set expiry)
  const resetToken = Math.random().toString(36).slice(-6).toUpperCase();

  // Send email
  const emailResult = await emailService.sendPasswordResetEmail(
    user.email,
    user.name,
    resetToken
  );

  if (!emailResult.success) {
    return res.status(500).json({
      success: false,
      message: 'Failed to send reset email'
    });
  }

  // Create audit log
  await prisma.auditLog.create({
    data: {
      userId: user.id,
      userName: user.name,
      action: 'PASSWORD_RESET_REQUEST',
      details: 'Password reset requested'
    }
  });

  res.json({
    success: true,
    message: 'Password reset email sent'
  });
});

// Change password
export const changePassword = asyncHandler(async (req, res) => {
  const { email, newPassword } = req.body;

  const user = await prisma.user.findUnique({
    where: { email }
  });

  if (!user) {
    return res.status(404).json({
      success: false,
      message: 'User not found'
    });
  }

  // Hash new password
  const hashedPassword = await bcrypt.hash(newPassword, 12);

  // Update password
  await prisma.user.update({
    where: { id: user.id },
    data: { password: hashedPassword }
  });

  // Create audit log
  await prisma.auditLog.create({
    data: {
      userId: user.id,
      userName: user.name,
      action: 'PASSWORD_CHANGED',
      details: 'Password changed successfully'
    }
  });

  res.json({
    success: true,
    message: 'Password changed successfully'
  });
});

// Send admission credentials
export const sendAdmissionCredentials = asyncHandler(async (req, res) => {
  const { email, name, tempPassword } = req.body;

  // Send email with credentials
  const emailResult = await emailService.sendAdmissionCredentialsEmail(
    email,
    name,
    tempPassword
  );

  if (!emailResult.success) {
    return res.status(500).json({
      success: false,
      message: 'Failed to send admission credentials email'
    });
  }

  res.json({
    success: true,
    message: 'Admission credentials sent successfully'
  });
});

// Add admission prospect
export const addAdmissionProspect = asyncHandler(async (req, res) => {
  const { name, email, tempPassword } = req.body;

  // Check if prospect already exists
  const existingProspect = await prisma.admissionProspect.findUnique({
    where: { email }
  });

  if (existingProspect) {
    return res.status(400).json({
      success: false,
      message: 'Admission prospect with this email already exists'
    });
  }

  // Generate student login number
  const studentLoginNumber = 'STU' + Date.now().toString().slice(-6);

  // Get a default mentor (you might want to implement proper mentor assignment logic)
  const defaultMentor = await prisma.user.findFirst({
    where: { role: 'mentor' }
  });

  if (!defaultMentor) {
    return res.status(500).json({
      success: false,
      message: 'No mentor available for assignment'
    });
  }

  // Create admission prospect
  const prospect = await prisma.admissionProspect.create({
    data: {
      name,
      email,
      mobile: '', // You might want to collect this
      parentMobile: '', // You might want to collect this
      studentLoginNumber,
      course: 'General', // Default course
      mentorId: defaultMentor.id,
      passkey: tempPassword,
      status: 'pending_verification'
    }
  });

  // Send admission credentials email
  await emailService.sendAdmissionCredentialsEmail(email, name, tempPassword);

  res.json({
    success: true,
    message: 'Admission prospect added successfully',
    data: prospect
  });
});

// Get admission prospects
export const getAdmissionProspects = asyncHandler(async (req, res) => {
  const prospects = await prisma.admissionProspect.findMany({
    include: {
      mentor: {
        select: {
          id: true,
          name: true,
          email: true
        }
      }
    },
    orderBy: { createdAt: 'desc' }
  });

  res.json({
    success: true,
    data: prospects
  });
});

// Approve admission prospect
export const approveAdmissionProspect = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { department } = req.body;

  // Get prospect
  const prospect = await prisma.admissionProspect.findUnique({
    where: { id }
  });

  if (!prospect) {
    return res.status(404).json({
      success: false,
      message: 'Admission prospect not found'
    });
  }

  // Hash the passkey as password
  const hashedPassword = await bcrypt.hash(prospect.passkey, 12);

  // Create user account
  const user = await prisma.user.create({
    data: {
      email: prospect.email,
      password: hashedPassword,
      role: 'student',
      name: prospect.name,
      departmentId: department // You might want to create/get department ID
    }
  });

  // Create student profile
  await prisma.studentProfile.create({
    data: {
      userId: user.id,
      mentorId: prospect.mentorId,
      name: prospect.name,
      email: prospect.email,
      studentLoginNumber: prospect.studentLoginNumber,
      registerNumber: 'REG' + Date.now().toString().slice(-6),
      department: department,
      year: 1,
      section: 'A',
      semester: 1,
      profileStatus: 'DRAFT',
      admissionDate: new Date().toISOString().split('T')[0],
      academicYear: new Date().getFullYear().toString(),
      programme: 'UG',
      courseBranch: prospect.course,
      modeOfAdmission: 'Management',
      mediumOfInstruction: 'English',
      // Add other required fields with defaults
      gender: '',
      dob: '',
      nationality: '',
      religion: '',
      community: '',
      communityCertNumber: '',
      bloodGroup: '',
      emisNumber: '',
      aadhaarNumber: '',
      phone: '',
      parentPhone: '',
      parentEmail: '',
      permanentAddress: '',
      communicationAddress: '',
      communicationDistrict: '',
      communicationTown: '',
      communicationVillagePanchayat: '',
      pinCode: '',
      bankAccountNumber: '',
      bankAccountHolderName: '',
      bankName: '',
      bankBranchName: '',
      bankIfscCode: '',
      fatherPhoto: '',
      motherPhoto: '',
      guardianPhoto: '',
      fatherName: '',
      motherName: '',
      guardianName: '',
      siblingName: '',
      siblingOccupation: '',
      fatherOccupation: '',
      motherOccupation: '',
      parentAnnualIncome: '',
      fatherPhone: '',
      motherPhone: '',
      markSheet: '',
      tenthInstitutionName: '',
      tenthBoard: '',
      tenthPercentage: '',
      twelfthInstitutionName: '',
      twelfthBoard: '',
      twelfthPercentage: '',
      photo: ''
    }
  });

  // Update prospect status
  await prisma.admissionProspect.update({
    where: { id },
    data: { 
      status: 'active',
      department: department
    }
  });

  // Create audit log
  await prisma.auditLog.create({
    data: {
      userId: req.user.id,
      userName: req.user.name,
      action: 'ADMISSION_APPROVED',
      details: `Approved admission for ${prospect.name} (${prospect.email})`
    }
  });

  res.json({
    success: true,
    message: 'Admission prospect approved successfully',
    data: { user }
  });
});
