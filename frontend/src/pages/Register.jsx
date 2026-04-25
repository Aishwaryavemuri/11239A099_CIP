import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { registerUser, googleAuthUser } from '../api';
import Header from '../components/Header';
import { GoogleLogin } from '@react-oauth/google';

const Register = ({ setUser, setToken }) => {
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [role, setRole] = useState('user');
  const [otp, setOtp] = useState('');
  const [otpVerified, setOtpVerified] = useState(false);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [otpSent, setOtpSent] = useState(false);
  const [otpExpiry, setOtpExpiry] = useState(null);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isPasswordFocused, setIsPasswordFocused] = useState(false);
  const [isConfirmPasswordFocused, setIsConfirmPasswordFocused] = useState(false);
  const [success, setSuccess] = useState('');
  const [readOnlyFields, setReadOnlyFields] = useState({ phone: true });
  const [formKeys] = useState({
    username: 'reg_un_' + Math.random().toString(36).substring(2),
    email: 'reg_em_' + Math.random().toString(36).substring(2),
    phone: 'reg_ph_' + Math.random().toString(36).substring(2),
    otp: 'reg_otp_' + Math.random().toString(36).substring(2),
    password: 'reg_pw_' + Math.random().toString(36).substring(2),
    confirmPassword: 'reg_cpw_' + Math.random().toString(36).substring(2)
  });
  const navigate = useNavigate();

  const validateEmailFormat = (value) => {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
  };

  const validatePassword = (value) => {
    // 8 digits mandatory + one capital letter + special char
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

  const validatePhone = (value) => {
    // Phone number should be 10-15 digits
    return /^\d{10,15}$/.test(value.replace(/\D/g, ''));
  };

  const parseResponse = async (response) => {
    const contentType = response.headers.get('Content-Type') || '';
    if (contentType.includes('application/json')) {
      return response.json();
    }

    const text = await response.text();
    try {
      return JSON.parse(text);
    } catch {
      return { error: text || 'Unexpected server response' };
    }
  };

  const handleSendOTP = async (e) => {
    e.preventDefault();
    setError('');

    if (!email || !validateEmailFormat(email)) {
      setError('Please enter a valid email address.');
      return;
    }

    setIsLoading(true);
    try {
      const response = await fetch('/api/auth/otp/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email })
      });

      const data = await parseResponse(response);

      if (!response.ok) {
        throw new Error(data.error || `Failed to send OTP (${response.status})`);
      }

      setOtpSent(true);
      setOtpExpiry(new Date(Date.now() + 5 * 60 * 1000)); // 5 minutes
    } catch (err) {
      setError(err.message);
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

      const data = await parseResponse(response);

      if (!response.ok) {
        throw new Error(data.error || `OTP verification failed (${response.status})`);
      }

      setOtpVerified(true);
      setSuccess('Email verified successfully!');
    } catch (err) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setError('');

    if (!username) {
      setError('Username is required.');
      return;
    }
    if (!email || !validateEmailFormat(email)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (!phone || !validatePhone(phone)) {
      setError('Please enter a valid phone number (10-15 digits).');
      return;
    }
    if (!otpVerified) {
      setError('Please verify your email with the OTP before registering.');
      return;
    }



    // Validate password
    const passwordValidation = validatePassword(password);
    if (!passwordValidation.isValid) {
      setError(`Password requirements not met: ${passwordValidation.errors.join(', ')}`);
      return;
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setIsLoading(true);
    try {
      const { user, token } = await registerUser({
        name: username,
        email,
        phone,
        password,
        confirmPassword,
        role,
        otp
      });
      setUser(user);
      setToken(token);
      localStorage.setItem('cip_token', token);
      navigate('/dashboard');
    } catch (err) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogleSuccess = async (credentialResponse) => {
    setIsLoading(true);
    setError('');
    try {
      const response = await googleAuthUser({ credential: credentialResponse.credential });
      localStorage.setItem('cip_token', response.token);
      setToken(response.token);
      setUser(response.user);
      navigate(response.user.role === 'admin' ? '/admin' : '/dashboard');
    } catch (err) {
      setError(err.message || 'Google registration failed.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogleError = () => {
    setError('Google login was cancelled or failed.');
  };

  return (
    <div className="auth-page-shell">
      <Header />
      <div className="auth-box-container">
        <div className="glass-card auth-card">
          <h2>Register Your Account</h2>
          <p className="auth-subtitle">
            Fill all fields, verify your email using OTP, then click Register.
          </p>

          <div className="google-auth-wrapper">
            <GoogleLogin
              onSuccess={handleGoogleSuccess}
              onError={handleGoogleError}
              useOneTap
            />
          </div>
          <div className="divider">or register with email</div>

          <form onSubmit={handleRegister} className="form-grid" autoComplete="off">
            <input type="email" name="email" style={{ display: 'none' }} autoComplete="email" />
            <input type="password" name="password" style={{ display: 'none' }} autoComplete="new-password" />
            <label>
              <span className="label-text">Signup Name</span>
              <input
                name={formKeys.username}
                autoComplete="off"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="johnsmith"
                required
              />
            </label>

            <label>
              <span className="label-text">Signup Email</span>
              <input
                type="email"
                name={formKeys.email}
                value={email}
                autoComplete="new-password"
                spellCheck="false"
                onChange={(e) => {
                  setEmail(e.target.value);
                  setOtpSent(false);
                  setOtpVerified(false);
                }}
                placeholder="user@example.com"
                required
              />
            </label>

            <label>
              <span className="label-text">Phone Number</span>
              <input
                type="tel"
                name={formKeys.phone}
                autoComplete="new-password"
                value={phone}
                readOnly={readOnlyFields.phone}
                onFocus={() => setReadOnlyFields(prev => ({...prev, phone: false}))}
                onChange={(e) => setPhone(e.target.value.replace(/[^0-9+]/g, ''))}
                placeholder="9876543210"
                required
              />
            </label>

            <button
              type="button"
              className="secondary-button"
              onClick={handleSendOTP}
              disabled={isLoading || !email || !validateEmailFormat(email)}
            >
              {isLoading ? 'Sending OTP...' : otpSent ? 'Resend OTP' : 'Send OTP'}
            </button>

            {otpSent && (
              <div className="auth-subtitle success-message">
                OTP sent to <strong>{email}</strong>. 
                {process.env.NODE_ENV === 'development' && " [DEVELOPMENT: Check your server terminal/console for the OTP code]"}
              </div>
            )}

            <label>
              <span className="label-text">OTP for Email Verification</span>
              <input
                type="text"
                name={formKeys.otp}
                autoComplete="one-time-code"
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="000000"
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

            {otpVerified && <div className="success-message">Email verified successfully.</div>}

            <label style={{ position: 'relative' }}>
              <span className="label-text">Password</span>
              <div style={{ display: 'flex', position: 'relative', width: '100%' }}>
                <input
                  type="text"
                  className={showPassword ? "" : "masked-input"}
                  name={formKeys.password}
                  autoComplete="off"
                  spellCheck="false"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Create a strong security key"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  style={{
                    position: 'absolute', right: '10px', top: '50%', transform: 'translateY(-50%)',
                    background: 'none', border: 'none', cursor: 'pointer', fontSize: '1.1rem',
                    color: '#6b7280', padding: '0.2rem'
                  }}
                >
                  {showPassword ? '👁️' : '🔒'}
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
                  autoComplete="off"
                  spellCheck="false"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Repeat security key"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  style={{
                    position: 'absolute', right: '10px', top: '50%', transform: 'translateY(-50%)',
                    background: 'none', border: 'none', cursor: 'pointer', fontSize: '1.1rem',
                    color: '#6b7280', padding: '0.2rem'
                  }}
                >
                  {showConfirmPassword ? '👁️' : '🔒'}
                </button>
              </div>
            </label>

            <label>
              <span className="label-text">Register as</span>
              <select value={role} onChange={(e) => setRole(e.target.value)}>
                <option value="user">Customer</option>
                <option value="admin">Admin</option>
              </select>
            </label>

            <div className="help-text">
              Password must be at least 8 characters with one capital letter and one special character (!@#$%^&*).
            </div>

            {error && <div className="form-error">{error}</div>}
            {success && <div className="success-message">{success}</div>}
            <button className="main-button" type="submit" disabled={isLoading || !otpVerified}>
              {isLoading ? 'Registering...' : 'Register'}
            </button>

            <div className="auth-footer quick-link">
              <span>Already registered?</span>
              <Link to="/">Sign in</Link>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

export default Register;
