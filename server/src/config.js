const { NODE_ENV = 'development', PORT = 5000, MONGO_URI, JWT_SECRET, TRUST_PROXY = '0' } = process.env;

// Fail at startup, not on the first request.
if (!MONGO_URI && NODE_ENV !== 'test') throw new Error('MONGO_URI is required');
if (!JWT_SECRET || JWT_SECRET.length < 32) throw new Error('JWT_SECRET must be at least 32 characters');

export const config = {
  port: Number(PORT),
  mongoUri: MONGO_URI,
  jwtSecret: JWT_SECRET,
  isProd: NODE_ENV === 'production',
  isTest: NODE_ENV === 'test',
  trustProxy: Number(TRUST_PROXY),
  // Set COOKIE_SECURE=false only to try a production build over plain http.
  cookieSecure: process.env.COOKIE_SECURE ? process.env.COOKIE_SECURE === 'true' : NODE_ENV === 'production',
};
