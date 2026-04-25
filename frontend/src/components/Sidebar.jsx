import { Link, useLocation } from 'react-router-dom';

const Sidebar = ({ user, onLogout }) => {
  const location = useLocation();

  const adminMenuItems = [
    { label: 'Dashboard', path: '/dashboard/manage', icon: '📊' },
    { label: 'Price Trends', path: '/dashboard/trends', icon: '📈' },
    { label: 'Recently Viewed', path: '/recently-viewed', icon: '👀' },
    { label: 'Profile', path: '/profile', icon: '👤' },
    { label: 'Change Password', path: '/change-password', icon: '🔒' },
  ];

  const userMenuItems = [
    { label: 'Dashboard', path: '/dashboard', icon: '🛍️' },
    { label: 'Recently Viewed', path: '/recently-viewed', icon: '👀' },
    { label: 'My Cart', path: '/cart', icon: '🛒' },
    { label: 'Wishlist', path: '/wishlist', icon: '❤️' },
    { label: 'Orders', path: '/orders', icon: '📦' },
    { label: 'Payments', path: '/payments', icon: '💳' },
    { label: 'Profile', path: '/profile', icon: '👤' },
    { label: 'Change Password', path: '/change-password', icon: '🔒' },
  ];

  const menuItems = user.role === 'admin' ? adminMenuItems : userMenuItems;

  return (
    <aside className="sidebar-panel">
      <div className="brand-block">
        <div className="brand-icon">🏪</div>
        <div>
          <strong>VeggieKart</strong>
        </div>
      </div>
      
      <div className="user-info">
        <div className="user-avatar">{user.name.charAt(0).toUpperCase()}</div>
        <div className="user-details">
          <span className="user-name">{user.name}</span>
          <span className="user-role">{user.role === 'admin' ? 'Manager' : 'Customer'}</span>
        </div>
      </div>

      <nav className="sidebar-links">
        {menuItems.map((item) => (
          <Link
            key={item.path}
            to={item.path}
            className={location.pathname === item.path ? 'sidebar-link active' : 'sidebar-link'}
            title={item.label}
          >
            <span className="link-icon">{item.icon}</span>
            <span className="link-text">{item.label}</span>
          </Link>
        ))}
      </nav>


      <button className="logout-button secondary-button" onClick={onLogout}>
        Logout
      </button>
    </aside>
  );
};

export default Sidebar;
