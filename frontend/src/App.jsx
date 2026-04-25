import { useState, useEffect } from 'react';
import { Routes, Route, Navigate, useNavigate } from 'react-router-dom';
import Login from './pages/Login';
import Register from './pages/Register';
import ForgotPassword from './pages/ForgotPassword';
import Dashboard from './pages/Dashboard';
import UserDashboard from './pages/UserDashboard';
import Profile from './pages/Profile';
import ChangePassword from './pages/ChangePassword';
import Cart from './pages/Cart';
import Wishlist from './pages/Wishlist';
import Orders from './pages/Orders';
import Payments from './pages/Payments';
import RecentlyViewed from './pages/RecentlyViewed';
import ProductDetails from './pages/ProductDetails';
import NotFound from './pages/NotFound';
import { getProfile, logoutUser } from './api';

function App() {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(localStorage.getItem('cip_token'));
  const navigate = useNavigate();

  const handleLogout = async () => {
    if (token) {
      try {
        await logoutUser(token);
      } catch (err) {
        console.error('Logout failed:', err);
      }
    }
    localStorage.removeItem('cip_token');
    setUser(null);
    setToken(null);
    if (user?.id) {
      localStorage.removeItem(`cart_${user.id}`);
      localStorage.removeItem(`wishlist_${user.id}`);
      localStorage.removeItem(`recentlyViewed_${user.id}`);
    }
    navigate('/');
  };

  useEffect(() => {
    if (token) {
      getProfile(token)
        .then((data) => {
          setUser(data.user);
        })
        .catch(() => {
          setUser(null);
          setToken(null);
          localStorage.removeItem('cip_token');
        });
    }
  }, [token]);

  // 15 Minute Auto-Logout due to Inactivity
  useEffect(() => {
    let timeoutId;

    const resetTimer = () => {
      clearTimeout(timeoutId);
      if (token && user) {
        // 5 minutes = 5 * 60 * 1000 = 300000 milliseconds
        timeoutId = setTimeout(() => {
          alert('You have been logged out due to 5 minutes of inactivity for security purposes.');
          handleLogout();
        }, 300000);
      }
    };

    if (token && user) {
      window.addEventListener('mousemove', resetTimer);
      window.addEventListener('mousedown', resetTimer);
      window.addEventListener('keypress', resetTimer);
      window.addEventListener('touchmove', resetTimer);
      window.addEventListener('scroll', resetTimer, true);
      
      resetTimer(); // Start timer immediately upon login
    }

    return () => {
      clearTimeout(timeoutId);
      window.removeEventListener('mousemove', resetTimer);
      window.removeEventListener('mousedown', resetTimer);
      window.removeEventListener('keypress', resetTimer);
      window.removeEventListener('touchmove', resetTimer);
      window.removeEventListener('scroll', resetTimer, true);
    };
  }, [token, user]);

  return (
    <Routes>
      <Route path="/" element={<Login setUser={setUser} setToken={setToken} />} />
      <Route path="/register" element={<Register setUser={setUser} setToken={setToken} />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route
        path="/dashboard/*"
        element={
          token && user ? (
            user.role === 'admin' ? (
              <Dashboard token={token} user={user} onLogout={handleLogout} />
            ) : (
              <UserDashboard token={token} user={user} onLogout={handleLogout} />
            )
          ) : (
            <Navigate to="/" />
          )
        }
      />
      <Route
        path="/product/:id"
        element={token && user ? <ProductDetails token={token} user={user} /> : <Navigate to="/" />}
      />
      <Route
        path="/profile"
        element={token && user ? <Profile user={user} onLogout={handleLogout} token={token} /> : <Navigate to="/" />}
      />
      <Route
        path="/change-password"
        element={token && user ? <ChangePassword user={user} token={token} onLogout={handleLogout} /> : <Navigate to="/" />}
      />
      <Route
        path="/cart"
        element={token && user ? <Cart user={user} onLogout={handleLogout} /> : <Navigate to="/" />}
      />
      <Route
        path="/wishlist"
        element={token && user ? <Wishlist user={user} onLogout={handleLogout} /> : <Navigate to="/" />}
      />
      <Route
        path="/orders"
        element={token && user ? <Orders user={user} onLogout={handleLogout} /> : <Navigate to="/" />}
      />
      <Route
        path="/payments"
        element={token && user ? <Payments user={user} onLogout={handleLogout} /> : <Navigate to="/" />}
      />
      <Route
        path="/recently-viewed"
        element={token && user ? <RecentlyViewed user={user} onLogout={handleLogout} /> : <Navigate to="/" />}
      />
      <Route
        path="/product/:id"
        element={token && user ? <ProductDetails token={token} user={user} onLogout={handleLogout} /> : <Navigate to="/" />}
      />
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}

export default App;

