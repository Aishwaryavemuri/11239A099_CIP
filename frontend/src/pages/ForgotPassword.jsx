import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Header from '../components/Header';

const ForgotPassword = () => {
  const [step, setStep] = useState('email'); // 'email', 'otp', 'password'
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isPasswordFocused, setIsPasswordFocused] = useState(false);
  const [isConfirmPasswordFocused, setIsConfirmPasswordFocused] = useState(false);
  const [otpExpiry, setOtpExpiry] = useState(null);
  const [formKeys] = useState({
    email: 'k_' + Math.random().toString(36).substring(2, 7),
    otp: 'o_' + Math.random().toString(36).substring(2, 7),
    password: 'p_' + Math.random().toString(36).substring(2, 7),
    confirmPassword: 'c_' + Math.random().toString(36).substring(2, 7)
  });
  const [isPasswordMasked, setIsPasswordMasked] = useState(true);
  const [isConfirmPasswordMasked, setIsConfirmPasswordMasked] = useState(true);
  const navigate = useNavigate();

  const validateEmailFormat = (value) => {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
  };

  const validatePassword = (value) => {
    const minLength = value.length >= 8;
    const hasCapital = /[A-Z]/.test(value);
    const hasSpecial = /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(value);
    return {
      isValid: minLength && hasCapital && hasSpecial,
      errors: [
        !minLength && 'At least 8 characters required',
        !hasCapital && 'At least one capital letter required',
        !hasSpecial && 'At least one special character required'
      ].filter(Boolean)
    };
  };



  const handleSendOTP = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!validateEmailFormat(email)) {
      setError('Please enter a valid email address.');
      return;
    }

    setIsLoading(true);
    try {
      const response = await fetch('/api/auth/otp/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, purpose: 'reset' })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to send OTP');
      }

      setSuccess('OTP sent to your email. Check your inbox.');
      setOtpExpiry(new Date(Date.now() + 5 * 60 * 1000));
      setStep('otp');
    } catch (err) {
      console.error('Send OTP error:', err);
      setError(err.message || 'An error occurred while sending OTP');
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerifyOTP = async (e) => {
    e.preventDefault();
    setError('');

    if (!otp) {
      setError('Please enter the OTP.');
      return;
    }

    setIsLoading(true);
    try {
      const response = await fetch('/api/auth/otp/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, otp })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'OTP verification failed');
      }

      setSuccess('OTP verified successfully! Now set your new password.');
      setStep('password');
    } catch (err) {
      console.error('OTP verification error:', err);
      setError(err.message || 'An error occurred during OTP verification');
    } finally {
      setIsLoading(false);
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    setError('');

    if (!newPassword) {
      setError('Please enter a new password.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    const passwordValidation = validatePassword(newPassword);
    if (!passwordValidation.isValid) {
      setError(`Password requirements not met: ${passwordValidation.errors.join(', ')}`);
      return;
    }



    setIsLoading(true);
    try {
      const response = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, otp, newPassword })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Password reset failed');
      }

      setSuccess('Password reset successfully! Redirecting to login...');
      setTimeout(() => navigate('/'), 2000);
    } catch (err) {
      console.error('Password reset error:', err);
      setError(err.message || 'An error occurred during password reset');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="auth-page-shell">
      <Header />
      <div className="auth-box-container">
        <div className="glass-card auth-card">
          <div style={{ position: 'absolute', top: -1000, left: -1000, opacity: 0, pointerEvents: 'none' }}>
            <input type="text" name="user_login" tabIndex="-1" />
            <input type="email" name="e-mail" tabIndex="-1" />
            <input type="password" name="password" tabIndex="-1" />
            <input type="password" name="new-password" tabIndex="-1" />
            <input type="password" name="confirm-password" tabIndex="-1" />
          </div>

          <h2>Reset Your Password</h2>

          {step === 'email' && (
            <>
              <p className="auth-subtitle">Enter your email to receive a password reset OTP.</p>
              <form onSubmit={handleSendOTP} className="form-grid">
                <label>
                  <span className="label-text">Recovery Access ID</span>
                  <input
                    type="email"
                    name={formKeys.email}
                    value={email}
                    autoComplete="new-password"
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="your@example.com"
                    required
                  />
                </label>
                {error && <div className="form-error">{error}</div>}
                {success && <div className="success-message">{success}</div>}
                <button className="main-button" type="submit" disabled={isLoading}>
                  {isLoading ? 'Sending OTP...' : 'Send OTP'}
                </button>
              </form>
            </>
          )}

          {step === 'otp' && (
            <>
              <p className="auth-subtitle">Enter the OTP sent to <strong>{email}</strong></p>
              <div className="auth-subtitle">Expires at {otpExpiry?.toLocaleTimeString()}</div>
              <form onSubmit={handleVerifyOTP} className="form-grid">
                <label>
                  <span className="label-text">Verify Transaction Code</span>
                  <input
                    type="text"
                    name={formKeys.otp}
                    value={otp}
                    autoComplete="off"
                    onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="000000"
                    maxLength="6"
                    required
                  />
                </label>
                {error && <div className="form-error">{error}</div>}
                {success && <div className="success-message">{success}</div>}
                <button className="main-button" type="submit" disabled={isLoading}>
                  {isLoading ? 'Verifying...' : 'Verify OTP'}
                </button>
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => setStep('email')}
                  disabled={isLoading}
                >
                  Back to Email
                </button>
              </form>
            </>
          )}

          {step === 'password' && (
            <>
              <p className="auth-subtitle">Set your new password</p>
              <form onSubmit={handleResetPassword} className="form-grid">
                <label style={{ position: 'relative' }}>
                  <span className="label-text">New Password</span>
                  <div style={{ display: 'flex', position: 'relative', width: '100%' }}>
                    <input
                      type="text"
                      className={showNewPassword ? "" : "masked-input"}
                      name={formKeys.password}
                      value={newPassword}
                      autoComplete="off"
                      spellCheck="false"
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Enter a new security key"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPassword(!showNewPassword)}
                      style={{
                        position: 'absolute', right: '10px', top: '50%', transform: 'translateY(-50%)',
                        background: 'none', border: 'none', cursor: 'pointer', fontSize: '1rem',
                        color: '#6b7280', padding: '0.2rem'
                      }}
                    >
                      {showNewPassword ? '👁️' : '🔒'}
                    </button>
                  </div>
                </label>

                <label style={{ position: 'relative' }}>
                  <span className="label-text">Confirm Password</span>
                  <div style={{ display: 'flex', position: 'relative', width: '100%' }}>
                    <input
                      type="text"
                      className={showConfirmPassword ? "" : "masked-input"}
                      name={formKeys.confirmPassword}
                      value={confirmPassword}
                      autoComplete="off"
                      spellCheck="false"
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Confirm security key"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                      style={{
                        position: 'absolute', right: '10px', top: '50%', transform: 'translateY(-50%)',
                        background: 'none', border: 'none', cursor: 'pointer', fontSize: '1rem',
                        color: '#6b7280', padding: '0.2rem'
                      }}
                    >
                      {showConfirmPassword ? '👁️' : '🔒'}
                    </button>
                  </div>
                </label>



                {error && <div className="form-error">{error}</div>}
                {success && <div className="success-message">{success}</div>}

                <button className="main-button" type="submit" disabled={isLoading}>
                  {isLoading ? 'Resetting...' : 'Reset Password'}
                </button>

                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => {
                    setStep('email');
                    setEmail('');
                    setOtp('');
                    setNewPassword('');
                    setConfirmPassword('');
                    setError('');
                    setSuccess('');
                  }}
                  disabled={isLoading}
                >
                  Cancel
                </button>
              </form>
            </>
          )}

          <div className="auth-footer">
            <span>Remember your password?</span>
            <Link to="/">Sign in instead</Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ForgotPassword;
