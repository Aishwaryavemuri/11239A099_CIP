const express = require('express');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const rateLimit = require('express-rate-limit');
const { db } = require('../db');
const { verifyToken } = require('../middleware/auth');
const { validatePassword, validateEmail, logSecurityEvent } = require('../middleware/security');
const { sendOTP, sendSecurityAlertEmail } = require('../utils/emailService');

const router = express.Router();
const JWT_SECRET = process.env.JWT_SECRET || 'CIP_SECRET_2026';

const failedLogins = new Map();

// OTP Rate limiter: max 3 OTP requests per 5 minutes per IP
const otpRateLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  max: 3,
  message: { error: 'Too many OTP requests. Please wait 5 minutes before trying again.' },
  standardHeaders: true,
  legacyHeaders: false,
});

const { OAuth2Client } = require('google-auth-library');

const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID || '386932037056-brmu94f56i4r5p9oel7h15es6rt8nkhp.apps.googleusercontent.com';
const googleClient = new OAuth2Client(GOOGLE_CLIENT_ID);



router.post('/register', async (req, res) => {
  const { name, email, phone, password, confirmPassword, role, otp } = req.body;

  // Validate required fields
  if (!name || !email || !phone || !password || !confirmPassword || !role || !otp) {
    logSecurityEvent('REGISTER_FAILED', { reason: 'Missing fields', email });
    return res.status(400).json({ error: 'All fields including OTP are required.' });
  }

  // Verify OTP first
  db.get('SELECT verified FROM otps WHERE email = ?', [email], (otpErr, otpRecord) => {
    if (otpErr || !otpRecord || !otpRecord.verified) {
      logSecurityEvent('REGISTER_OTP_NOT_VERIFIED', { email });
      return res.status(400).json({ error: 'Email not verified. Please verify OTP first.' });
    }

    // Validate email format
    if (!validateEmail(email)) {
      logSecurityEvent('INVALID_EMAIL', { email });
      return res.status(400).json({ error: 'Enter a valid email address.' });
    }

    // Password match check
    if (password !== confirmPassword) {
      logSecurityEvent('PASSWORD_MISMATCH', { email });
      return res.status(400).json({ error: 'Passwords do not match.' });
    }

    // Strong password validation
    const passwordValidation = validatePassword(password);
    if (!passwordValidation.isValid) {
      logSecurityEvent('WEAK_PASSWORD', { email, errors: passwordValidation.errors });
      return res.status(400).json({
        error: 'Password is too weak.',
        details: passwordValidation.errors
      });
    }

    // Check if email or username already exists
    db.get('SELECT id, name FROM users WHERE email = ? OR name = ?', [email, name], async (err, row) => {
      if (err) {
        logSecurityEvent('DB_ERROR', { operation: 'SELECT', email, name, error: err.message });
        return res.status(500).json({ error: 'Database error.' });
      }
      if (row) {
        const duplicateField = row.name === name ? 'Username' : 'Email';
        logSecurityEvent('DUPLICATE_USER', { email, name });
        return res.status(400).json({ error: `${duplicateField} already registered.` });
      }

      try {
        // Hash password with bcrypt
        const passwordHash = await bcrypt.hash(password, 10);
        const createdAt = new Date().toISOString();

        db.run(
          'INSERT INTO users (name, email, phone, passwordPlaintext, passwordHash, role, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?)',
          [name, email, phone, password, passwordHash, role, createdAt],
          function (insertErr) {
            if (insertErr) {
              logSecurityEvent('DB_ERROR', { operation: 'INSERT', email, error: insertErr.message });
              return res.status(500).json({ error: 'Unable to register user.' });
            }

            const user = { id: this.lastID, name, email, phone, role };
            const token = jwt.sign(user, JWT_SECRET, { expiresIn: '8h' });

            // Delete OTP after successful registration
            db.run('DELETE FROM otps WHERE email = ?', [email]);

            logSecurityEvent('USER_REGISTERED', { userId: user.id, email });
            res.json({ user, token });
          }
        );
      } catch (hashErr) {
        logSecurityEvent('HASH_ERROR', { email, error: hashErr.message });
        res.status(500).json({ error: 'Unable to process registration.' });
      }
    });
  });
});

