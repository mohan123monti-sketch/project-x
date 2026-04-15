import Joi from 'joi';

// Common validation schemas
const emailSchema = Joi.string().email().required();
const passwordSchema = Joi.string().min(6).required();
const nameSchema = Joi.string().min(2).max(100).required();
const idSchema = Joi.string().required();

// Auth validation schemas
export const loginSchema = Joi.object({
  email: emailSchema,
  password: passwordSchema,
  role: Joi.string().valid('student', 'mentor', 'class_advisor', 'hod', 'cluster_hod', 'vice_principal', 'principal', 'technical_director', 'admin', 'parent', 'admission_officer').required()
});

export const registerSchema = Joi.object({
  email: emailSchema,
  password: passwordSchema,
  name: nameSchema,
  role: Joi.string().valid('student', 'mentor', 'class_advisor', 'hod', 'cluster_hod', 'vice_principal', 'principal', 'technical_director', 'admin', 'parent', 'admission_officer').required()
});

export const changePasswordSchema = Joi.object({
  email: emailSchema,
  newPassword: passwordSchema
});

export const forgotPasswordSchema = Joi.object({
  email: emailSchema
});

// Student profile validation schemas
export const studentProfileSchema = Joi.object({
  name: nameSchema,
  gender: Joi.string().required(),
  dob: Joi.string().required(),
  nationality: Joi.string().required(),
  religion: Joi.string().required(),
  community: Joi.string().required(),
  communityCertNumber: Joi.string().required(),
  bloodGroup: Joi.string().required(),
  emisNumber: Joi.string().required(),
  aadhaarNumber: Joi.string().required(),
  phone: Joi.string().required(),
  email: emailSchema,
  parentPhone: Joi.string().required(),
  parentEmail: emailSchema,
  permanentAddress: Joi.string().required(),
  communicationAddress: Joi.string().required(),
  communicationDistrict: Joi.string().required(),
  communicationTown: Joi.string().required(),
  communicationVillagePanchayat: Joi.string().required(),
  pinCode: Joi.string().required(),
  bankAccountNumber: Joi.string().required(),
  bankAccountHolderName: Joi.string().required(),
  bankName: Joi.string().required(),
  bankBranchName: Joi.string().required(),
  bankIfscCode: Joi.string().required(),
  fatherName: Joi.string().required(),
  motherName: Joi.string().required(),
  guardianName: Joi.string().optional(),
  siblingName: Joi.string().optional(),
  siblingOccupation: Joi.string().optional(),
  fatherOccupation: Joi.string().required(),
  motherOccupation: Joi.string().required(),
  parentAnnualIncome: Joi.string().required(),
  fatherPhone: Joi.string().required(),
  motherPhone: Joi.string().required(),
  registerNumber: Joi.string().required(),
  admissionDate: Joi.string().required(),
  academicYear: Joi.string().required(),
  programme: Joi.string().required(),
  courseBranch: Joi.string().required(),
  department: Joi.string().required(),
  year: Joi.number().integer().min(1).max(4).required(),
  section: Joi.string().required(),
  semester: Joi.number().integer().min(1).max(8).required(),
  modeOfAdmission: Joi.string().required(),
  mediumOfInstruction: Joi.string().required(),
  tenthInstitutionName: Joi.string().required(),
  tenthBoard: Joi.string().required(),
  tenthPercentage: Joi.string().required(),
  eleventhInstitutionName: Joi.string().optional(),
  eleventhBoard: Joi.string().optional(),
  eleventhPercentage: Joi.string().optional(),
  twelfthInstitutionName: Joi.string().required(),
  twelfthBoard: Joi.string().required(),
  twelfthPercentage: Joi.string().required(),
  admissionQuota: Joi.string().valid('Government', 'Management', '').optional(),
  scholarship: Joi.string().valid('7.5 Reservation', 'Sports Quota', "Founder's Scholarship", 'None', '').optional()
});

// Leave request validation
export const leaveRequestSchema = Joi.object({
  fromDate: Joi.string().required(),
  toDate: Joi.string().required(),
  reason: Joi.string().min(10).required()
});

export const leaveActionSchema = Joi.object({
  status: Joi.string().valid('approved', 'rejected').required(),
  remarks: Joi.string().optional()
});

// OD request validation
export const odRequestSchema = Joi.object({
  dates: Joi.array().items(Joi.string()).min(1).required(),
  reason: Joi.string().min(10).required(),
  daysRequested: Joi.number().integer().min(1).required(),
  parentsInformed: Joi.boolean().required(),
  mentorId: idSchema.optional(),
  hodId: idSchema.optional()
});

export const odActionSchema = Joi.object({
  status: Joi.string().valid('approved', 'rejected').required(),
  remarks: Joi.string().optional()
});

// Class validation
export const classSchema = Joi.object({
  department: Joi.string().required(),
  year: Joi.number().integer().min(1).max(4).required(),
  section: Joi.string().required(),
  advisorId: idSchema.optional(),
  collegeId: idSchema.optional()
});

// Attendance validation
export const attendanceSchema = Joi.object({
  classId: idSchema.required(),
  date: Joi.string().required(),
  records: Joi.array().items(
    Joi.object({
      studentId: idSchema.required(),
      studentName: Joi.string().required(),
      registerNumber: Joi.string().required(),
      fnStatus: Joi.string().valid('present', 'absent', 'od').required(),
      anStatus: Joi.string().valid('present', 'absent', 'od').required()
    })
  ).required()
});

// Result upload validation
export const resultUploadSchema = Joi.object({
  studentId: idSchema.required(),
  semester: Joi.number().integer().min(1).max(8).required()
});

// Certificate validation
export const certificateSchema = Joi.object({
  title: Joi.string().required(),
  category: Joi.string().valid('Technical', 'Workshop', 'Internship', 'Hackathon', 'Sports', 'Cultural', 'OD').required(),
  issuedBy: Joi.string().required(),
  date: Joi.string().required(),
  skills: Joi.array().items(Joi.string()).required(),
  description: Joi.string().optional()
});

// Feed post validation
export const feedPostSchema = Joi.object({
  title: Joi.string().required(),
  content: Joi.string().min(10).required(),
  type: Joi.string().valid('announcement', 'achievement').required(),
  studentName: Joi.string().optional(),
  department: Joi.string().optional()
});

// Admission prospect validation
export const admissionProspectSchema = Joi.object({
  name: nameSchema,
  email: emailSchema,
  mobile: Joi.string().required(),
  parentMobile: Joi.string().required(),
  studentLoginNumber: Joi.string().required(),
  course: Joi.string().required(),
  tempPassword: passwordSchema
});

export const approveAdmissionSchema = Joi.object({
  department: Joi.string().required()
});

// Validation middleware
export const validate = (schema) => {
  return (req, res, next) => {
    const { error } = schema.validate(req.body);
    if (error) {
      return res.status(400).json({
        success: false,
        message: 'Validation error',
        error: error.details[0].message
      });
    }
    next();
  };
};

export const validateParams = (schema) => {
  return (req, res, next) => {
    const { error } = schema.validate(req.params);
    if (error) {
      return res.status(400).json({
        success: false,
        message: 'Validation error',
        error: error.details[0].message
      });
    }
    next();
  };
};

export const validateQuery = (schema) => {
  return (req, res, next) => {
    const { error } = schema.validate(req.query);
    if (error) {
      return res.status(400).json({
        success: false,
        message: 'Validation error',
        error: error.details[0].message
      });
    }
    next();
  };
};
