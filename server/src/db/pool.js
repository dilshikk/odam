import pkg from 'pg';
const { Pool } = pkg;
import dotenv from 'dotenv';

dotenv.config();

const pool = new Pool({
  user: process.env.DB_USER || 'postgres',
  host: process.env.DB_HOST || 'localhost',
  database: process.env.DB_NAME || 'mado_db',
  password: process.env.DB_PASSWORD || 'password',
  port: process.env.DB_PORT || 5432,
  // Close idle connections before PostgreSQL or the network drops them silently,
  // which is what caused "Connection terminated unexpectedly" on the next query.
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 10_000,
  keepAlive: true,
});

// An idle client that dies emits 'error' on the pool; without a listener Node crashes the process.
pool.on('error', (error) => {
  console.error('PostgreSQL idle client error:', error.message);
});

const CONNECTION_ERRORS = ['Connection terminated', 'ECONNRESET', 'ECONNREFUSED', 'EPIPE'];

function isConnectionError(error) {
  const text = `${error?.message ?? ''} ${error?.code ?? ''}`;
  return CONNECTION_ERRORS.some((marker) => text.includes(marker));
}

// Retry read-only queries once on a dropped connection: the pool hands out a fresh one.
// Writes are never retried, so a review or order can never be saved twice.
const originalQuery = pool.query.bind(pool);
pool.query = async (text, ...rest) => {
  try {
    return await originalQuery(text, ...rest);
  } catch (error) {
    const isRead = typeof text === 'string' && /^\s*select\b/i.test(text);
    if (!isRead || !isConnectionError(error)) throw error;
    console.warn('PostgreSQL connection dropped, retrying read query once');
    return await originalQuery(text, ...rest);
  }
};

export default pool;