router.post('/login', (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    logSecurityEvent('LOGIN_FAILED', { reason: 'Missing credentials', email });
    return res.status(400).json({ error: 'Email and password are required.' });
  }

  // Validate email format
  if (!validateEmail(email)) {
    logSecurityEvent('LOGIN_INVALID_EMAIL', { email });
    return res.status(400).json({ error: 'Invalid email format.' });
  }

  // Retrieve user from database (SQL Injection safe)
  db.get('SELECT * FROM users WHERE email = ?', [email], async (err, user) => {
    if (err) {
      logSecurityEvent('DB_ERROR', { operation: 'LOGIN_SELECT', email, error: err.message });
      return res.status(500).json({ error: 'Database error.' });
    }

    // Generic error message to prevent email enumeration attacks
    if (!user) {
      logSecurityEvent('LOGIN_FAILED', { reason: 'User not found', email });
      return res.status(401).json({ error: 'Email or password is wrong.' });
    }

    try {
      // Compare password with stored hash using bcrypt
      const valid = await bcrypt.compare(password, user.passwordHash);
      
      if (!valid) {
        logSecurityEvent('LOGIN_FAILED', { reason: 'Invalid password', userId: user.id, email });
        
        const count = (failedLogins.get(email) || 0) + 1;
        failedLogins.set(email, count);

        if (count >= 3) {
          // Fire and forget security alert email for wrong password
          sendSecurityAlertEmail(email, 'FAILED_LOGIN').catch(console.error);
          failedLogins.delete(email);
        }
        
        return res.status(401).json({ error: 'Email or password is wrong.' });
      }

      // Successful login, clear failed attempts
      failedLogins.delete(email);

      const payload = { 
        id: user.id, 
        name: user.name, 
        email: user.email, 
        role: user.role, 
        phone: user.phone 
      };
      const token = jwt.sign(payload, JWT_SECRET, { expiresIn: '8h' });
      
      const now = new Date().toISOString();
      db.run('INSERT INTO user_logs (userId, action, createdAt) VALUES (?, ?, ?)', [user.id, 'LOGIN', now]);
      
      logSecurityEvent('USER_LOGIN', { userId: user.id, email });
      res.json({ user: payload, token });
    } catch (compareErr) {
      logSecurityEvent('LOGIN_ERROR', { email, error: compareErr.message });
      res.status(500).json({ error: 'Authentication failed.' });
    }
  });
});

router.post('/google', async (req, res) => {
  const { credential } = req.body;
  
  if (!credential) {
    return res.status(400).json({ error: 'No Google credential provided.' });
  }

  let googlePayload;
  try {
    const ticket = await googleClient.verifyIdToken({
      idToken: credential,
      audience: GOOGLE_CLIENT_ID,
    });
    googlePayload = ticket.getPayload();
  } catch (error) {
    logSecurityEvent('GOOGLE_LOGIN_FAILED', { reason: 'Invalid token', error: error.message });
    return res.status(401).json({ error: 'Invalid Google token.' });
  }

  const email = googlePayload.email;
  const name = googlePayload.name;

  if (!email || !name) {
    return res.status(400).json({ error: 'Invalid Google profile info.' });
  }

  // Find user by email
  db.get('SELECT * FROM users WHERE email = ?', [email], async (err, user) => {
    if (err) return res.status(500).json({ error: 'Database error.' });

    let userId;
    let userRole = 'user';
    let userPhone = '0000000000';

    if (!user) {
      // Auto-register Google users
      const randomPassword = require('crypto').randomBytes(8).toString('hex');
      const passwordHash = await bcrypt.hash(randomPassword, 10);
      const createdAt = new Date().toISOString();
      try {
        await new Promise((resolve, reject) => {
          db.run(
            'INSERT INTO users (name, email, phone, passwordPlaintext, passwordHash, role, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?)',
            [name, email, userPhone, randomPassword, passwordHash, userRole, createdAt],
            function(err) {
              if (err) reject(err);
              else { userId = this.lastID; resolve(); }
            }
          );
        });
      } catch (insertErr) {
        return res.status(500).json({ error: 'Failed to auto-register Google user.' });
      }
    } else {
      userId = user.id;
      userRole = user.role;
      userPhone = user.phone;
    }

    const payload = { id: userId, name, email, role: userRole, phone: userPhone };
    const token = jwt.sign(payload, JWT_SECRET, { expiresIn: '8h' });

    const now = new Date().toISOString();
    db.run('INSERT INTO user_logs (userId, action, createdAt) VALUES (?, ?, ?)', [userId, 'LOGIN', now]);
    logSecurityEvent('USER_LOGIN_GOOGLE', { userId, email });

    res.json({ user: payload, token });
  });
});

