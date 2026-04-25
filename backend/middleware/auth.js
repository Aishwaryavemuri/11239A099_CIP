const jwt = require('jsonwebtoken');
const JWT_SECRET = process.env.JWT_SECRET || 'CIP_SECRET_2026';

const verifyToken = (req, res, next) => {
  const authHeader = req.headers.authorization || req.headers.Authorization;
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) return res.status(401).json({ error: 'Token required.' });

  jwt.verify(token, JWT_SECRET, (err, decoded) => {
    if (err) return res.status(403).json({ error: 'Invalid token.' });
    
    // Check if user still exists in DB (fix for deleted users still logged in)
    const { db } = require('../db');
    db.get('SELECT id, name, email, role, phone FROM users WHERE id = ?', [decoded.id], (dbErr, user) => {
      if (dbErr || !user) {
        return res.status(401).json({ error: 'User no longer exists. Please login again.' });
      }
      req.user = user;
      next();
    });
  });
};

module.exports = { verifyToken };
