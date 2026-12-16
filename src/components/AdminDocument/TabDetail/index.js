import { createWithRemoteLoader } from '@kne/remote-loader';
import Fetch from '@kne/react-fetch';
import { useSearchParams } from 'react-router-dom';
import Actions from '../Actions';
import { Tag, Space, Select } from 'antd';
import { CheckCircleOutlined, ClockCircleOutlined, EyeInvisibleOutlined, EyeOutlined, FileTextOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import styles from '../style.module.scss';
import { ShareButton, DocumentDetailView } from '@components/Shared';
import DetailPageHeaderTitle from '@components/Shared/DetailPageHeaderTitle';
import withLocale from '@root/withLocale';
import { useIntl } from '@kne/react-intl';
import VersionTab from './VersionTab';

const Basic = createWithRemoteLoader({
  modules: ['components-core:InfoPage', 'components-core:Descriptions']
})(
  withLocale(({ remoteModules, data }) => {
    const [InfoPage, Descriptions] = remoteModules;
    const { formatMessage } = useIntl();
    const draft = data.draft || data;

    return (
      <InfoPage>
        <InfoPage.Part title={formatMessage({ id: 'adminDocument.tabDetail.basicInfoTitle' })}>
          <Descriptions
            dataSource={[
              [{ label: 'ID', content: data.id }],
              [{ label: formatMessage({ id: 'common.name' }), content: draft.name }],
              [
                {
                  label: formatMessage({ id: 'common.status' }),
                  content: data.status === 'published' ? formatMessage({ id: 'common.published' }) : formatMessage({ id: 'common.draft' })
                }
              ],
              [
                {
                  label: formatMessage({ id: 'adminDocument.tabDetail.publishedVersion' }),
                  content: data.latestVersion ? formatMessage({ id: 'document.detail.versionOption' }, { version: data.latestVersion }) : formatMessage({ id: 'adminDocument.tabDetail.noPublishedVersion' })
                }
              ],
              [
                {
                  label: formatMessage({ id: 'adminDocument.getColumns.unpublishedChanges' }),
                  content: data.hasUnpublishedChanges ? formatMessage({ id: 'adminDocument.tabDetail.unpublishedChanges' }) : '-'
                }
              ],
              [
                {
                  label: formatMessage({ id: 'common.isPublic' }),
                  content: draft.isPublic ? formatMessage({ id: 'common.public' }) : formatMessage({ id: 'common.private' })
                }
              ],
              [
                {
                  label: formatMessage({ id: 'common.group' }),
                  content: (
                    <Space>
                      {(draft.groups || []).map(group => (
                        <Tag key={group.id || group.code}>{group.name}</Tag>
                      ))}
                    </Space>
                  )
                }
              ],
              [
                {
                  label: formatMessage({ id: 'common.creator' }),
                  content: data.createdUser?.email || '-'
                }
              ],
              [{ label: formatMessage({ id: 'common.createdAt' }), content: data.createdAt ? dayjs(data.createdAt).format('YYYY-MM-DD HH:mm:ss') : '-' }]
            ]}
          />
        </InfoPage.Part>
      </InfoPage>
    );
  })
);

const Preview = withLocale(({ data }) => {
  const { formatMessage } = useIntl();
  const versions = data.versions || [];
  const viewingVersion = data.viewingVersion;
  return (
    <>
      {versions.length > 0 && (
        <div className={styles.versionBanner}>
          <Space wrap>
            <Select
              className={styles.versionSelect}
              value={viewingVersion || ''}
              options={[
                { value: '', label: formatMessage({ id: 'adminDocument.tabDetail.previewDraft' }) },
                ...versions.map(item => ({
                  value: String(item.versionNo),
                  label: formatMessage({ id: 'document.detail.versionOption' }, { version: item.versionNo })
                }))
              ]}
              onChange={value => data.onOpenVersion && data.onOpenVersion(value)}
            />
            <span>{viewingVersion ? formatMessage({ id: 'adminDocument.tabDetail.viewingVersion' }, { version: viewingVersion }) : formatMessage({ id: 'adminDocument.tabDetail.previewDraftHint' })}</span>
          </Space>
        </div>
      )}
      <DocumentDetailView
        data={data}
        headerExtra={
          <ShareButton
            type="document"
            id={data.id}
            disabled={data.status !== 'published' || !data.publishedIsPublic}
            disabledReason={data.status !== 'published' ? formatMessage({ id: 'adminDocument.tabDetail.unpublishedCannotShare' }) : formatMessage({ id: 'adminDocument.tabDetail.privateCannotShare' })}
          />
        }
      />
    </>
  );
});

const contentMap = {
  basic: Basic,
  preview: Preview,
  versions: VersionTab
};

const TabDetail = createWithRemoteLoader({
  modules: ['components-core:Layout@StateBarPage', 'components-core:Layout@PageHeader', 'components-core:Global@usePreset']
})(
  withLocale(({ remoteModules, baseUrl, ...props }) => {
    const [StateBarPage, PageHeader, usePreset] = remoteModules;
    const { apis, ajax } = usePreset();
    const [searchParams, setSearchParams] = useSearchParams();
    const { formatMessage } = useIntl();

    return (
      <Fetch
        {...Object.assign({}, apis.document.detail, {
          params: {
            id: searchParams.get('id'),
            includeDraft: true,
            version: searchParams.get('version') || undefined
          }
        })}
        render={({ data, reload }) => {
          const activeKey = searchParams.get('tab') || 'basic';
          const ContentComponent = contentMap[activeKey] || Basic;
          const viewingVersion = searchParams.get('version') || '';
          const openVersion = versionNo => {
            const next = new URLSearchParams(searchParams);
            if (versionNo) {
              next.set('version', String(versionNo));
              next.set('tab', 'preview');
            } else {
              next.delete('version');
            }
            setSearchParams(next, { replace: true });
          };
          const viewData = Object.assign({}, data, { onOpenVersion: openVersion, viewingVersion });
          const draft = data.draft || data;
          const statusTag =
            data.status === 'published' ? (
              <Tag className={styles.statusTagPublished} icon={<CheckCircleOutlined />}>
                {formatMessage({ id: 'common.published' })}
              </Tag>
            ) : (
              <Tag className={styles.statusTagDraft} icon={<ClockCircleOutlined />}>
                {formatMessage({ id: 'common.draft' })}
              </Tag>
            );
          const visibilityTag = draft.isPublic ? (
            <Tag className={styles.visibilityTagPublic} icon={<EyeOutlined />}>
              {formatMessage({ id: 'common.public' })}
            </Tag>
          ) : (
            <Tag className={styles.visibilityTagPrivate} icon={<EyeInvisibleOutlined />}>
              {formatMessage({ id: 'common.private' })}
            </Tag>
          );
          const versionTag = data.latestVersion ? (
            <Tag className={styles.domainTag} key="version">
              {formatMessage({ id: 'document.detail.versionOption' }, { version: data.latestVersion })}
            </Tag>
          ) : null;
          const pendingTag = data.hasUnpublishedChanges ? (
            <Tag className={styles.statusTagPending} key="pending">
              {formatMessage({ id: 'adminDocument.tabDetail.unpublishedChanges' })}
            </Tag>
          ) : null;

          return (
            <StateBarPage
              {...props}
              headerFixed={false}
              header={
                <PageHeader
                  title={<DetailPageHeaderTitle baseUrl={baseUrl} title={draft.name} />}
                  info={`ID: ${data.id}`}
                  tags={[
                    <Tag className={styles.domainTag} icon={<FileTextOutlined />} key="domain">
                      {formatMessage({ id: 'adminDocument.tabDetail.domainTag' })}
                    </Tag>,
                    versionTag,
                    pendingTag,
                    statusTag,
                    visibilityTag
                  ].filter(Boolean)}
                  buttonOptions={
                    <Actions
                      data={data}
                      onSuccess={() => {
                        reload();
                      }}
                    />
                  }
                />
              }
              stateBar={{
                activeKey,
                onChange: key => {
                  const next = new URLSearchParams(searchParams);
                  next.set('tab', key);
                  setSearchParams(next, { replace: true });
                },
                stateOption: [
                  { tab: formatMessage({ id: 'adminDocument.tabDetail.basicInfoTitle' }), key: 'basic' },
                  { tab: formatMessage({ id: 'adminDocument.tabDetail.contentPreviewTab' }), key: 'preview' },
                  { tab: formatMessage({ id: 'adminDocument.tabDetail.versionsTab' }), key: 'versions' }
                ]
              }}
            >
              <ContentComponent data={viewData} reload={reload} apis={apis} ajax={ajax} />
            </StateBarPage>
          );
        }}
      />
    );
  })
);

export default TabDetail;
