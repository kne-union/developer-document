import { createWithRemoteLoader } from '@kne/remote-loader';
import Fetch from '@kne/react-fetch';
import { useSearchParams, useLocation, useNavigate } from 'react-router-dom';
import { Button, Empty, Select, Space, Tag, Typography } from 'antd';
import { ArrowLeftOutlined, LoginOutlined } from '@ant-design/icons';
import { useCallback, useMemo } from 'react';
import withLocale from '@root/withLocale';
import { useIntl } from '@kne/react-intl';
import { hasUserToken } from '@components/Shared/auth';
import { ShareButton, PrintButton, DocumentDetailView } from '@components/Shared';
import styles from '../style.module.scss';

const { Title, Paragraph } = Typography;

const findGroupPath = (nodes, code, parents = []) => {
  for (const node of nodes || []) {
    const path = [...parents, node.name];
    if (node.code === code) return path;
    const found = findGroupPath(node.children, code, path);
    if (found) return found;
  }
  return null;
};

const DocumentDetail = createWithRemoteLoader({
  modules: ['components-core:Global@usePreset', 'components-core:Layout@Page', 'components-core:Global@useGlobalValue']
})(
  withLocale(({ remoteModules, baseUrl: propsBaseUrl }) => {
    const [usePreset, Page, useGlobalValue] = remoteModules;
    const { apis, ajax } = usePreset();
    const locale = useGlobalValue('locale');
    const { formatMessage } = useIntl();
    const [searchParams, setSearchParams] = useSearchParams();
    const location = useLocation();
    const navigate = useNavigate();

    const baseUrl = useMemo(() => {
      if (propsBaseUrl) return propsBaseUrl;
      const pathParts = location.pathname.split('/').filter(Boolean);
      return '/' + pathParts.slice(0, 2).join('/');
    }, [propsBaseUrl, location.pathname]);

    const getDocumentLocation = useCallback(
      async groups => {
        let tree = [];
        if (groups?.length) {
          const { data: resData } = await ajax(Object.assign({}, apis.group.groupList, { params: { type: 'document', language: locale, output: 'tree' } }));
          tree = resData.code === 0 ? resData.data || [] : [];
        }
        const paths = (groups || []).map(group => (findGroupPath(tree, group.code) || [group.name]).join(' / '));
        return paths.length ? paths.join('；') : formatMessage({ id: 'document.list.allDocuments' });
      },
      [ajax, apis, locale, formatMessage]
    );

    return (
      <Page name="document-detail">
        <Fetch
          {...Object.assign({}, apis.document.detail, {
            params: {
              id: searchParams.get('id'),
              version: searchParams.get('version') || undefined
            }
          })}
          render={({ data }) => {
            if (!data) {
              return (
                <div className={styles.detailPage}>
                  <div className={styles.noticePanel}>
                    <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={formatMessage({ id: 'document.detail.notExist' })} />
                  </div>
                </div>
              );
            }

            const isLoggedIn = hasUserToken();

            if (!isLoggedIn && !data.isPublic) {
              return (
                <div className={styles.detailPage}>
                  <div className={styles.noticePanel}>
                    <Title level={4}>{formatMessage({ id: 'document.detail.privateDoc' })}</Title>
                    <Paragraph>{formatMessage({ id: 'document.detail.loginToView' })}</Paragraph>
                    <Button type="primary" icon={<LoginOutlined />} onClick={() => navigate('/account/login')}>
                      {formatMessage({ id: 'common.goLogin' })}
                    </Button>
                  </div>
                </div>
              );
            }

            const versions = data.status === 'published' ? data.versions || [] : [];
            const setVersion = value => {
              const next = new URLSearchParams(searchParams);
              if (value) {
                next.set('version', String(value));
              } else {
                next.delete('version');
              }
              setSearchParams(next);
            };
            const versionControl =
              versions.length > 1 ? (
                <Select
                  className={styles.versionSelect}
                  size="middle"
                  value={data.version ? String(data.version) : undefined}
                  options={versions.map(item => ({
                    value: String(item.versionNo),
                    label: formatMessage({ id: 'document.detail.versionOption' }, { version: item.versionNo })
                  }))}
                  onChange={setVersion}
                />
              ) : versions.length === 1 ? (
                <Tag className={styles.versionTag}>{formatMessage({ id: 'document.detail.versionOption' }, { version: versions[0].versionNo })}</Tag>
              ) : null;

            return (
              <DocumentDetailView
                data={data}
                headerExtra={
                  <Space>
                    {versionControl}
                    <PrintButton title={data.name} theme="document" getSubtitle={() => getDocumentLocation(data.groups)} />
                    <ShareButton
                      type="document"
                      id={data.id}
                      disabled={data.status !== 'published' || !data.publishedIsPublic}
                      disabledReason={data.status !== 'published' ? formatMessage({ id: 'document.detail.unpublishedCannotShare' }) : formatMessage({ id: 'document.detail.privateCannotShare' })}
                    />
                  </Space>
                }
                footer={
                  <div className={styles.detailActions}>
                    <Space>
                      <Button type="primary" ghost icon={<ArrowLeftOutlined />} onClick={() => navigate(baseUrl)}>
                        {formatMessage({ id: 'common.backToList' })}
                      </Button>
                    </Space>
                  </div>
                }
              />
            );
          }}
        />
      </Page>
    );
  })
);

export default DocumentDetail;
