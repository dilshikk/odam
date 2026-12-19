import { DEFAULT_CONTENT, DEFAULT_PLATFORMS } from '../../lib/qrLanding.js';

/**
 * Idempotent migration for the QR landing page.
 * Runs on server start (see src/index.js) and via `npm run db:migrate:qr`.
 *
 * qr_landing_config — single-row table (id = 1) with page content, review platforms,
 *                     gating rules and the encrypted Telegram bot token.
 * qr_feedback       — internal (negative) reviews intercepted by the gating logic.
 */
export async function migrateQrLanding(pool) {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS qr_landing_config (
      id INT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
      content JSONB NOT NULL DEFAULT '{}'::jsonb,
      platforms JSONB NOT NULL DEFAULT '[]'::jsonb,
      gating_enabled BOOLEAN NOT NULL DEFAULT TRUE,
      rating_threshold INT NOT NULL DEFAULT 3 CHECK (rating_threshold BETWEEN 1 AND 4),
      telegram_bot_token_enc TEXT,
      telegram_chat_id VARCHAR(100),
      updated_by INT,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await pool.query(
    `INSERT INTO qr_landing_config (id, content, platforms)
     VALUES (1, $1, $2)
     ON CONFLICT (id) DO NOTHING`,
    [JSON.stringify(DEFAULT_CONTENT), JSON.stringify(DEFAULT_PLATFORMS)]
  );

  await pool.query(`
    CREATE TABLE IF NOT EXISTS qr_feedback (
      id SERIAL PRIMARY KEY,
      platform VARCHAR(50) NOT NULL,
      platform_name VARCHAR(100),
      rating INT NOT NULL CHECK (rating BETWEEN 1 AND 5),
      comment TEXT NOT NULL,
      contact VARCHAR(255),
      table_ref VARCHAR(50),
      telegram_status VARCHAR(20) NOT NULL DEFAULT 'pending',
      telegram_error TEXT,
      status VARCHAR(20) NOT NULL DEFAULT 'new',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await pool.query('CREATE INDEX IF NOT EXISTS idx_qr_feedback_created_at ON qr_feedback (created_at DESC)');
  await pool.query('CREATE INDEX IF NOT EXISTS idx_qr_feedback_status ON qr_feedback (status)');
}
