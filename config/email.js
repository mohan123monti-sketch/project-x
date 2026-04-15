import nodemailer from 'nodemailer';
import dotenv from 'dotenv';

dotenv.config();

class EmailService {
  constructor() {
    this.transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS,
      },
    });
  }

  async verifyConnection() {
    try {
      await this.transporter.verify();
      console.log('✅ Email service connected successfully');
      return true;
    } catch (error) {
      console.error('❌ Email service connection failed:', error);
      return false;
    }
  }

  async sendEmail(to, subject, htmlContent, textContent = null) {
    try {
      const mailOptions = {
        from: process.env.EMAIL_FROM,
        to: Array.isArray(to) ? to.join(', ') : to,
        subject,
        html: htmlContent,
        text: textContent,
      };

      const result = await this.transporter.sendMail(mailOptions);
      console.log('✅ Email sent successfully:', result.messageId);
      return { success: true, messageId: result.messageId };
    } catch (error) {
      console.error('❌ Failed to send email:', error);
      return { success: false, error: error.message };
    }
  }

  // Email templates
  async sendWelcomeEmail(userEmail, userName) {
    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #2563eb;">Welcome to EduLink!</h2>
        <p>Dear ${userName},</p>
        <p>Welcome to the EduLink Educational Management System. Your account has been successfully created.</p>
        <p>You can now log in to the system using your registered email address.</p>
        <p>If you have any questions, please contact the administration.</p>
        <br>
        <p>Best regards,<br>EduLink Team</p>
      </div>
    `;
    
    return this.sendEmail(userEmail, 'Welcome to EduLink', html);
  }

  async sendPasswordResetEmail(userEmail, userName, resetToken) {
    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #dc2626;">Password Reset Request</h2>
        <p>Dear ${userName},</p>
        <p>A password reset request has been made for your account.</p>
        <p>Your reset token is: <strong>${resetToken}</strong></p>
        <p>Please use this token to reset your password. The token will expire in 1 hour.</p>
        <p>If you didn't request this reset, please ignore this email.</p>
        <br>
        <p>Best regards,<br>EduLink Team</p>
      </div>
    `;
    
    return this.sendEmail(userEmail, 'Password Reset - EduLink', html);
  }

  async sendLeaveApprovalEmail(userEmail, userName, leaveStatus, remarks = '') {
    const statusColor = leaveStatus === 'approved' ? '#16a34a' : '#dc2626';
    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: ${statusColor};">Leave Request ${leaveStatus.charAt(0).toUpperCase() + leaveStatus.slice(1)}</h2>
        <p>Dear ${userName},</p>
        <p>Your leave request has been <strong>${leaveStatus}</strong>.</p>
        ${remarks ? `<p><strong>Remarks:</strong> ${remarks}</p>` : ''}
        <p>You can check the details in your EduLink dashboard.</p>
        <br>
        <p>Best regards,<br>EduLink Team</p>
      </div>
    `;
    
    return this.sendEmail(userEmail, `Leave Request ${leaveStatus.charAt(0).toUpperCase() + leaveStatus.slice(1)} - EduLink`, html);
  }

  async sendODApprovalEmail(userEmail, userName, odStatus, remarks = '') {
    const statusColor = odStatus === 'approved' ? '#16a34a' : '#dc2626';
    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: ${statusColor};">OD Request ${odStatus.charAt(0).toUpperCase() + odStatus.slice(1)}</h2>
        <p>Dear ${userName},</p>
        <p>Your On Duty (OD) request has been <strong>${odStatus}</strong>.</p>
        ${remarks ? `<p><strong>Remarks:</strong> ${remarks}</p>` : ''}
        <p>You can check the details in your EduLink dashboard.</p>
        <br>
        <p>Best regards,<br>EduLink Team</p>
      </div>
    `;
    
    return this.sendEmail(userEmail, `OD Request ${odStatus.charAt(0).toUpperCase() + odStatus.slice(1)} - EduLink`, html);
  }

  async sendAdmissionCredentialsEmail(userEmail, userName, tempPassword) {
    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #2563eb;">Admission Credentials - EduLink</h2>
        <p>Dear ${userName},</p>
        <p>Your admission to EduLink has been processed. Here are your login credentials:</p>
        <div style="background-color: #f3f4f6; padding: 15px; border-radius: 5px; margin: 20px 0;">
          <p><strong>Email:</strong> ${userEmail}</p>
          <p><strong>Temporary Password:</strong> ${tempPassword}</p>
        </div>
        <p>Please log in and change your password immediately for security reasons.</p>
        <p>If you have any questions, please contact the administration.</p>
        <br>
        <p>Best regards,<br>EduLink Team</p>
      </div>
    `;
    
    return this.sendEmail(userEmail, 'Your EduLink Admission Credentials', html);
  }
}

export default new EmailService();
