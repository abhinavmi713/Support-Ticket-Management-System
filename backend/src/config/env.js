const required = (name, fallback) => {
  const value = process.env[name] ?? fallback;
  if (value === undefined || value === '') {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
};

const nodeEnv = process.env.NODE_ENV || 'development';
const isProduction = nodeEnv === 'production';
const isTest = nodeEnv === 'test';

const jwtSecret = required('JWT_SECRET', isProduction ? undefined : 'dev-only-insecure-secret-change-me');
if (isProduction && jwtSecret.length < 32) {
  throw new Error('JWT_SECRET must be at least 32 characters in production');
}

// Render (and similar platforms) expose the service's public URL automatically.
const publicUrl = process.env.RENDER_EXTERNAL_URL || '';

export const env = Object.freeze({
  nodeEnv,
  isProduction,
  isTest,
  port: Number(process.env.PORT) || 5000,
  mongoUri: required('MONGODB_URI', isProduction ? undefined : 'mongodb://127.0.0.1:27017/helpdesk'),
  jwtSecret,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '1d',
  cookieName: 'helpdesk_token',
  cookieSecure: process.env.COOKIE_SECURE ? process.env.COOKIE_SECURE === 'true' : isProduction,
  clientOrigins: [process.env.CLIENT_ORIGIN || 'http://localhost:5173', publicUrl]
    .join(',')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
  appUrl: process.env.APP_URL || publicUrl || 'http://localhost:5173',
  seedDemoData: process.env.SEED_DEMO_DATA === 'true',
  admin: {
    name: process.env.ADMIN_NAME || 'System Admin',
    email: process.env.ADMIN_EMAIL,
    password: process.env.ADMIN_PASSWORD,
  },
  mail: {
    enabled: process.env.EMAIL_ENABLED !== 'false',
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT) || 587,
    secure: process.env.SMTP_SECURE === 'true',
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
    from: process.env.MAIL_FROM || 'HelpDesk <no-reply@helpdesk.local>',
  },
});
