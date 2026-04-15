# EduLink Backend System

A comprehensive backend system for the EduLink Educational Management System built with Node.js, Express.js, Prisma ORM, and SQLite database.

## 🚀 Features

- **Authentication & Authorization**: JWT-based authentication with role-based access control
- **User Management**: Multi-role system (Student, Mentor, HOD, Admin, etc.)
- **Student Profiles**: Complete student information management
- **Attendance System**: Class-wise attendance tracking and reporting
- **Leave Management**: Student leave requests with approval workflow
- **OD (On Duty) Management**: OD requests with document attachments
- **Result Management**: Semester result uploads and access control
- **Certificate Management**: Student certificate uploads and verification
- **Notifications**: Real-time notification system
- **Campus Feed**: Announcements and achievements
- **Email Notifications**: Automated email alerts via Gmail SMTP
- **Audit Logging**: Comprehensive activity tracking
- **File Uploads**: Secure file handling with multiple formats
- **Search**: Advanced search functionality
- **Admin Dashboard**: System statistics and management

## 🛠️ Technology Stack

- **Backend**: Node.js with Express.js
- **Database**: SQLite with Prisma ORM
- **Authentication**: JWT (JSON Web Tokens)
- **Email**: Nodemailer with Gmail SMTP
- **File Upload**: Multer
- **Validation**: Joi
- **Security**: Helmet, CORS, Rate Limiting
- **Password Hashing**: bcryptjs

## 📋 Prerequisites

- Node.js (v18 or higher)
- npm or yarn
- Gmail account with App Password (for email functionality)

## 🚀 Installation & Setup

### 1. Clone and Install Dependencies

```bash
cd backend
npm install
```

### 2. Environment Configuration

Copy the environment template and configure:

```bash
cp .env.example .env
```

Edit `.env` file with your configuration:

```env
# Server Configuration
PORT=3001
NODE_ENV=development

# Database
DATABASE_URL="file:./dev.db"

# JWT Configuration
JWT_SECRET=your-super-secret-jwt-key-change-this-in-production
JWT_EXPIRES_IN=7d

# Email Configuration (Gmail SMTP)
EMAIL_USER=your-gmail@gmail.com
EMAIL_PASS=your-app-password
EMAIL_FROM=EduLink System <your-gmail@gmail.com>

# File Upload Configuration
UPLOAD_DIR=uploads
MAX_FILE_SIZE=10485760

# Rate Limiting
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX_REQUESTS=100
```

### 3. Gmail SMTP Setup

1. Enable 2-factor authentication on your Gmail account
2. Generate an App Password:
   - Go to Google Account settings
   - Security → 2-Step Verification → App passwords
   - Generate a new app password for "Mail"
3. Use the app password in `EMAIL_PASS` field

### 4. Database Setup

```bash
# Generate Prisma client
npm run prisma:generate

# Run database migrations
npm run prisma:migrate

# (Optional) Open Prisma Studio to view database
npm run prisma:studio
```

### 5. Start the Server

```bash
# Development mode with auto-reload
npm run dev

# Production mode
npm start
```

The server will start on `http://localhost:3001`

## 📁 Project Structure

```
backend/
├── config/
│   ├── database.js          # Database connection and Prisma client
│   └── email.js            # Email service configuration
├── controllers/
│   ├── adminController.js   # Admin management functions
│   ├── attendanceController.js # Attendance management
│   ├── authController.js    # Authentication handlers
│   ├── certificateController.js # Certificate management
│   ├── dashboardController.js   # Dashboard metrics
│   ├── feedController.js    # Campus feed management
│   ├── leaveController.js   # Leave request management
│   ├── notificationController.js # Notification system
│   ├── odController.js     # OD request management
│   ├── resultController.js  # Result management
│   ├── searchController.js  # Search functionality
│   └── studentController.js # Student profile management
├── middleware/
│   ├── auth.js             # Authentication & authorization
│   ├── errorHandler.js     # Error handling middleware
│   └── upload.js           # File upload handling
├── prisma/
│   └── schema.prisma       # Database schema
├── routes/
│   ├── admin.js            # Admin routes
│   ├── attendance.js       # Attendance routes
│   ├── auth.js            # Authentication routes
│   ├── certificates.js     # Certificate routes
│   ├── dashboard.js       # Dashboard routes
│   ├── feed.js           # Feed routes
│   ├── leave.js          # Leave routes
│   ├── notifications.js   # Notification routes
│   ├── od.js            # OD routes
│   ├── results.js       # Result routes
│   ├── search.js        # Search routes
│   └── students.js     # Student routes
├── utils/
│   ├── jwt.js           # JWT utilities
│   └── validation.js    # Input validation schemas
├── uploads/             # File upload directory
├── .env                # Environment variables
├── .env.example        # Environment template
├── package.json        # Dependencies and scripts
└── server.js          # Main server file
```

## 🔐 API Endpoints

### Authentication
- `POST /api/auth/login` - User login
- `POST /api/auth/local-login` - Local login
- `POST /api/auth/forgot-password` - Forgot password
- `POST /api/auth/change-password` - Change password
- `POST /api/auth/verify` - Verify token

