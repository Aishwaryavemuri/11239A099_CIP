const nodemailer = require('nodemailer');

const hasEmailConfig = Boolean(
  process.env.EMAIL_HOST &&
  process.env.EMAIL_PORT &&
  process.env.EMAIL_USER &&
  process.env.EMAIL_PASS &&
  process.env.EMAIL_FROM
);

let transporter = null;
if (hasEmailConfig) {
  transporter = nodemailer.createTransport({
    host: process.env.EMAIL_HOST,
    port: Number(process.env.EMAIL_PORT),
    secure: process.env.EMAIL_SECURE === 'true',
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS
    }
  });
}

const sendOTP = async (email, otp, options = {}) => {
  const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:3000';
  const hasValidConfig = Boolean(
    process.env.EMAIL_HOST &&
    process.env.EMAIL_PORT &&
    process.env.EMAIL_USER &&
    process.env.EMAIL_PASS &&
    process.env.EMAIL_FROM
  );

  console.log(`Attempting to send OTP to ${email}, hasValidConfig: ${hasValidConfig}`);

  if (!hasValidConfig) {
    console.log(`🔐 OTP for ${email}: ${otp} (development fallback)`);
    return true;
  }

  const mailOptions = {
    from: process.env.EMAIL_FROM || 'noreply@cip-project.com',
    to: email,
    subject: options.subject || 'CIP Project - OTP Verification',
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #333;">${options.subject || 'OTP Verification'}</h2>
        <p>Hello,</p>
        <p>Your OTP code is:</p>
        <div style="background-color: #f4f4f4; padding: 20px; text-align: center; font-size: 24px; font-weight: bold; letter-spacing: 5px;">
          ${otp}
        </div>
        <p>This OTP will expire in 10 minutes.</p>
        ${options.actionUrl ? `
          <p>
            <a href="${options.actionUrl}" style="display: inline-block; padding: 12px 20px; background-color: #0070f3; color: white; text-decoration: none; border-radius: 6px;">
              ${options.actionText || 'Open verification page'}
            </a>
          </p>
        ` : ''}
        <p>If you didn’t request this, please ignore this email.</p>
        <p>Best regards,<br/>CIP Project Team</p>
      </div>
    `
  };

  if (!transporter) {
    throw new Error('Email transporter not configured');
  }

  try {
    await transporter.sendMail(mailOptions);
    console.log(`📧 OTP email sent to ${email}`);
    return true;
  } catch (error) {
    console.error('Failed to send OTP email:', error);
    throw new Error('Failed to send OTP email');
  }
};

const sendSecurityAlertEmail = async (email, alertType, metadata = {}) => {
  const hasValidConfig = Boolean(
    process.env.EMAIL_HOST &&
    process.env.EMAIL_PORT &&
    process.env.EMAIL_USER &&
    process.env.EMAIL_PASS &&
    process.env.EMAIL_FROM
  );

  if (!hasValidConfig) {
    console.log(`⚠️ Security Alert for ${email}: ${alertType} - ${JSON.stringify(metadata)} (development fallback)`);
    return true;
  }

  let subject = 'Security Alert Dectected';
  let bodyContent = '<p>A security event was detected on your account.</p>';

  if (alertType === 'FAILED_LOGIN') {
    subject = '⚠️ Security Alert: Failed Login Attempt';
    bodyContent = `
      <p>We noticed a failed login attempt to your account.</p>
      <p><strong>Time:</strong> ${new Date().toUTCString()}</p>
      <p>If this was you, you can safely ignore this email.</p>
      <p style="color: red; font-weight: bold;">If you did not attempt to log in, someone may be trying to access your account. We recommend changing your password immediately.</p>
    `;
  }

  const mailOptions = {
    from: process.env.EMAIL_FROM || 'noreply@cip-project.com',
    to: email,
    subject: subject,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #e0e0e0; padding: 20px; border-top: 4px solid #ff3333;">
        <h2 style="color: #ff3333;">${subject}</h2>
        <p>Hello,</p>
        ${bodyContent}
        <p>Best regards,<br/>CIP Project Security Team</p>
      </div>
    `
  };

  if (!transporter) throw new Error('Email transporter not configured');

  try {
    await transporter.sendMail(mailOptions);
    console.log(`📧 Security alert email sent to ${email}`);
    return true;
  } catch (error) {
    console.error('Failed to send security alert email:', error);
    throw new Error('Failed to send security alert email');
  }
};

module.exports = { sendOTP, sendSecurityAlertEmail };