import { useState, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import Header from '../components/Header';
import { sendPasswordOtp, verifyPasswordOtp, changePassword } from '../api';

const ChangePassword = ({ user, token, onLogout }) => {
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpVerified, setOtpVerified] = useState(false);
  const [searchParams] = useSearchParams();
  const [otpExpiry, setOtpExpiry] = useState(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [showOldPassword, setShowOldPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isPasswordChanged, setIsPasswordChanged] = useState(false);

  const validatePassword = (value) => {
    const minLength = value.length >= 8;
    const hasCapital = /[A-Z]/.test(value);
    const hasSpecial = /[!@#$%^&*()_+\-=[\]{};':"\\|,.<>\/?]/.test(value);
    return {
      isValid: minLength && hasCapital && hasSpecial,
      errors: [
        !minLength && 'Minimum 8 characters',
        !hasCapital && 'At least one capital letter',
        !hasSpecial && 'At least one special character'
      ].filter(Boolean)
    };
  };

  useEffect(() => {
    const queryOtp = searchParams.get('otp');
    if (queryOtp) {
      setOtp(queryOtp);
    }
  }, [searchParams]);

  const handleSendOTP = async () => {
    setError('');
    setSuccess('');
    setOtpVerified(false);

    setIsLoading(true);
    try {
      await sendPasswordOtp(token);
      setOtpSent(true);
      setOtpExpiry(new Date(Date.now() + 5 * 60 * 1000));
      setSuccess('OTP sent to your registered email.');
    } catch (err) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerifyOTP = async () => {
    setError('');
    setSuccess('');

    if (!otp) {
      setError('Please enter the OTP.');
      return;
    }

    setIsLoading(true);
    try {
      await verifyPasswordOtp(token, otp);
      setOtpVerified(true);
      setSuccess('OTP verified successfully.');
    } catch (err) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!oldPassword) {
      setError('Old password is required.');
      return;
    }

    if (oldPassword === newPassword) {
      setError('New password must be different from the old password.');
      return;
    }

    const passwordValidation = validatePassword(newPassword);
    if (!passwordValidation.isValid) {
      setError(`New password must meet requirements: ${passwordValidation.errors.join(', ')}`);
      return;
    }

    if (newPassword !== confirmPassword) {
      setError('New password and confirmation must match.');
      return;
    }

    if (!otpVerified) {
      setError('Please verify the OTP before changing your password.');
      return;
    }

    setIsLoading(true);
    try {
      await changePassword(token, {
        oldPassword,
        newPassword,
        confirmPassword
      });
      setSuccess('Your password has been updated successfully.');
      setOldPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setOtp('');
      setOtpVerified(false);
      setOtpSent(false);
      setIsPasswordChanged(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="dashboard-shell profile-view">
      <Sidebar user={user} onLogout={onLogout} />
      <div className="main-view">
        <Header />
        <div className="profile-content">
          <div className="profile-header">
            <div className="profile-avatar-large">🔒</div>
            <div className="profile-info">
              <h1>Change Password</h1>
              <span className="profile-role">Secure your account</span>
            </div>
          </div>

          {isPasswordChanged ? (
            <div className="success-container" style={{ textAlign: 'center', padding: '3rem 1rem' }}>
              <h1 style={{ color: 'var(--primary-color)', marginBottom: '1.5rem', fontSize: '2.5rem', fontWeight: 'bold' }}>
                Veggie Cart
              </h1>
              <p className="success-message" style={{ marginBottom: '2rem', fontSize: '1.2rem', color: '#10b981' }}>
                Your password has been successfully changed!
              </p>
              <Link to="/dashboard" className="main-button" style={{ display: 'inline-block', padding: '0.8rem 2rem', textDecoration: 'none', maxWidth: '250px', margin: '0 auto' }}>
                Go back to dashboard
              </Link>
            </div>
          ) : (
            <form className="form-grid" onSubmit={handleChangePassword} autoComplete="off">
              <label style={{ position: 'relative' }}>
                <span className="label-text">Old Password</span>
                <div style={{ display: 'flex', position: 'relative', width: '100%' }}>
                  <input
                    type={showOldPassword ? "text" : "password"}
                    value={oldPassword}
                    autoComplete="current-password"
                    onChange={(e) => setOldPassword(e.target.value)}
                    placeholder="Enter current password"
                    required
                  />
                  <button type="button" onClick={() => setShowOldPassword(!showOldPassword)}
                    style={{ position: 'absolute', right: '10px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', fontSize: '1rem', color: '#6b7280' }}>
                    {showOldPassword ? 'Hide' : 'Show'}
                  </button>
                </div>
              </label>

              <label style={{ position: 'relative' }}>
                <span className="label-text">New Password</span>
                <div style={{ display: 'flex', position: 'relative', width: '100%' }}>
                  <input
                    type={showNewPassword ? "text" : "password"}
                    value={newPassword}
                    autoComplete="new-password"
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="At least 8 chars, one capital, one special"
                    required
                  />
                  <button type="button" onClick={() => setShowNewPassword(!showNewPassword)}
                    style={{ position: 'absolute', right: '10px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', fontSize: '1rem', color: '#6b7280' }}>
                    {showNewPassword ? 'Hide' : 'Show'}
                  </button>
                </div>
              </label>

              <label style={{ position: 'relative' }}>
                <span className="label-text">Re-enter New Password</span>
                <div style={{ display: 'flex', position: 'relative', width: '100%' }}>
                  <input
                    type={showConfirmPassword ? "text" : "password"}
                    value={confirmPassword}
                    autoComplete="new-password"
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Confirm new password"
                    required
                  />
                  <button type="button" onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    style={{ position: 'absolute', right: '10px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', fontSize: '1rem', color: '#6b7280' }}>
                    {showConfirmPassword ? 'Hide' : 'Show'}
                  </button>
                </div>
              </label>

              <button
                type="button"
                className="secondary-button"
                onClick={handleSendOTP}
                disabled={isLoading}
              >
                {isLoading ? 'Sending OTP...' : otpSent ? 'Resend OTP' : 'Send OTP'}
              </button>

              {otpSent && (
                <div className="auth-subtitle">
                  OTP sent to your email. Expires at {otpExpiry?.toLocaleTimeString()}.
                </div>
              )}

              <label>
                <span className="label-text">OTP Verification</span>
                <input
                  type="text"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="Enter OTP"
                  maxLength="6"
                  required
                />
              </label>

              <button
                type="button"
                className="secondary-button"
                onClick={handleVerifyOTP}
                disabled={!otpSent || !otp || isLoading}
              >
                {isLoading ? 'Verifying...' : otpVerified ? 'Verified' : 'Verify OTP'}
              </button>

              {otpVerified && <div className="success-message">OTP verified. You can now change your password.</div>}

              <div className="help-text">
                Your new password must be at least 8 characters and include one capital letter and one special character.
              </div>

              {error && <div className="form-error">{error}</div>}
              {success && <div className="success-message">{success}</div>}

              <button className="main-button" type="submit" disabled={isLoading || !otpVerified}>
                Change Password
              </button>

              <div className="auth-footer quick-link">
                <span>Need help?</span>
                <Link to="/profile">Back to Profile</Link>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};

export default ChangePassword;
