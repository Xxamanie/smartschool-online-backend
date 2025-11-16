import express from 'express';
import dotenv from 'dotenv';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import morgan from 'morgan';
import connectDB from './config/db.js';

// Import routes
import mainRoutes from './routes/main.js';
import dataRoutes from './routes/data.js';
import actionRoutes from './routes/actions.js';

// Load environment variables
dotenv.config();

// Connect to MongoDB
connectDB();

const app = express();

// Middleware
app.use(cors({
  origin: process.env.FRONTEND_URL || '*',
  credentials: true
}));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(helmet());
app.use(compression());

if (process.env.NODE_ENV === 'production') {
  app.use(morgan('combined'));
} else {
  app.use(morgan('dev'));
}

// ✅ API Routes
app.use('/api', mainRoutes);
app.use('/api/data', dataRoutes);
app.use('/api/actions', actionRoutes);

// ✅ Bootstrap route for frontend connectivity check
app.get('/api/bootstrap', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Smart School backend connected successfully ✅',
    environment: process.env.NODE_ENV || 'development',
  });
});

// Root route for quick health check
app.get('/', (req, res) => {
  res.send('Smart School Express API is running...');
});

// Global error handler (optional)
app.use((err, req, res, next) => {
  console.error('❌ Server Error:', err.stack);
  res.status(500).json({ success: false, message: 'Internal Server Error' });
});

// Start server
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`🚀 Server is running on port ${PORT}`);
});
