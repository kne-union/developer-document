import goAdminDetail from '@components/Shared/goAdminDetail';

const getColumns = ({ navigate, formatMessage }) => {
  return [
    {
      name: 'id',
      title: 'ID',
      width: 80
    },
    {
      name: 'name',
      title: formatMessage({ id: 'common.name' }),
      renderType: 'main',
      primary: true,
      hover: true,
      onClick: ({ colItem }) => {
        goAdminDetail(navigate, colItem);
      },
      getValueOf: item => item.name || null
    },
    {
      name: 'status',
      title: formatMessage({ id: 'common.status' }),
      renderType: 'tag',
      getValueOf: item => {
        if (item.status === 'published') {
          return { type: 'success', text: formatMessage({ id: 'common.published' }) };
        }
        if (item.status === 'draft') {
          return { type: 'warning', text: formatMessage({ id: 'common.draft' }) };
        }
        return { type: 'default', text: formatMessage({ id: 'common.unknown' }) };
      }
    },
    {
      name: 'isPublic',
      title: formatMessage({ id: 'common.isPublic' }),
      renderType: 'tag',
      getValueOf: item => (item.isPublic ? { type: 'success', text: formatMessage({ id: 'common.public' }) } : { type: 'default', text: formatMessage({ id: 'common.private' }) })
    },
    {
      name: 'groups',
      title: formatMessage({ id: 'adminDocument.getColumns.folder' }),
      renderType: 'tag',
      getValueOf: item => {
        const groups = item.groups || [];
        if (groups.length === 0) {
          return null;
        }
        if (groups.length === 1) {
          return { type: 'default', text: groups[0].name };
        }
        return { type: 'default', text: `${groups[0].name} +${groups.length - 1}` };
      }
    },
    {
      name: 'latestVersionNo',
      title: formatMessage({ id: 'adminDocument.getColumns.publishedVersion' }),
      getValueOf: item => (item.latestVersionNo ? formatMessage({ id: 'document.detail.versionOption' }, { version: item.latestVersionNo }) : null)
    },
    {
      name: 'hasUnpublishedChanges',
      title: formatMessage({ id: 'adminDocument.getColumns.unpublishedChanges' }),
      renderType: 'tag',
      getValueOf: item => (item.hasUnpublishedChanges ? { type: 'warning', text: formatMessage({ id: 'adminDocument.tabDetail.unpublishedChanges' }) } : null)
    },
    {
      name: 'createdUser',
      title: formatMessage({ id: 'common.creator' }),
      getValueOf: item => item.createdUser?.email || null
    },
    {
      name: 'createdAt',
      title: formatMessage({ id: 'common.createdAt' }),
      format: 'datetime'
    }
  ];
};

export default getColumns;
