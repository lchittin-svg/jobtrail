import 'dotenv/config';

const isTest = process.env.NODE_ENV === 'test';

function required(name, fallback) {
  const value = process.env[name] ?? fallback;
  if (value === undefined || value === '') {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

export const env = {
  nodeEnv: process.env.NODE_ENV ?? 'development',
  isTest,
  port: Number(process.env.PORT ?? 5000),
  // Tests never use MONGO_URI, so running them can't wipe development data.
  mongoUri: isTest
    ? (process.env.MONGO_URI_TEST ?? 'mongodb://127.0.0.1:27017/jobtrail_test')
    : required('MONGO_URI'),
  jwtSecret: required('JWT_SECRET', isTest ? 'test-secret' : undefined),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? '7d',
  clientOrigin: process.env.CLIENT_ORIGIN ?? 'http://localhost:5173',
};
