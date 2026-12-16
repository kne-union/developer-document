import { useEffect, useMemo, useRef, useState } from 'react';
import { createWithRemoteLoader } from '@kne/remote-loader';
import { Button, Select, Space, Spin, Table, Tag } from 'antd';
import dayjs from 'dayjs';
import { useIntl } from '@kne/react-intl';
import withLocale from '@root/withLocale';
import styles from '../style.module.scss';

const defaultCompare = versions => {
  const sorted = [...versions].sort((left, right) => Number(right.versionNo) - Number(left.versionNo));
  if (sorted.length >= 2) {
    return { left: String(sorted[1].versionNo), right: String(sorted[0].versionNo) };
  }
  if (sorted.length === 1) {
    return { left: String(sorted[0].versionNo), right: 'draft' };
  }
  return { left: 'draft', right: 'draft' };
};

const groupText = (groups, separator) =>
  [...(groups || [])]
    .map(group => ({ code: group.code || '', label: group.name || group.code || '' }))
    .sort((left, right) => left.code.localeCompare(right.code))
    .map(group => group.label)
    .filter(Boolean)
    .join(separator) || '-';

const formatTime = value => (value ? dayjs(value).format('YYYY-MM-DD HH:mm') : '-');

const VersionTab = createWithRemoteLoader({
  modules: ['components-thirdparty:DiffEditor']
})(
  withLocale(({ remoteModules, data, apis, ajax }) => {
    const [DiffEditor] = remoteModules;
    const { formatMessage, locale } = useIntl();
    const groupSeparator = String(locale || '')
      .toLowerCase()
      .startsWith('zh')
      ? '、'
      : ', ';
    const versions = data.versions || [];
    const draft = data.draft || data;
    const cacheRef = useRef(new Map());
    const requestRef = useRef({ ajax, apis });
    requestRef.current = { ajax, apis };
    const draftStamp = `${draft.name || ''}\n${draft.content || ''}\n${draft.isPublic ? 1 : 0}\n${(draft.groups || []).map(group => group.code).join(',')}`;
    const snapshotStamp = data.version == null ? '' : `${data.version}\n${data.name || ''}\n${data.content || ''}\n${data.isPublic ? 1 : 0}\n${(data.groups || []).map(group => group.code).join(',')}`;
    const [left, setLeft] = useState(null);
    const [right, setRight] = useState(null);
    const [sides, setSides] = useState(null);
    const [loading, setLoading] = useState(false);
    const [failed, setFailed] = useState(false);

    const options = useMemo(
      () => [
        { value: 'draft', label: formatMessage({ id: 'adminDocument.tabDetail.previewDraft' }) },
        ...versions.map(item => ({
          value: String(item.versionNo),
          label: formatMessage({ id: 'document.detail.versionOption' }, { version: item.versionNo })
        }))
      ],
      [versions, formatMessage]
    );

    useEffect(() => {
      cacheRef.current = new Map();
    }, [data.id]);

    useEffect(() => {
      const keys = new Set(['draft', ...versions.map(item => String(item.versionNo))]);
      const fallback = defaultCompare(versions);
      setLeft(current => (current && keys.has(current) ? current : fallback.left));
      setRight(current => (current && keys.has(current) ? current : fallback.right));
    }, [data.id, versions]);

    useEffect(() => {
      if (!left || !right) {
        return undefined;
      }
      let cancelled = false;
      const loadSide = async key => {
        if (key === 'draft') {
          return {
            name: draft.name || '',
            content: draft.content || '',
            isPublic: Boolean(draft.isPublic),
            groups: draft.groups || []
          };
        }
        if (data.version != null && String(data.version) === String(key)) {
          return {
            name: data.name || '',
            content: data.content || '',
            isPublic: Boolean(data.isPublic),
            groups: data.groups || []
          };
        }
        const cacheKey = `${data.id}:${key}`;
        const cached = cacheRef.current.get(cacheKey);
        if (cached) {
          return cached;
        }
        const { ajax: request, apis: requestApis } = requestRef.current;
        const { data: resData } = await request(
          Object.assign({}, requestApis.document.detail, {
            params: { id: data.id, version: Number(key), includeDraft: true }
          })
        );
        if (!resData || resData.code !== 0 || !resData.data) {
          throw new Error('load version failed');
        }
        const snapshot = {
          name: resData.data.name || '',
          content: resData.data.content || '',
          isPublic: Boolean(resData.data.isPublic),
          groups: resData.data.groups || []
        };
        cacheRef.current.set(cacheKey, snapshot);
        return snapshot;
      };

      const run = async () => {
        setLoading(true);
        try {
          const [leftSide, rightSide] = await Promise.all([loadSide(left), loadSide(right)]);
          if (!cancelled) {
            setSides({ left: leftSide, right: rightSide });
            setFailed(false);
          }
        } catch {
          if (!cancelled) {
            setFailed(true);
          }
        } finally {
          if (!cancelled) {
            setLoading(false);
          }
        }
      };
      run();
      return () => {
        cancelled = true;
      };
    }, [left, right, data.id, data.updatedAt, draftStamp, snapshotStamp]);

    const previousOf = record => {
      if (record.key === 'draft') {
        return data.latestVersion ? String(data.latestVersion) : null;
      }
      const previous = [...versions].filter(item => Number(item.versionNo) < Number(record.versionNo)).sort((leftItem, rightItem) => Number(rightItem.versionNo) - Number(leftItem.versionNo))[0];
      return previous ? String(previous.versionNo) : null;
    };

    const rows = [
      {
        key: 'draft',
        versionNo: null,
        label: formatMessage({ id: 'adminDocument.tabDetail.previewDraft' }),
        time: data.updatedAt
      },
      ...versions.map(item => ({
        key: String(item.versionNo),
        versionNo: item.versionNo,
        label: formatMessage({ id: 'document.detail.versionOption' }, { version: item.versionNo }),
        time: item.publishedAt,
        current: Number(item.versionNo) === Number(data.latestVersion)
      }))
    ];

    const compare = (baseKey, targetKey) => {
      if (!baseKey || !targetKey) {
        return;
      }
      setLeft(baseKey);
      setRight(targetKey);
    };

    const toDiffText = side =>
      [
        `${formatMessage({ id: 'common.name' })}: ${side.name || '-'}`,
        `${formatMessage({ id: 'common.isPublic' })}: ${formatMessage({ id: side.isPublic ? 'common.public' : 'common.private' })}`,
        `${formatMessage({ id: 'common.group' })}: ${groupText(side.groups, groupSeparator)}`,
        '',
        side.content || ''
      ].join('\n');

    return (
      <div className={styles.versionPanel}>
        {versions.length === 0 ? <div className={styles.versionHint}>{formatMessage({ id: 'adminDocument.tabDetail.noPublishedVersion' })}</div> : null}
        <Table
          size="small"
          pagination={false}
          rowKey="key"
          dataSource={rows}
          rowClassName={record => (record.key === left || record.key === right ? styles.versionRowActive : '')}
          columns={[
            {
              title: formatMessage({ id: 'adminDocument.tabDetail.versionsTab' }),
              dataIndex: 'label',
              render: (label, record) => (
                <Space>
                  {label}
                  {record.current ? <Tag className={styles.statusTagPublished}>{formatMessage({ id: 'adminDocument.tabDetail.currentPublished' })}</Tag> : null}
                  {record.key === 'draft' && data.hasUnpublishedChanges ? <Tag className={styles.statusTagPending}>{formatMessage({ id: 'adminDocument.tabDetail.unpublishedChanges' })}</Tag> : null}
                </Space>
              )
            },
            {
              title: formatMessage({ id: 'adminDocument.tabDetail.versionTime' }),
              dataIndex: 'time',
              width: 180,
              render: value => formatTime(value)
            },
            {
              title: formatMessage({ id: 'adminDocument.tabDetail.actions' }),
              width: 220,
              render: (_, record) => {
                const previous = previousOf(record);
                return (
                  <Space size={0}>
                    <Button type="link" size="small" onClick={() => data.onOpenVersion && data.onOpenVersion(record.versionNo || '')}>
                      {formatMessage({ id: 'adminDocument.tabDetail.openPreview' })}
                    </Button>
                    <Button type="link" size="small" disabled={!previous || previous === record.key} onClick={() => compare(previous, record.key)}>
                      {formatMessage({ id: 'adminDocument.tabDetail.compareWithPrevious' })}
                    </Button>
                  </Space>
                );
              }
            }
          ]}
        />
        <div className={styles.diffToolbar}>
          <Space wrap>
            <span>{formatMessage({ id: 'adminDocument.tabDetail.compareBase' })}</span>
            <Select className={styles.versionSelect} value={left || undefined} options={options} onChange={setLeft} />
            <span>{formatMessage({ id: 'adminDocument.tabDetail.compareTarget' })}</span>
            <Select className={styles.versionSelect} value={right || undefined} options={options} onChange={setRight} />
          </Space>
        </div>
        {loading ? (
          <div className={styles.diffStatus}>
            <Spin />
          </div>
        ) : failed ? (
          <div className={styles.diffStatus}>{formatMessage({ id: 'adminDocument.tabDetail.diffLoadFailed' })}</div>
        ) : left && right && left === right ? (
          <div className={styles.diffStatus}>{formatMessage({ id: 'adminDocument.tabDetail.diffNeedTwo' })}</div>
        ) : sides ? (
          <DiffEditor key={`${left}:${right}`} height={560} language="markdown" readOnly original={toDiffText(sides.left)} modified={toDiffText(sides.right)} />
        ) : null}
      </div>
    );
  })
);

export default VersionTab;
