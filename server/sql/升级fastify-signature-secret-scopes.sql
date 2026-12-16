-- @kne/fastify-signature ≥1.0.x：签名密钥 Open API 作用域列（幂等，仅修改已有表）
-- scopes: [{ method, path }]；null / 空表示不限制，与现网「全量 open-api」一致
-- 新库由 sequelize.sync() 按模型完整建表；存量 Postgres 须本脚本或启动时 sqlPath 执行

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 't_signature_secret'
  ) THEN
    EXECUTE 'ALTER TABLE t_signature_secret ADD COLUMN IF NOT EXISTS "scopes" JSONB';
    EXECUTE 'COMMENT ON COLUMN t_signature_secret."scopes" IS ''Open API 作用域：[{ method, path }]；null/空表示不限制''';
  END IF;
END $$;