router.get('/profile', verifyToken, (req, res) => {
  res.json({ user: req.user });
});

// OTP Generation and Verification
const generateOTP = () => {
  return Math.floor(100000 + Math.random() * 900000).toString(); // 6-digit OTP
};

router.post('/otp/send', otpRateLimiter, async (req, res) => {
  try {
    const { email, purpose } = req.body; // purpose: 'register' or 'reset'

    if (!email) {
      logSecurityEvent('OTP_SEND_FAILED', { reason: 'Missing email' });
      return res.status(400).json({ error: 'Email is required.' });
    }

    // Validate email format
    if (!validateEmail(email)) {
      logSecurityEvent('OTP_INVALID_EMAIL', { email });
      return res.status(400).json({ error: 'Invalid email format.' });
    }

    // Check email based on purpose
    db.get('SELECT id FROM users WHERE email = ?', [email], (err, user) => {
      if (err) {
        logSecurityEvent('DB_ERROR', { email, error: err.message });
        return res.status(500).json({ error: 'Database error.' });
      }

      // For registration: email must NOT exist
      if (!purpose || purpose === 'register') {
        if (user) {
          logSecurityEvent('OTP_EMAIL_EXISTS', { email });
          return res.status(400).json({ error: 'Email already registered.' });
        }
      }

      // For password reset: email MUST exist
      if (purpose === 'reset') {
        if (!user) {
          logSecurityEvent('OTP_EMAIL_NOT_FOUND', { email });
          return res.status(400).json({ error: 'Email not registered.' });
        }
      }

      const otp = generateOTP();
      const now = new Date().toISOString();
      const expiresAt = new Date(Date.now() + 5 * 60 * 1000).toISOString(); // 5 minutes

      // Check if OTP already exists for this email
      db.run('DELETE FROM otps WHERE email = ?', [email], (deleteErr) => {
        if (deleteErr) {
          logSecurityEvent('OTP_DB_ERROR', { email, error: deleteErr.message });
          return res.status(500).json({ error: 'Failed to send OTP.' });
        }

        // Insert new OTP
        db.run(
          'INSERT INTO otps (email, otp, createdAt, expiresAt, verified, attempts) VALUES (?, ?, ?, ?, ?, ?)',
          [email, otp, now, expiresAt, 0, 0],
          async (insertErr) => {
            if (insertErr) {
              logSecurityEvent('OTP_DB_ERROR', { email, error: insertErr.message });
              return res.status(500).json({ error: 'Failed to send OTP.' });
            }

            // Send OTP via email
            try {
              const actionUrl = purpose === 'reset'
                ? `${process.env.FRONTEND_URL || 'http://localhost:3000'}/forgot-password`
                : `${process.env.FRONTEND_URL || 'http://localhost:3000'}/register`;

              const subject = purpose === 'reset'
                ? 'CIP Project - Password Reset OTP'
                : 'CIP Project - Email Verification OTP';

              await sendOTP(email, otp, {
                subject,
                actionUrl,
                actionText: purpose === 'reset' ? 'Open password reset page' : 'Open registration page'
              });

              logSecurityEvent('OTP_SENT', { email, purpose: purpose || 'register' });

              // OTP is NEVER sent to the frontend for security
              // In development, check server console for the OTP
              if (process.env.NODE_ENV === 'development') {
                console.log(`[DEV] OTP for ${email}: ${otp}`);
              }
              res.json({
                success: true,
                message: 'OTP sent to your email. Please check your inbox.',
                devConsole: process.env.NODE_ENV === 'development'
              });
            } catch (emailError) {
              console.error('Email sending error:', emailError);
              logSecurityEvent('OTP_EMAIL_FAILED', { email, error: emailError.message });
              return res.status(500).json({ error: 'Failed to send OTP email. Please try again.' });
            }
          }
        );
      });
    });
  } catch (error) {
    console.error('OTP send route error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/otp/verify', async (req, res) => {
  const { email, otp } = req.body;

  if (!email || !otp) {
    logSecurityEvent('OTP_VERIFY_FAILED', { reason: 'Missing email or otp' });
    return res.status(400).json({ error: 'Email and OTP are required.' });
  }

  db.get('SELECT * FROM otps WHERE email = ?', [email], (err, otpRecord) => {
    if (err || !otpRecord) {
      logSecurityEvent('OTP_NOT_FOUND', { email });
      return res.status(400).json({ error: 'OTP not found or expired.' });
    }

    // Check if OTP expired
    if (new Date() > new Date(otpRecord.expiresAt)) {
      logSecurityEvent('OTP_EXPIRED', { email });
      return res.status(400).json({ error: 'OTP has expired. Please request a new one.' });
    }

    // Check attempts
    if (otpRecord.attempts >= 5) {
      logSecurityEvent('OTP_MAX_ATTEMPTS', { email });
      return res.status(400).json({ error: 'Too many attempts. Please request a new OTP.' });
    }

    // Verify OTP
    if (otpRecord.otp !== otp) {
      // Increment attempts
      db.run('UPDATE otps SET attempts = attempts + 1 WHERE email = ?', [email]);
      logSecurityEvent('OTP_WRONG', { email, attempts: otpRecord.attempts + 1 });
      return res.status(400).json({ error: 'Invalid OTP. Please try again.' });
    }

    // Mark as verified
    db.run(
      'UPDATE otps SET verified = 1 WHERE email = ?',
      [email],
      (updateErr) => {
        if (updateErr) {
          return res.status(500).json({ error: 'OTP verification failed.' });
        }

        logSecurityEvent('OTP_VERIFIED', { email });
        res.json({ success: true, message: 'OTP verified. Proceed with registration.' });
      }
    );
  });
});

router.post('/password/otp/send', verifyToken, (req, res) => {
  const email = req.user.email;

  if (!email) {
    logSecurityEvent('PASSWORD_OTP_SEND_FAILED', { reason: 'Missing email in token' });
    return res.status(400).json({ error: 'Unable to determine user email.' });
  }

  const otp = generateOTP();
  const now = new Date().toISOString();
  const expiresAt = new Date(Date.now() + 5 * 60 * 1000).toISOString();

  db.run('DELETE FROM otps WHERE email = ?', [email], (deleteErr) => {
    if (deleteErr) {
      logSecurityEvent('PASSWORD_OTP_DB_ERROR', { email, error: deleteErr.message });
      return res.status(500).json({ error: 'Failed to generate OTP.' });
    }

    db.run(
      'INSERT INTO otps (email, otp, createdAt, expiresAt, verified, attempts) VALUES (?, ?, ?, ?, ?, ?)',
      [email, otp, now, expiresAt, 0, 0],
      async (insertErr) => {
        if (insertErr) {
          logSecurityEvent('PASSWORD_OTP_DB_ERROR', { email, error: insertErr.message });
          return res.status(500).json({ error: 'Failed to generate OTP.' });
        }

        try {
          await sendOTP(email, otp, {
            subject: 'CIP Project - Password Change OTP',
            actionUrl: `${process.env.FRONTEND_URL || 'http://localhost:3000'}/change-password?otp=${otp}`,
            actionText: 'Open change password page'
          });
          logSecurityEvent('PASSWORD_OTP_SENT', { email });
          // OTP is NEVER sent to the frontend for security
          if (process.env.NODE_ENV === 'development') {
            console.log(`[DEV] Password OTP for ${email}: ${otp}`);
          }
          res.json({
            success: true,
            message: 'Password OTP sent to your registered email.'
          });
        } catch (emailError) {
          logSecurityEvent('PASSWORD_OTP_EMAIL_FAILED', { email, error: emailError.message });
          return res.status(500).json({ error: 'Failed to send password OTP email. Please try again.' });
        }
      }
    );
  });
});

router.post('/password/otp/verify', verifyToken, (req, res) => {
  const { otp } = req.body;
  const email = req.user.email;

  if (!email || !otp) {
    logSecurityEvent('PASSWORD_OTP_VERIFY_FAILED', { reason: 'Missing email or otp' });
    return res.status(400).json({ error: 'OTP is required.' });
  }

  db.get('SELECT * FROM otps WHERE email = ?', [email], (err, otpRecord) => {
    if (err || !otpRecord) {
      logSecurityEvent('PASSWORD_OTP_NOT_FOUND', { email });
      return res.status(400).json({ error: 'OTP not found or expired.' });
    }

    if (new Date() > new Date(otpRecord.expiresAt)) {
      logSecurityEvent('PASSWORD_OTP_EXPIRED', { email });
      return res.status(400).json({ error: 'OTP has expired. Please request a new one.' });
    }

    if (otpRecord.attempts >= 5) {
      logSecurityEvent('PASSWORD_OTP_MAX_ATTEMPTS', { email });
      return res.status(400).json({ error: 'Too many attempts. Please request a new OTP.' });
    }

    if (otpRecord.otp !== otp) {
      db.run('UPDATE otps SET attempts = attempts + 1 WHERE email = ?', [email]);
      logSecurityEvent('PASSWORD_OTP_WRONG', { email, attempts: otpRecord.attempts + 1 });
      return res.status(400).json({ error: 'Invalid OTP. Please try again.' });
    }

    db.run('UPDATE otps SET verified = 1 WHERE email = ?', [email], (updateErr) => {
      if (updateErr) {
        return res.status(500).json({ error: 'OTP verification failed.' });
      }

      logSecurityEvent('PASSWORD_OTP_VERIFIED', { email });
      res.json({ success: true, message: 'OTP verified. You may change your password now.' });
    });
  });
});

router.post('/change-password', verifyToken, async (req, res) => {
  const { oldPassword, newPassword, confirmPassword } = req.body;
  const email = req.user.email;
  const userId = req.user.id;

  if (!oldPassword || !newPassword || !confirmPassword) {
    logSecurityEvent('CHANGE_PASSWORD_FAILED', { reason: 'Missing password fields', userId, email });
    return res.status(400).json({ error: 'All password fields are required.' });
  }

  if (newPassword !== confirmPassword) {
    logSecurityEvent('CHANGE_PASSWORD_MISMATCH', { userId, email });
    return res.status(400).json({ error: 'New password and confirmation do not match.' });
  }

  if (oldPassword === newPassword) {
    logSecurityEvent('CHANGE_PASSWORD_SAME_AS_OLD', { userId, email });
    return res.status(400).json({ error: 'New password must be different from the old password.' });
  }

  const passwordValidation = validatePassword(newPassword);
  if (!passwordValidation.isValid) {
    logSecurityEvent('CHANGE_PASSWORD_WEAK', { userId, email, errors: passwordValidation.errors });
    return res.status(400).json({ error: 'New password does not meet requirements.', details: passwordValidation.errors });
  }

  db.get('SELECT * FROM otps WHERE email = ? AND verified = 1', [email], async (otpErr, otpRecord) => {
    if (otpErr || !otpRecord) {
      logSecurityEvent('CHANGE_PASSWORD_OTP_MISSING', { userId, email });
      return res.status(400).json({ error: 'OTP verification is required before changing password.' });
    }

    if (new Date() > new Date(otpRecord.expiresAt)) {
      logSecurityEvent('CHANGE_PASSWORD_OTP_EXPIRED', { userId, email });
      return res.status(400).json({ error: 'OTP has expired. Please request a new one.' });
    }

    db.get('SELECT * FROM users WHERE id = ?', [userId], async (userErr, user) => {
      if (userErr || !user) {
        logSecurityEvent('CHANGE_PASSWORD_USER_NOT_FOUND', { userId, email, error: userErr?.message });
        return res.status(404).json({ error: 'User not found.' });
      }

      try {
        const validOld = await bcrypt.compare(oldPassword, user.passwordHash);
        if (!validOld) {
          logSecurityEvent('CHANGE_PASSWORD_INVALID_OLD', { userId, email });
          return res.status(401).json({ error: 'Old password is incorrect.' });
        }

        const newPasswordHash = await bcrypt.hash(newPassword, 10);
        db.run('UPDATE users SET passwordPlaintext = ?, passwordHash = ? WHERE id = ?', [newPassword, newPasswordHash, userId], (updateErr) => {
          if (updateErr) {
            logSecurityEvent('CHANGE_PASSWORD_DB_ERROR', { userId, email, error: updateErr.message });
            return res.status(500).json({ error: 'Failed to change password.' });
          }

          db.run('DELETE FROM otps WHERE email = ?', [email]);
          logSecurityEvent('PASSWORD_CHANGED', { userId, email });
          res.json({ success: true, message: 'Password changed successfully.' });
        });
      } catch (hashErr) {
        logSecurityEvent('CHANGE_PASSWORD_HASH_ERROR', { userId, email, error: hashErr.message });
        res.status(500).json({ error: 'Failed to update password.' });
      }
    });
  });
});

router.post('/logout', verifyToken, (req, res) => {
  if (req.user && req.user.id) {
    const now = new Date().toISOString();
    db.run('INSERT INTO user_logs (userId, action, createdAt) VALUES (?, ?, ?)', [req.user.id, 'LOGOUT', now]);
  }
  res.json({ success: true });
});

// Password Reset without authentication (using OTP)
router.post('/reset-password', async (req, res) => {
  const { email, otp, newPassword } = req.body;

  if (!email || !otp || !newPassword) {
    logSecurityEvent('RESET_PASSWORD_FAILED', { reason: 'Missing fields', email });
    return res.status(400).json({ error: 'Email, OTP, and password are required.' });
  }

  // Validate email format
  if (!validateEmail(email)) {
    logSecurityEvent('RESET_PASSWORD_INVALID_EMAIL', { email });
    return res.status(400).json({ error: 'Invalid email format.' });
  }

  // Check if user exists
  db.get('SELECT id, passwordHash, passwordPlaintext FROM users WHERE email = ?', [email], async (userErr, user) => {
    if (userErr || !user) {
      logSecurityEvent('RESET_PASSWORD_USER_NOT_FOUND', { email });
      return res.status(400).json({ error: 'Email not registered.' });
    }

    try {
      const isSameHash = await bcrypt.compare(newPassword, user.passwordHash);
      const isSamePlain = user.passwordPlaintext && newPassword === user.passwordPlaintext;
      
      if (isSameHash || isSamePlain) {
        logSecurityEvent('RESET_PASSWORD_SAME_AS_OLD', { email });
        return res.status(400).json({ error: 'New password must be different from your current password.' });
      }
    } catch (err) {
      console.error('Password compare error:', err);
      return res.status(500).json({ error: 'Internal security check failed.' });
    }

    // ONLY continue to OTP check if password check passed
    db.get('SELECT * FROM otps WHERE email = ?', [email], (otpErr, otpRecord) => {
      if (otpErr || !otpRecord || !otpRecord.verified) {
        logSecurityEvent('RESET_PASSWORD_OTP_NOT_VERIFIED', { email });
        return res.status(400).json({ error: 'Email not verified. Please verify OTP first.' });
      }

      // Check if OTP expired
      if (new Date() > new Date(otpRecord.expiresAt)) {
        logSecurityEvent('RESET_PASSWORD_OTP_EXPIRED', { email });
        return res.status(400).json({ error: 'OTP has expired. Please request a new one.' });
      }

      // Validate password strength
      const passwordValidation = validatePassword(newPassword);
      if (!passwordValidation.isValid) {
        logSecurityEvent('RESET_PASSWORD_WEAK', { email, errors: passwordValidation.errors });
        return res.status(400).json({
          error: 'Password is too weak.',
          details: passwordValidation.errors
        });
      }

      // Hash new password and update
      bcrypt.hash(newPassword, 10, (hashErr, passwordHash) => {
        if (hashErr) {
          logSecurityEvent('RESET_PASSWORD_HASH_ERROR', { email, error: hashErr.message });
          return res.status(500).json({ error: 'Failed to process password.' });
        }

        db.run(
          'UPDATE users SET passwordPlaintext = ?, passwordHash = ? WHERE email = ?',
          [newPassword, passwordHash, email],
          (updateErr) => {
            if (updateErr) {
              logSecurityEvent('RESET_PASSWORD_DB_ERROR', { email, error: updateErr.message });
              return res.status(500).json({ error: 'Failed to reset password.' });
            }

            // Delete OTP after successful reset
            db.run('DELETE FROM otps WHERE email = ?', [email]);
            logSecurityEvent('PASSWORD_RESET', { email });
            res.json({ success: true, message: 'Password reset successfully. Please login with your new password.' });
          }
        );
      });
    });
  });
});

router.get('/forgot-password', (req, res) => {
  res.json({ message: 'Use the forgot-password page to reset your password.' });
});

module.exports = router;
