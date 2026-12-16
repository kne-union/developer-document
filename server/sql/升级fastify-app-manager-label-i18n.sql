-- @kne/fastify-app-manager >=0.1.30 应用多语言名称（幂等；新表靠 sync）
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 't_app_manager_app'
  ) THEN
    ALTER TABLE t_app_manager_app
      ADD COLUMN IF NOT EXISTS label_i18n JSONB;
    COMMENT ON COLUMN t_app_manager_app.label_i18n IS '应用中心配置的多语言应用名';
  END IF;
END $$;
