import { Link } from 'react-router-dom';

const NotFound = () => (
  <div className="page-shell">
    <div className="glass-card auth-card">
      <h1>Page not found</h1>
      <p className="page-note">The page you requested does not exist yet.</p>
      <Link className="main-button" to="/">Return to login</Link>
    </div>
  </div>
);

export default NotFound;
