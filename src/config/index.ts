import dotenv from 'dotenv';
import { createClient } from '@supabase/supabase-js';

// Load environment variables
dotenv.config();

const config = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT || '3000', 10),
  
  // Database
  databaseUrl: process.env.DATABASE_URL,
  
  // JWT Configuration
  jwt: {
    secret: process.env.JWT_SECRET,
    expiresIn: process.env.JWT_EXPIRES_IN || '8h',
  },
  
  // Rate Limiting
  rateLimit: {
    windowMs: parseInt(process.env.RATE_LIMIT_WINDOW || '300000', 10),
    max: parseInt(process.env.RATE_LIMIT_MAX || '60', 10),
    enabled: process.env.RATE_LIMIT_ENABLED === 'true',
  },
  
  // CORS
  cors: {
    origin: process.env.FRONTEND_URL || 'http://localhost:5173',
    credentials: true,
  },
  
  // Logging
  logging: {
    level: process.env.LOG_LEVEL || 'info',
    dir: 'logs',
  },
  
  // Security
  security: {
    bcryptRounds: 12,
    maxLoginAttempts: 5,
    lockoutDuration: 15 * 60 * 1000, // 15 minutes
  },
  
  // File Upload
  upload: {
    maxSize: '10mb',
    allowedTypes: ['image/jpeg', 'image/png', 'application/pdf'],
  },
  
  // Session
  session: {
    cookieMaxAge: 24 * 60 * 60 * 1000, // 24 hours
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict' as const,
  },
  
  // Supabase
  supabase: {
    url: process.env.SUPABASE_URL,
    apiKey: process.env.SUPABASE_SERVICE_ROLE_KEY,
    storageUrl: process.env.SUPABASE_STORAGE_URL,
    storageRegion: process.env.SUPABASE_STORAGE_REGION,
  },
};

// Create Supabase client only if URL and API key are provided
let supabaseClient;
if (config.supabase.url && config.supabase.apiKey) {
  supabaseClient = createClient(config.supabase.url, config.supabase.apiKey);
} else {
  console.warn('Supabase client not initialized due to missing configuration');
}

// Validation
const requiredEnvVars = ['DATABASE_URL', 'JWT_SECRET', 'SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY', 'SUPABASE_STORAGE_URL', 'SUPABASE_STORAGE_REGION'];
const missingEnvVars = requiredEnvVars.filter(envVar => !process.env[envVar]);

if (missingEnvVars.length > 0) {
  throw new Error(`Missing required environment variables: ${missingEnvVars.join(', ')}`);
}

export { config, supabaseClient };