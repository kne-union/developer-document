-- 文档发布快照：线上版本号与未发布修改标记（幂等，仅修改已有表）

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 't_document'
  ) THEN
    ALTER TABLE t_document ADD COLUMN IF NOT EXISTS "latest_version_no" INTEGER;
    COMMENT ON COLUMN t_document."latest_version_no" IS '当前线上版本号，未发布过为空';

    ALTER TABLE t_document ADD COLUMN IF NOT EXISTS "has_unpublished_changes" BOOLEAN NOT NULL DEFAULT false;
    COMMENT ON COLUMN t_document."has_unpublished_changes" IS '草稿与最新已发布快照是否不一致';
  END IF;
END $$;
