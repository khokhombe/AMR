import nodemailer from "nodemailer";
import { config } from "@/config/index";

// Configure transporter based on environment
const createTransporter = () => {
  if (config.env === "production") {
    // Use production email service
    return nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: parseInt(process.env.SMTP_PORT || "587", 10),
      secure: process.env.SMTP_SECURE === "true",
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASSWORD,
      },
    });
  }

  // Use test email service for development
  return nodemailer.createTestAccount().then((testAccount) =>
    nodemailer.createTransport({
      host: "smtp.ethereal.email",
      port: 587,
      secure: false,
      auth: {
        user: testAccount.user,
        pass: testAccount.pass,
      },
    }),
  );
};

export const emailService = {
  transporter: null as any,

  /**
   * Initialize email service
   */
  async initialize() {
    try {
      this.transporter = await createTransporter();
      console.log("Email service initialized");
    } catch (error) {
      console.error("Failed to initialize email service:", error);
    }
  },

  /**
   * Send payment confirmation email
   */
  async sendPaymentConfirmation(
    email: string,
    payload: {
      phoneNumber: string;
      amount: number;
      reference: string;
      transactionId: string;
    },
  ) {
    const html = `
      <h2>Payment Confirmation</h2>
      <p>Your payment has been confirmed:</p>
      <ul>
        <li><strong>Phone Number:</strong> ${payload.phoneNumber}</li>
        <li><strong>Amount:</strong> MWK ${payload.amount.toLocaleString()}</li>
        <li><strong>Reference:</strong> ${payload.reference}</li>
        <li><strong>Transaction ID:</strong> ${payload.transactionId}</li>
      </ul>
      <p>If you did not initiate this payment, please contact support immediately.</p>
    `;

    return this.send({
      to: email,
      subject: "Payment Confirmation",
      html,
    });
  },

  /**
   * Send batch processing notification
   */
  async sendBatchNotification(
    email: string,
    payload: {
      batchName: string;
      totalCount: number;
      successCount: number;
      failureCount: number;
      status: string;
    },
  ) {
    const html = `
      <h2>Batch Processing Complete</h2>
      <p>Batch <strong>${payload.batchName}</strong> has completed processing:</p>
      <ul>
        <li><strong>Total Items:</strong> ${payload.totalCount}</li>
        <li><strong>Successful:</strong> ${payload.successCount}</li>
        <li><strong>Failed:</strong> ${payload.failureCount}</li>
        <li><strong>Status:</strong> ${payload.status}</li>
      </ul>
      <p>Please log in to the system to view detailed results.</p>
    `;

    return this.send({
      to: email,
      subject: `Batch Processing: ${payload.batchName}`,
      html,
    });
  },

  /**
   * Send reconciliation alert
   */
  async sendReconciliationAlert(
    email: string,
    payload: {
      batchName: string;
      discrepancies: number;
      totalAmount: number;
    },
  ) {
    const html = `
      <h2>Reconciliation Alert</h2>
      <p>Discrepancies detected in batch <strong>${payload.batchName}</strong>:</p>
      <ul>
        <li><strong>Number of Discrepancies:</strong> ${payload.discrepancies}</li>
        <li><strong>Total Amount Affected:</strong> MWK ${payload.totalAmount.toLocaleString()}</li>
      </ul>
      <p>Please review and resolve these discrepancies as soon as possible.</p>
    `;

    return this.send({
      to: email,
      subject: `Reconciliation Alert: ${payload.batchName}`,
      html,
    });
  },

  /**
   * Send user account creation email
   */
  async sendAccountCreated(
    email: string,
    payload: {
      firstName: string;
      tempPassword: string;
      loginUrl: string;
      role: string;
    },
  ) {
    const html = `
      <h2>Welcome to Mobile Money Reconciliation</h2>
      <p>Hi ${payload.firstName},</p>
      <p>Your account has been created. Here are your login details:</p>
      <ul>
        <li><strong>Email:</strong> ${email}</li>
        <li><strong>Temporary Password:</strong> ${payload.tempPassword}</li>
        <li><strong>Role:</strong> ${payload.role}</li>
      </ul>
      <p><a href="${payload.loginUrl}">Click here to log in</a></p>
      <p><strong>Please change your password immediately after first login.</strong></p>
    `;

    return this.send({
      to: email,
      subject: "Welcome to Mobile Money Reconciliation",
      html,
    });
  },

  /**
   * Send password reset email
   */
  async sendPasswordReset(
    email: string,
    payload: {
      tempPassword: string;
      resetLink: string;
    },
  ) {
    const html = `
      <h2>Password Reset</h2>
      <p>Your password has been reset. Here is your temporary password:</p>
      <p><strong>${payload.tempPassword}</strong></p>
      <p><a href="${payload.resetLink}">Click here to reset your password</a></p>
      <p>If you did not request this, please contact your administrator.</p>
    `;

    return this.send({
      to: email,
      subject: "Password Reset Request",
      html,
    });
  },

  /**
   * Send OTP email for 2FA
   */
  async sendOTPEmail(
    email: string,
    payload: {
      otp: string;
      expiryMinutes: number;
    },
  ) {
    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 20px; text-align: center; color: white; border-radius: 8px 8px 0 0;">
          <h1 style="margin: 0; font-size: 28px;">🔐 Verification Code</h1>
        </div>
        
        <div style="padding: 30px; background: #f9fafb; border: 1px solid #e5e7eb;">
          <p style="color: #374151; font-size: 16px; margin: 0 0 20px 0;">
            Hello,
          </p>
          
          <p style="color: #6b7280; font-size: 14px; line-height: 1.6; margin: 0 0 30px 0;">
            You requested a verification code to secure your Mobile Money Reconciliation account. 
            This code will expire in <strong>${payload.expiryMinutes} minutes</strong>.
          </p>
          
          <div style="background: white; border: 2px solid #667eea; padding: 20px; border-radius: 8px; text-align: center; margin: 30px 0;">
            <div style="font-size: 36px; letter-spacing: 8px; font-weight: bold; color: #667eea; font-family: 'Courier New', monospace;">
              ${payload.otp}
            </div>
          </div>
          
          <p style="color: #6b7280; font-size: 14px; margin: 20px 0;">
            <strong>Security Tips:</strong>
          </p>
          <ul style="color: #6b7280; font-size: 14px; margin: 0 0 30px 20px;">
            <li>Never share this code with anyone</li>
            <li>Our staff will never ask for this code</li>
            <li>If you didn't request this, ignore this email</li>
          </ul>
          
          <div style="border-top: 1px solid #e5e7eb; padding-top: 20px; margin-top: 30px;">
            <p style="color: #9ca3af; font-size: 12px; margin: 0;">
              This is an automated message. Please do not reply to this email.
            </p>
            <p style="color: #9ca3af; font-size: 12px; margin: 5px 0 0 0;">
              © 2024 Mobile Money Reconciliation. All rights reserved.
            </p>
          </div>
        </div>
      </div>
    `;

    return this.send({
      to: email,
      subject: `Your Verification Code: ${payload.otp}`,
      html,
    });
  },

  /**
   * Send invoice email
   */
  async sendInvoiceEmail(
    email: string,
    payload: {
      invoiceNumber: string;
      amount: number;
      dueDate: string;
      organizationName: string;
    },
  ) {
    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 20px; text-align: center; color: white; border-radius: 8px 8px 0 0;">
          <h1 style="margin: 0; font-size: 28px;">📄 Invoice</h1>
        </div>
        
        <div style="padding: 30px; background: #f9fafb; border: 1px solid #e5e7eb;">
          <p style="color: #374151; font-size: 16px; margin: 0 0 20px 0;">
            Hello,
          </p>
          
          <p style="color: #6b7280; font-size: 14px; line-height: 1.6; margin: 0 0 30px 0;">
            Your invoice for <strong>${payload.organizationName}</strong> is ready.
          </p>
          
          <table style="width: 100%; margin: 20px 0; border-collapse: collapse;">
            <tr style="background: white;">
              <td style="padding: 12px; border: 1px solid #e5e7eb; color: #6b7280; font-weight: bold;">Invoice Number:</td>
              <td style="padding: 12px; border: 1px solid #e5e7eb; color: #374151;">${payload.invoiceNumber}</td>
            </tr>
            <tr>
              <td style="padding: 12px; border: 1px solid #e5e7eb; color: #6b7280; font-weight: bold;">Amount:</td>
              <td style="padding: 12px; border: 1px solid #e5e7eb; color: #374151; font-size: 18px; font-weight: bold;">MWK ${payload.amount.toLocaleString()}</td>
            </tr>
            <tr style="background: white;">
              <td style="padding: 12px; border: 1px solid #e5e7eb; color: #6b7280; font-weight: bold;">Due Date:</td>
              <td style="padding: 12px; border: 1px solid #e5e7eb; color: #374151;">${new Date(payload.dueDate).toLocaleDateString()}</td>
            </tr>
          </table>
          
          <div style="text-align: center; margin: 30px 0;">
            <a href="${process.env.APP_URL || "http://localhost:5173"}/billing" style="display: inline-block; padding: 12px 30px; background: #667eea; color: white; text-decoration: none; border-radius: 6px; font-weight: bold;">
              View Invoice
            </a>
          </div>
          
          <div style="border-top: 1px solid #e5e7eb; padding-top: 20px; margin-top: 30px;">
            <p style="color: #9ca3af; font-size: 12px; margin: 0;">
              This is an automated message. Please do not reply to this email.
            </p>
            <p style="color: #9ca3af; font-size: 12px; margin: 5px 0 0 0;">
              © 2024 Mobile Money Reconciliation. All rights reserved.
            </p>
          </div>
        </div>
      </div>
    `;

    return this.send({
      to: email,
      subject: `Invoice ${payload.invoiceNumber} from ${payload.organizationName}`,
      html,
    });
  },

  /**
   * Send 2FA disabled alert
   */
  async send2FADisabledAlert(
    email: string,
    payload: {
      timestamp: Date;
      ipAddress?: string;
    },
  ) {
    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <div style="background: linear-gradient(135deg, #f59e0b 0%, #d97706 100%); padding: 20px; text-align: center; color: white; border-radius: 8px 8px 0 0;">
          <h1 style="margin: 0; font-size: 28px;">⚠️ Two-Factor Authentication Disabled</h1>
        </div>
        
        <div style="padding: 30px; background: #fffbeb; border: 1px solid #fde68a;">
          <p style="color: #78350f; font-size: 14px; line-height: 1.6; margin: 0 0 20px 0;">
            Two-factor authentication has been disabled on your account.
          </p>
          
          <p style="color: #78350f; font-size: 14px; line-height: 1.6; margin: 0 0 20px 0;">
            <strong>Details:</strong><br>
            Time: ${payload.timestamp.toLocaleString()}<br>
            ${payload.ipAddress ? `IP Address: ${payload.ipAddress}<br>` : ""}
          </p>
          
          <p style="color: #78350f; font-size: 14px; line-height: 1.6; margin: 0 0 20px 0;">
            If this wasn't you, please change your password immediately and re-enable 2FA.
          </p>
          
          <div style="border-top: 1px solid #fde68a; padding-top: 20px; margin-top: 30px;">
            <p style="color: #9ca3af; font-size: 12px; margin: 0;">
              © 2024 Mobile Money Reconciliation. All rights reserved.
            </p>
          </div>
        </div>
      </div>
    `;

    return this.send({
      to: email,
      subject: "Two-Factor Authentication Disabled",
      html,
    });
  },

  /**
   * Generic send email function
   */
  async send(options: {
    to: string;
    subject: string;
    html: string;
    cc?: string;
    bcc?: string;
  }) {
    if (!this.transporter) {
      console.warn("Email service not initialized, skipping send");
      return;
    }

    try {
      const result = await this.transporter.sendMail({
        from: process.env.EMAIL_FROM || "noreply@mmr.mw",
        ...options,
      });

      console.log(`Email sent to ${options.to}: ${result.messageId}`);
      return result;
    } catch (error) {
      console.error(`Failed to send email to ${options.to}:`, error);
      throw error;
    }
  },
};
