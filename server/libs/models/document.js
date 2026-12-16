module.exports = ({ DataTypes, options }) => {
  return {
    model: {
      name: {
        type: DataTypes.STRING,
        comment: '名称',
        allowNull: false
      },
      content: {
        type: DataTypes.TEXT,
        comment: '正文',
        allowNull: true
      },
      status: {
        type: DataTypes.ENUM('draft', 'published'),
        defaultValue: 'published',
        comment: '状态'
      },
      isPublic: {
        type: DataTypes.BOOLEAN,
        defaultValue: false,
        comment: '是否公开'
      },
      groups: {
        type: DataTypes.JSONB,
        comment: '分组列表',
        defaultValue: []
      },
      searchText: {
        type: DataTypes.TEXT,
        comment: '全文检索文本'
      },
      latestVersionNo: {
        type: DataTypes.INTEGER,
        allowNull: true,
        comment: '当前线上版本号，未发布过为空'
      },
      hasUnpublishedChanges: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false,
        comment: '草稿与最新已发布快照是否不一致'
      }
    },
    associate: ({ document }) => {
      document.belongsTo(options.getUserModel(), {
        foreignKey: 'createdUserId',
        as: 'createdUser',
        comment: '创建人',
        allowNull: false
      });
    },
    options: {
      comment: '文档'
    }
  };
};
