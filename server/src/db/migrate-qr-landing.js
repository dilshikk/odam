import pool from './pool.js';
import { migrateQrLanding } from './migrations/qrLanding.js';

// Usage: npm run db:migrate:qr
try {
  await migrateQrLanding(pool);
  console.log('✓ QR landing tables are ready (qr_landing_config, qr_feedback)');
  await pool.end();
  process.exit(0);
} catch (error) {
  console.error('QR landing migration failed:', error);
  process.exit(1);
}
