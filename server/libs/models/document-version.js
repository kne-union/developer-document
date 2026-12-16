module.exports = ({ DataTypes, definePrimaryType }) => {
  return {
    model: {
      documentId: definePrimaryType('documentId', {
        allowNull: false,
        comment: '文档'
      }),
      versionNo: {
        type: DataTypes.INTEGER,
        allowNull: false,
        comment: '发布版本号，从 1 递增'
      },
      name: {
        type: DataTypes.STRING,
        allowNull: false,
        comment: '发布时的名称'
      },
      content: {
        type: DataTypes.TEXT,
        comment: '发布时的正文'
      },
      isPublic: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false,
        comment: '发布时是否公开'
      },
      groups: {
        type: DataTypes.JSONB,
        comment: '发布时的分组',
        defaultValue: []
      },
      searchText: {
        type: DataTypes.TEXT,
        comment: '发布时的全文检索文本'
      },
      publishedAt: {
        type: DataTypes.DATE,
        allowNull: false,
        comment: '发布时间'
      }
    },
    associate: ({ document, documentVersion }) => {
      documentVersion.belongsTo(document, {
        foreignKey: 'documentId',
        as: 'document',
        onDelete: 'CASCADE'
      });
      document.hasMany(documentVersion, {
        foreignKey: 'documentId',
        as: 'versions',
        onDelete: 'CASCADE'
      });
    },
    options: {
      comment: '文档发布快照',
      indexes: [{ unique: true, fields: ['document_id', 'version_no'] }]
    }
  };
};
