const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });
const http = require('http');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const compression = require('compression');
const jwt = require('jsonwebtoken');
const { Server } = require('socket.io');

const { connectDB } = require('./config/db');
const { requestLogger } = require('./config/logger');
const { errorHandler, notFound } = require('./middleware/errorHandler');
const { uploadDir } = require('./middleware/upload');
const { setSocketIO } = require('./services/notificationService');
const { User, sequelize } = require('./models');
const authRoutes = require('./routes/authRoutes');
const userRoutes = require('./routes/userRoutes');
const trainerRoutes = require('./routes/trainerRoutes');
const ownerRoutes = require('./routes/ownerRoutes');
const adminRoutes = require('./routes/adminRoutes');
const productRoutes = require('./routes/productRoutes');
const orderRoutes = require('./routes/orderRoutes');
const dashboardRoutes = require('./routes/dashboardRoutes');
const notificationRoutes = require('./routes/notificationRoutes');
const paymentRoutes = require('./routes/paymentRoutes');

const publicRoutes = require('./routes/publicRoutes');

/** Parse EXTRA_CORS_ORIGINS=http://a:1,http://b:2 */
function extraAllowedOrigins() {
  const raw = process.env.EXTRA_CORS_ORIGINS;
  if (!raw) return new Set();
  return new Set(
    raw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
  );
}

/** True for typical private LAN hostnames (dev phones / other PCs on same network). */
function isPrivateLanOrigin(origin) {
  try {
    const { hostname } = new URL(origin);
    if (hostname === 'localhost' || hostname === '127.0.0.1') return true;
    if (/^10\./.test(hostname)) return true;
    if (/^192\.168\./.test(hostname)) return true;
    const m = /^172\.(\d+)\./.exec(hostname);
    if (m) {
      const n = Number(m[1]);
      if (n >= 16 && n <= 31) return true;
    }
    return false;
  } catch {
    return false;
  }
}

/** Origins allowed for API + Socket (localhost, LAN in dev, env lists). */
function isAllowedOrigin(origin) {
  if (!origin) return true;
  const explicit = new Set([process.env.CLIENT_URL, process.env.FRONTEND_URL].filter(Boolean));
  if (explicit.has(origin)) return true;
  if (extraAllowedOrigins().has(origin)) return true;
  if (process.env.NODE_ENV === 'production') return false;
  if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin)) return true;
  return isPrivateLanOrigin(origin);
}

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: (origin, cb) => {
      cb(null, isAllowedOrigin(origin));
    },
    methods: ['GET', 'POST'],
    credentials: true,
  },
});

setSocketIO(io);

io.use(async (socket, next) => {
  try {
    const token = socket.handshake.auth?.token;
    if (!token) return next(new Error('Unauthorized'));
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findByPk(payload.sub);
    if (!user || !user.isActive) return next(new Error('Unauthorized'));
    socket.join(`user:${String(user.id)}`);
    next();
  } catch {
    next(new Error('Unauthorized'));
  }
});

io.on('connection', () => {
  /* real-time channel established */
});

app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(
  cors({
    origin(origin, callback) {
      if (isAllowedOrigin(origin)) return callback(null, true);
      callback(new Error(`Not allowed by CORS: ${origin || 'unknown'}`));
    },
    credentials: true,
  })
);
app.use(compression());
app.use(express.json({ limit: '1mb' }));
app.use(requestLogger());
app.use('/uploads', express.static(uploadDir));

app.get('/api/health', (req, res) => {
  res.json({
    ok: true,
    service: 'Ultimate Fit Zone API',
    ts: new Date().toISOString(),
    database: 'sqlite',
    storage: sequelize?.options?.storage || 'configured',
  });
});
app.use('/api/public', publicRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/trainers', trainerRoutes);
app.use('/api/owners', ownerRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/products', productRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/payments', paymentRoutes);

app.use(notFound);
app.use(errorHandler);

const PORT = process.env.PORT || 5000;

const HOST = process.env.HOST || '0.0.0.0';

connectDB()
  .then(() => {
    server.listen(PORT, HOST, () => {
      console.log(`Ultimate Fit Zone API listening on http://${HOST}:${PORT}`);
    });
  })
  .catch((err) => {
    console.error('Failed to connect to SQLite', err);
    process.exit(1);
  });
module.exports = { app, server, io };