### Students
- `GET /api/students/me` - Get current student profile
- `PUT /api/students/me` - Update student profile
- `POST /api/students/me/submit` - Submit profile
- `GET /api/students` - Get all students (staff)
- `GET /api/students/:id` - Get specific student

### Attendance
- `GET /api/attendance/classes` - Get classes
- `POST /api/attendance/classes` - Create class
- `POST /api/attendance` - Save attendance
- `GET /api/attendance/student/me/summary` - Get student attendance

### Leave Management
- `GET /api/leaves` - Get leave requests
- `POST /api/leaves` - Create leave request
- `PUT /api/leaves/:id/approval` - Approve/reject leave

### OD Management
- `GET /api/od` - Get OD requests
- `POST /api/od` - Create OD request
- `POST /api/od/:id/upload` - Upload OD attachment
- `PUT /api/od/:id/mentor-approval` - Mentor approval

### Results
- `GET /api/results/me` - Get student results
- `POST /api/results/upload` - Upload result
- `GET /api/results/:id/download` - Download result

### Certificates
- `GET /api/certificates` - Get certificates
- `POST /api/certificates` - Upload certificate
- `PUT /api/certificates/:id/verify` - Verify certificate

### Notifications
- `GET /api/notifications` - Get notifications
- `PUT /api/notifications/:id/read` - Mark as read
- `PUT /api/notifications/read-all` - Mark all as read

### Dashboard
- `GET /api/dashboard/metrics` - Get dashboard metrics

### Feed
- `GET /api/feed` - Get campus feed
- `POST /api/feed` - Create feed post
- `DELETE /api/feed/:id` - Delete feed post

### Search
- `GET /api/search` - Search users
- `POST /api/search/advanced` - Advanced search

### Admin
- `GET /api/admin/stats` - System statistics
- `GET /api/admin/users` - Get users
- `POST /api/admin/users` - Create user
- `GET /api/admin/audit-logs` - Get audit logs

## 🧪 Testing

### Manual Testing with Postman/curl

#### Login Example
```bash
curl -X POST http://localhost:3001/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "admin@example.com",
    "password": "password123",
    "role": "admin"
  }'
```

#### Get Dashboard Metrics
```bash
curl -X GET http://localhost:3001/api/dashboard/metrics \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"
```

#### Create Leave Request
```bash
curl -X POST http://localhost:3001/api/leaves \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -d '{
    "fromDate": "2024-01-15",
    "toDate": "2024-01-16",
    "reason": "Medical emergency"
  }'
```

### Health Check
```bash
curl http://localhost:3001/api/health
```

## 🔧 Configuration

### Database
The system uses SQLite by default. The database file will be created at `./dev.db`.

### Email Service
Configure Gmail SMTP in `.env`:
- `EMAIL_USER`: Your Gmail address
- `EMAIL_PASS`: Gmail App Password (not regular password)
- `EMAIL_FROM`: From email address

### File Uploads
- Default max file size: 10MB
- Supported formats: PDF, DOC, DOCX, JPG, PNG
- Upload directory: `./uploads/`

### Security
- JWT tokens expire in 7 days
- Rate limiting: 100 requests per 15 minutes per IP
- CORS enabled for frontend domains
- Helmet.js for security headers

## 🚀 Deployment

### Production Setup

1. **Environment Variables**:
   ```env
   NODE_ENV=production
   JWT_SECRET=strong-production-secret
   DATABASE_URL="file:./production.db"
   ```

2. **Database Migration**:
   ```bash
   npm run prisma:migrate
   ```

3. **Start Production Server**:
   ```bash
   npm start
   ```

### Docker Deployment

Create `Dockerfile`:
```dockerfile
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production
COPY . .
RUN npm run prisma:generate
EXPOSE 3001
CMD ["npm", "start"]
```

## 📊 Database Schema

The system includes the following main entities:
- **Users**: Authentication and role management
- **StudentProfiles**: Complete student information
- **Classes**: Class and section management
- **Attendance**: Attendance records
- **LeaveRequests**: Leave application system
- **ODRequests**: On-duty requests
- **Results**: Semester result uploads
- **Certificates**: Student certificates
- **Notifications**: User notifications
- **FeedPosts**: Campus announcements
- **AuditLogs**: Activity tracking

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## 📝 License

This project is licensed under the MIT License.

## 🆘 Support

For issues and questions:
1. Check the logs for error messages
2. Verify environment configuration
3. Ensure database migrations are run
4. Check email service configuration

## 🔄 API Response Format

All API responses follow this format:

**Success Response**:
```json
{
  "success": true,
  "message": "Operation successful",
  "data": { ... }
}
```

**Error Response**:
```json
{
  "success": false,
  "message": "Error description",
  "error": "Detailed error message"
}
```

**Paginated Response**:
```json
{
  "success": true,
  "data": [ ... ],
  "total": 100,
  "page": 1,
  "limit": 20
}
```
