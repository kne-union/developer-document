const test = require('node:test');
const assert = require('node:assert/strict');
const { sameSnapshot } = require('../libs/utils/document-version');

test('sameSnapshot treats null content as empty and ignores group order', () => {
  const draft = {
    name: '指南',
    content: null,
    isPublic: 1,
    groups: [{ code: 'b' }, { code: 'a' }]
  };
  const snapshot = {
    name: '指南',
    content: '',
    isPublic: true,
    groups: [{ code: 'a', name: 'A' }, { code: 'b' }]
  };
  assert.equal(sameSnapshot(draft, snapshot), true);
});

test('sameSnapshot detects name, visibility and group code changes', () => {
  const snapshot = { name: '指南', content: '正文', isPublic: false, groups: [{ code: 'a' }] };
  assert.equal(sameSnapshot({ ...snapshot, name: '新指南' }, snapshot), false);
  assert.equal(sameSnapshot({ ...snapshot, isPublic: true }, snapshot), false);
  assert.equal(sameSnapshot({ ...snapshot, groups: [{ code: 'b' }] }, snapshot), false);
  assert.equal(sameSnapshot(snapshot, null), false);
});

test('reader query keeps only the latest published snapshot', async () => {
  const { Sequelize, Op, where, col, DataTypes } = require('sequelize');
  const sequelize = new Sequelize({ dialect: 'sqlite', storage: ':memory:', logging: false });
  const Document = sequelize.define(
    'document',
    {
      name: DataTypes.STRING,
      latestVersionNo: DataTypes.INTEGER,
      status: DataTypes.STRING
    },
    { tableName: 't_document', underscored: true }
  );
  const Version = sequelize.define(
    'documentVersion',
    {
      documentId: DataTypes.INTEGER,
      versionNo: DataTypes.INTEGER,
      name: DataTypes.STRING,
      content: DataTypes.TEXT,
      isPublic: DataTypes.BOOLEAN
    },
    { tableName: 't_document_version', underscored: true }
  );
  Document.hasMany(Version, { foreignKey: 'documentId', as: 'versions' });
  await sequelize.sync();
  const doc = await Document.create({ name: '草稿标题', status: 'published', latestVersionNo: 1 });
  await Version.create({ documentId: doc.id, versionNo: 1, name: '已发布标题', content: '旧正文', isPublic: true });
  await Version.create({ documentId: doc.id, versionNo: 2, name: '未上线标题', content: '新正文', isPublic: true });

  const rows = await Document.findAll({
    where: { status: 'published', latestVersionNo: { [Op.not]: null } },
    subQuery: false,
    include: [
      {
        model: Version,
        as: 'versions',
        required: true,
        where: {
          [Op.and]: [where(col('versions.version_no'), Op.eq, col('document.latest_version_no'))],
          isPublic: true
        }
      }
    ]
  });

  assert.equal(rows.length, 1);
  assert.equal(rows[0].versions.length, 1);
  assert.equal(rows[0].versions[0].name, '已发布标题');
  await sequelize.close();
});
