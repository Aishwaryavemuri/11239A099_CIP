require('dotenv').config();
const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const path = require('path');
const { init } = require('./db');
const authRoutes = require('./routes/auth');
const productRoutes = require('./routes/products');
const orderRoutes = require('./routes/orders');
const {
  helmetConfig,
  globalLimiter,
  authLimiter,
  apiLimiter,
  sanitizeRequestBody,
  xssProtection,
  validateEnv,
  logSecurityEvent,
} = require('./middleware/security');

const app = express();
const PORT = process.env.PORT || 4000;

// Validate environment variables
validateEnv();

// SECURITY MIDDLEWARE - Applied in order of importance
app.use(helmetConfig); // Set security HTTP headers
app.use(xssProtection); // XSS prevention headers
app.use(globalLimiter); // Rate limiting for all requests

// CORS configuration - Restrict origins in production
app.use(cors({
  origin: process.env.NODE_ENV === 'production' 
    ? ['https://yourdomain.com'] 
    : (origin, callback) => {
        // In development, allow all origins including localhost, IP addresses, and ngrok tunnels
        if (!origin || process.env.NODE_ENV !== 'production') {
          callback(null, true);
        } else {
          callback(new Error('Not allowed by CORS'));
        }
      },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-CSRF-Token'],
}));

app.use(bodyParser.json({ limit: '10mb' })); // Limit payload size
app.use(bodyParser.urlencoded({ extended: true, limit: '10mb' }));
app.use(sanitizeRequestBody); // Sanitize all inputs

app.use('/api/auth', authLimiter, authRoutes); // Strong rate limiting on auth
app.use('/api/products', apiLimiter, productRoutes); // API rate limiting
app.use('/api/orders', apiLimiter, orderRoutes); // Orders API with rate limiting

app.get('/api/status', (req, res) => {
  res.json({ status: 'OK', timestamp: new Date().toISOString() });
});

// Security event logging middleware
app.use((err, req, res, next) => {
  if (err) {
    logSecurityEvent('ERROR', {
      method: req.method,
      path: req.path,
      ip: req.ip,
      error: err.message,
    });
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.use(express.static(path.join(__dirname, '..', 'frontend', 'dist')));
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'frontend', 'dist', 'index.html'));
});

init();

app.listen(PORT, '0.0.0.0', () => {
  const os = require('os');
  const networkInterfaces = os.networkInterfaces();
  let localIp = 'localhost';
  
  Object.keys(networkInterfaces).forEach((ifname) => {
    networkInterfaces[ifname].forEach((iface) => {
      if (iface.family === 'IPv4' && !iface.internal) {
        localIp = iface.address;
      }
    });
  });

  console.log(`🔒 Backend API running securely on:`);
  console.log(`   - Local:   http://localhost:${PORT}`);
  console.log(`   - Network: http://${localIp}:${PORT}`);
  console.log(`📊 Environment: ${process.env.NODE_ENV || 'development'}`);
});
