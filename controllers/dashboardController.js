import { prisma } from '../config/database.js';
import { asyncHandler } from '../middleware/errorHandler.js';

// Get role-aware ERP dashboard metrics
export const getMetrics = asyncHandler(async (req, res) => {
  const userRole = req.user.role;
  let metrics = {};

  // Common metrics
  const unreadNotifications = await prisma.notification.count({
    where: {
      userId: req.user.id,
      read: false
    }
  });

  const recentNotifications = await prisma.notification.findMany({
    where: {
      userId: req.user.id
    },
    orderBy: { createdAt: 'desc' },
    take: 5,
    select: {
      id: true,
      message: true,
      type: true,
      createdAt: true
    }
  });

  metrics.unreadNotifications = unreadNotifications;
  metrics.recentNotifications = recentNotifications;

  // Role-specific metrics
  switch (userRole) {
    case 'student':
      const studentProfile = await prisma.studentProfile.findUnique({
        where: { userId: req.user.id }
      });

      if (studentProfile) {
        // Profile completion
        const requiredFields = [
          'name', 'gender', 'dob', 'nationality', 'religion', 'community',
          'bloodGroup', 'emisNumber', 'aadhaarNumber', 'phone', 'email',
          'parentPhone', 'parentEmail', 'permanentAddress', 'communicationAddress',
          'pinCode', 'bankAccountNumber', 'bankAccountHolderName', 'bankName',
          'bankBranchName', 'bankIfscCode', 'fatherName', 'motherName',
          'fatherOccupation', 'motherOccupation', 'parentAnnualIncome',
          'registerNumber', 'department', 'year', 'section', 'semester',
          'tenthInstitutionName', 'tenthBoard', 'tenthPercentage',
          'twelfthInstitutionName', 'twelfthBoard', 'twelfthPercentage'
        ];

        const filledFields = requiredFields.filter(field => 
          studentProfile[field] && studentProfile[field].trim() !== ''
        ).length;

        metrics.profileCompletionPct = Math.round((filledFields / requiredFields.length) * 100);

        // Pending requests
        metrics.pendingLeaves = await prisma.leaveRequest.count({
          where: {
            studentId: studentProfile.id,
            status: { in: ['pending_mentor', 'pending_hod'] }
          }
        });

        metrics.pendingODs = await prisma.oDRequest.count({
          where: {
            studentId: studentProfile.id,
            status: { in: ['pending', 'approved'] }
          }
        });

        // Today's attendance
        const today = new Date().toISOString().split('T')[0];
        const attendanceRecord = await prisma.attendanceRecord.findFirst({
          where: {
            date: today
          }
        });

        if (attendanceRecord) {
          const records = JSON.parse(attendanceRecord.records);
          const studentRecord = records.find(r => 
            r.registerNumber === studentProfile.registerNumber
          );
          
          if (studentRecord) {
            const totalSessions = 2; // FN + AN
            const presentSessions = [
              studentRecord.fnStatus === 'present',
              studentRecord.anStatus === 'present'
            ].filter(Boolean).length;
            
            metrics.todayAttendancePct = Math.round((presentSessions / totalSessions) * 100);
          }
        }
      }
      break;

    case 'mentor':
    case 'class_advisor':
      // Students assigned
      metrics.totalStudents = await prisma.studentProfile.count({
        where: { mentorId: req.user.id }
      });

      // Pending approvals
      metrics.pendingLeaves = await prisma.leaveRequest.count({
        where: {
          student: { mentorId: req.user.id },
          status: 'pending_mentor'
        }
      });

      metrics.pendingODs = await prisma.oDRequest.count({
        where: {
          student: { mentorId: req.user.id },
          mentorApproval: 'pending'
        }
      });

      metrics.profileCompletionPct = 0; // Not applicable for mentors
      break;

    case 'hod':
    case 'cluster_hod':
      // Department students
      metrics.totalStudents = await prisma.studentProfile.count({
        where: { department: req.user.department?.name }
      });

      // Pending HOD approvals
      metrics.pendingLeaves = await prisma.leaveRequest.count({
        where: {
          student: { department: req.user.department?.name },
          status: 'pending_hod'
        }
      });

      metrics.pendingODs = await prisma.oDRequest.count({
        where: {
          student: { department: req.user.department?.name },
          mentorApproval: 'approved',
          hodApproval: 'pending'
        }
      });

      // Pending quota/scholarship requests
      metrics.pendingQuotaRequests = await prisma.studentProfile.count({
        where: {
          department: req.user.department?.name,
          quotaEditRequested: true
        }
      });

      metrics.pendingScholarshipRequests = await prisma.studentProfile.count({
        where: {
          department: req.user.department?.name,
          scholarshipEditRequested: true
        }
      });
      break;

    case 'admin':
    case 'principal':
    case 'vice_principal':
    case 'technical_director':
      // Total students
      metrics.totalStudents = await prisma.studentProfile.count();

      // Pending admissions
      metrics.pendingAdmissions = await prisma.admissionProspect.count({
        where: { status: { in: ['pending_verification', 'pending_admin_approval'] } }
      });

      // Pending quota/scholarship requests
      metrics.pendingQuotaRequests = await prisma.studentProfile.count({
        where: { quotaEditRequested: true }
      });

      metrics.pendingScholarshipRequests = await prisma.studentProfile.count({
        where: { scholarshipEditRequested: true }
      });

      // Pending leaves/ODs (all)
      metrics.pendingLeaves = await prisma.leaveRequest.count({
        where: { status: { in: ['pending_mentor', 'pending_hod'] } }
      });

      metrics.pendingODs = await prisma.oDRequest.count({
        where: { status: { in: ['pending', 'approved'] } }
      });
      break;

    case 'parent':
      // Get child's metrics
      if (req.user.childStudentId) {
        const childProfile = await prisma.studentProfile.findUnique({
          where: { id: req.user.childStudentId }
        });

        if (childProfile) {
          metrics.totalStudents = 1; // Only their child
          
          // Child's pending requests
          metrics.pendingLeaves = await prisma.leaveRequest.count({
            where: {
              studentId: childProfile.id,
              status: { in: ['pending_mentor', 'pending_hod'] }
            }
          });

          metrics.pendingODs = await prisma.oDRequest.count({
            where: {
              studentId: childProfile.id,
              status: { in: ['pending', 'approved'] }
            }
          });
        }
      }
      break;
  }

  res.json({
    success: true,
    data: metrics
  });
});
