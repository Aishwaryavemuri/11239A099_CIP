import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { loginUser, googleAuthUser } from '../api';
import Header from '../components/Header';
import { useGoogleLogin, GoogleLogin } from '@react-oauth/google';

const Login = ({ setUser, setToken }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [isPasswordFocused, setIsPasswordFocused] = useState(false);
  const [formKeys] = useState({
    email: 'login_em_' + Math.random().toString(36).substring(2),
    password: 'login_pw_' + Math.random().toString(36).substring(2)
  });
  const navigate = useNavigate();

  const submitForm = async (e) => {
    e.preventDefault();
    setError('');

    setIsLoading(true);
    try {
      const { user, token } = await loginUser({ email, password });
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
      setError(err.message || 'Google login failed.');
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
          <h2>Welcome Back</h2>
          <p className="auth-subtitle">Sign in to your account to continue exploring.</p>
          <div className="google-auth-wrapper">
            <GoogleLogin
              onSuccess={handleGoogleSuccess}
              onError={handleGoogleError}
              useOneTap
            />
          </div>
          <div className="divider">or sign in with email</div>
          <form onSubmit={submitForm} className="form-grid" autoComplete="off">
            <input type="email" name="email" style={{ display: 'none' }} autoComplete="email" />
            <input type="password" name="password" style={{ display: 'none' }} autoComplete="current-password" />
            <input type="text" name="fakeusernameremembered" style={{ display: 'none' }} />
            <label>
              <span className="label-text">Access ID</span>
              <input
                type="email"
                name={formKeys.email}
                value={email}
                autoComplete="new-password"
                spellCheck="false"
                onChange={(e) => setEmail(e.target.value)}
                placeholder="user@example.com"
                required
              />
            </label>
            <label style={{ position: 'relative' }}>
              <span className="label-text">Password</span>
              <div style={{ display: 'flex', position: 'relative', width: '100%' }}>
                <input
                  type="text"
                  className={showPassword ? "" : "masked-input"}
                  name={formKeys.password}
                  value={password}
                  autoComplete="off"
                  spellCheck="false"
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your security key"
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
            <div className="help-text">
              <Link to="/forgot-password">Forgot password? Reset here</Link>
            </div>
            {error && <div className="form-error">{error}</div>}
            <button className="main-button" type="submit" disabled={isLoading}>
              {isLoading ? 'Signing in...' : 'Sign In'}
            </button>
          </form>
          <div className="auth-footer">
            <span>New here?</span>
            <Link to="/register">Create account</Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Login;
