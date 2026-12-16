const fp = require('fastify-plugin');
const { Op, literal, where: sqlWhere, col } = require('sequelize');
const { ftsWhere, ftsOrder, ftsHeadline, hasCJK, bigrams, likeWhere } = require('../utils/fts');
const { sameSnapshot } = require('../utils/document-version');

const buildDocumentSearchText = ({ name, content }) => [name || '', content || ''].join('\n').trim();

const escapeLike = value => String(value).replace(/[\\%_]/g, char => `\\${char}`);

const escapeLiteral = value => String(value).replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/'/g, "''");

const groupsContains = (column, codes) => {
  const unique = [...new Set((codes || []).filter(Boolean))];
  if (!unique.length) {
    return null;
  }
  return literal(`(${unique.map(code => `${column} @> '[{"code":"${escapeLiteral(code)}"}]'`).join(' OR ')})`);
};

const userInclude = fastify => ({
  model: fastify.account.models.user,
  as: 'createdUser',
  attributes: ['id', 'email', 'phone']
});

module.exports = fp(async (fastify, options) => {
  const { models, services } = fastify[options.name];
  const sequelize = fastify.sequelize.instance;
  const searchTextColumn = models.document.rawAttributes.searchText.field;

  const snapshotFields = document => ({
    name: document.name,
    content: document.content || '',
    groups: document.groups || [],
    isPublic: Boolean(document.isPublic),
    searchText: buildDocumentSearchText(document)
  });

  const lockDocument = (id, transaction) =>
    models.document.findByPk(id, {
      transaction,
      lock: transaction.LOCK.UPDATE
    });

  const findVersion = (documentId, versionNo, transaction) => {
    if (!versionNo) {
      return null;
    }
    return models.documentVersion.findOne({
      where: { documentId, versionNo },
      transaction
    });
  };

  const publish = async ({ id }) => {
    return sequelize.transaction(async transaction => {
      const document = await lockDocument(id, transaction);
      if (!document) {
        throw new Error('文档不存在');
      }
      const latest = await findVersion(document.id, document.latestVersionNo, transaction);
      if (latest && sameSnapshot(document, latest)) {
        if (document.status !== 'published' || document.hasUnpublishedChanges) {
          await document.update({ status: 'published', hasUnpublishedChanges: false }, { transaction });
        }
        return document;
      }

      const versionNo = Number(document.latestVersionNo || 0) + 1;
      try {
        await models.documentVersion.create(
          {
            documentId: document.id,
            versionNo,
            publishedAt: new Date(),
            ...snapshotFields(document)
          },
          { transaction }
        );
      } catch (error) {
        if (error.name !== 'SequelizeUniqueConstraintError') {
          throw error;
        }
      }
      await document.update(
        {
          status: 'published',
          latestVersionNo: versionNo,
          hasUnpublishedChanges: false
        },
        { transaction }
      );
      return document;
    });
  };

  const backfillPublishedVersions = async () => {
    const rows = await models.document.findAll({
      where: { status: 'published', latestVersionNo: { [Op.is]: null } },
      attributes: ['id']
    });
    for (const row of rows) {
      try {
        await publish({ id: row.id });
      } catch (error) {
        fastify.log.error({ err: error, id: row.id }, 'document version backfill failed');
      }
    }
  };

  if (fastify.sequelize && fastify.sequelize.syncPromise && typeof fastify.sequelize.syncPromise.then === 'function') {
    fastify.sequelize.syncPromise.then(() =>
      backfillPublishedVersions().catch(error => {
        fastify.log.error({ err: error }, 'document version backfill failed');
      })
    );
  }

  const create = async (userInfo, { name, content, status, isPublic, groups }) => {
    const document = await models.document.create({
      name,
      content,
      searchText: buildDocumentSearchText({ name, content }),
      status: 'draft',
      isPublic: isPublic !== undefined ? isPublic : false,
      groups: groups || [],
      hasUnpublishedChanges: false,
      createdUserId: userInfo.id
    });
    if (status === 'published') {
      return publish({ id: document.id });
    }
    return document;
  };

  const update = async ({ id, name, content, isPublic, groups }) => {
    return sequelize.transaction(async transaction => {
      const document = await lockDocument(id, transaction);
      if (!document) {
        throw new Error('文档不存在');
      }
      const next = {
        name: name !== undefined ? name : document.name,
        content: content !== undefined ? content : document.content,
        isPublic: isPublic !== undefined ? isPublic : document.isPublic,
        groups: groups !== undefined ? groups : document.groups || []
      };
      const latest = await findVersion(document.id, document.latestVersionNo, transaction);
      const hasUnpublishedChanges = latest ? !sameSnapshot(next, latest) : false;
      return document.update(
        {
          ...next,
          searchText: buildDocumentSearchText(next),
          hasUnpublishedChanges
        },
        { transaction }
      );
    });
  };

  const remove = async ({ id }) => {
    return sequelize.transaction(async transaction => {
      const document = await lockDocument(id, transaction);
      if (!document) {
        throw new Error('文档不存在');
      }
      await models.documentVersion.destroy({ where: { documentId: document.id }, transaction });
      return document.destroy({ transaction });
    });
  };

  const versionSummaries = documentId =>
    models.documentVersion.findAll({
      where: { documentId },
      attributes: ['versionNo', 'publishedAt'],
      order: [['versionNo', 'DESC']]
    });

  const detail = async ({ id, version, includeDraft, isAdmin }) => {
    const document = await models.document.findByPk(id, { include: [userInclude(fastify)] });
    if (!document) {
      return null;
    }

    const versionRequested = version != null && version !== '';
    const versionNo = Number(version);
    if (versionRequested && (!Number.isInteger(versionNo) || versionNo < 1)) {
      return null;
    }

    let snapshot = null;
    if (versionRequested) {
      snapshot = await findVersion(document.id, versionNo);
      if (!snapshot) {
        return null;
      }
      if (document.status !== 'published' && !isAdmin) {
        return null;
      }
    } else if (!(isAdmin && includeDraft) && document.status === 'published' && document.latestVersionNo) {
      snapshot = await findVersion(document.id, document.latestVersionNo);
    }

    const versions = await versionSummaries(document.id);
    let latestSnapshot = null;
    if (document.latestVersionNo) {
      latestSnapshot = snapshot && Number(snapshot.versionNo) === Number(document.latestVersionNo) ? snapshot : await findVersion(document.id, document.latestVersionNo);
    }
    const json = document.toJSON();
    const draft = {
      name: json.name,
      content: json.content,
      groups: json.groups || [],
      isPublic: Boolean(json.isPublic)
    };
    const body = Object.assign({}, json, {
      latestVersion: json.latestVersionNo || null,
      versions: versions.map(item => ({
        versionNo: item.versionNo,
        publishedAt: item.publishedAt
      }))
    });
    if (snapshot) {
      const snap = snapshot.toJSON();
      Object.assign(body, {
        name: snap.name,
        content: snap.content,
        groups: snap.groups || [],
        isPublic: snap.isPublic,
        version: snap.versionNo,
        updatedAt: snap.publishedAt,
        publishedAt: snap.publishedAt
      });
    } else {
      body.version = null;
    }
    if (isAdmin && includeDraft) {
      body.draft = draft;
    }
    body.publishedIsPublic = latestSnapshot ? Boolean(latestSnapshot.isPublic) : null;
    delete body.searchText;
    return body;
  };

  const collectGroupCodes = async codes => {
    const allGroupCodes = [];
    for (const code of codes) {
      const descendantCodes = await fastify.group.services.getDescendantCodes({ code, type: 'document' });
      allGroupCodes.push(...descendantCodes);
    }
    return [...new Set(allGroupCodes)];
  };

  const overlaySnapshot = row => {
    const json = row.toJSON();
    const snap = Array.isArray(json.versions) ? json.versions[0] : null;
    delete json.versions;
    if (!snap) {
      return json;
    }
    return Object.assign(json, {
      name: snap.name,
      content: snap.content,
      groups: snap.groups,
      isPublic: snap.isPublic,
      version: snap.versionNo,
      updatedAt: snap.publishedAt
    });
  };

  const queryReaderPage = async ({ keyword, groupCodes, snapshotIsPublic, perPage, currentPage, createdUserId, createdAtStart, createdAtEnd }) => {
    const where = {
      status: 'published',
      latestVersionNo: { [Op.not]: null }
    };
    if (createdUserId) {
      where.createdUserId = createdUserId;
    }
    if (createdAtStart || createdAtEnd) {
      where.createdAt = {};
      if (createdAtStart) {
        where.createdAt[Op.gte] = createdAtStart;
      }
      if (createdAtEnd) {
        where.createdAt[Op.lte] = createdAtEnd;
      }
    }

    const versionAnd = [sqlWhere(col('versions.version_no'), Op.eq, col('document.latest_version_no'))];
    const groupClause = groupsContains('"versions"."groups"', groupCodes);
    if (groupClause) {
      versionAnd.push(groupClause);
    }
    const versionWhere = { [Op.and]: versionAnd };
    if (snapshotIsPublic !== undefined) {
      versionWhere.isPublic = snapshotIsPublic;
    }
    if (keyword) {
      const pattern = `%${escapeLike(keyword)}%`;
      versionWhere[Op.or] = ['name', 'content'].map(name => ({ [name]: { [Op.like]: pattern } }));
    }

    const offset = (currentPage - 1) * perPage;
    const { count, rows } = await models.document.findAndCountAll({
      where,
      limit: perPage,
      offset,
      distinct: true,
      subQuery: false,
      order: [['createdAt', 'DESC']],
      include: [
        userInclude(fastify),
        {
          model: models.documentVersion,
          as: 'versions',
          required: true,
          attributes: ['versionNo', 'name', 'content', 'groups', 'isPublic', 'publishedAt'],
          where: versionWhere
        }
      ]
    });

    return { count, rows: rows.map(overlaySnapshot) };
  };

  const list = async ({ keyword, status, isPublic, group, perPage, currentPage, createdUserId, createdAtStart, createdAtEnd, reader }) => {
    const asReader = reader === true || reader === 'true' || reader === 1 || reader === '1';
    if (asReader) {
      const groupCodes = group ? await collectGroupCodes([group]) : [];
      const { count, rows } = await queryReaderPage({
        keyword,
        groupCodes,
        snapshotIsPublic: isPublic,
        perPage,
        currentPage,
        createdUserId,
        createdAtStart,
        createdAtEnd
      });
      return { totalCount: count, pageData: rows };
    }

    const where = {};

    if (keyword) {
      where[Op.or] = ['name', 'content'].map(name => ({ [name]: { [Op.like]: `%${keyword}%` } }));
    }

    if (status) {
      where.status = status;
    }

    if (isPublic !== undefined) {
      where.isPublic = isPublic;
    }

    if (createdUserId) {
      where.createdUserId = createdUserId;
    }

    if (createdAtStart || createdAtEnd) {
      where.createdAt = {};
      if (createdAtStart) {
        where.createdAt[Op.gte] = createdAtStart;
      }
      if (createdAtEnd) {
        where.createdAt[Op.lte] = createdAtEnd;
      }
    }

    if (group) {
      const groupCodes = await collectGroupCodes([group]);
      const clause = groupsContains('groups', groupCodes);
      if (clause) {
        where[Op.and] = [clause];
      }
    }

    const offset = (currentPage - 1) * perPage;

    const { count, rows } = await models.document.findAndCountAll({
      where,
      limit: perPage,
      offset,
      order: [['createdAt', 'DESC']],
      include: [userInclude(fastify)]
    });

    return {
      totalCount: count,
      pageData: rows
    };
  };

  const unpublish = async ({ id }) => {
    const document = await models.document.findByPk(id);
    if (!document) {
      throw new Error('文档不存在');
    }
    return document.update({ status: 'draft' });
  };

  const getPublicList = async ({ keyword, groups, group, perPage, currentPage }) => {
    const requested = [];
    if (group) {
      requested.push(group);
    }
    if (Array.isArray(groups)) {
      requested.push(...groups);
    }
    const groupCodes = requested.length ? await collectGroupCodes(requested) : [];
    const { count, rows } = await queryReaderPage({
      keyword,
      groupCodes,
      snapshotIsPublic: true,
      perPage,
      currentPage
    });
    return {
      total: count,
      list: rows,
      perPage,
      currentPage
    };
  };

  const searchByFts = async ({ query, limit = 3, userId, source = 'rest', record = true }) => {
    if (!query) {
      return [];
    }

    const attributes = ['id', 'name', 'status', 'isPublic'];
    let rows = [];

    // to_tsvector('simple') 不切 CJK，中文只能走 ILIKE。这里仍搜草稿，供管理端和 MCP 看未发布修改。
    if (!hasCJK(query)) {
      rows = await models.document.findAll({
        where: ftsWhere(searchTextColumn),
        limit,
        order: ftsOrder(searchTextColumn),
        bind: { query },
        attributes: [...attributes, [ftsHeadline(searchTextColumn), 'snippet']]
      });
    }

    if (!rows.length) {
      const clause = likeWhere(searchTextColumn, [query]) || likeWhere(searchTextColumn, bigrams(query));
      if (clause) {
        rows = await models.document.findAll({
          where: clause.where,
          limit,
          order: [['updatedAt', 'DESC']],
          bind: clause.bind,
          attributes
        });
      }
    }

    const results = rows.map(row => ({
      id: row.id,
      name: row.name,
      status: row.status,
      isPublic: row.isPublic,
      snippet: row.get('snippet')
    }));

    if (record) {
      await services.searchRecord.recordSearch({
        searchType: 'document',
        query,
        results,
        userId,
        source
      });
    }

    return results;
  };

  Object.assign(fastify[options.name].services, {
    document: {
      create,
      update,
      remove,
      detail,
      list,
      publish,
      unpublish,
      getPublicList,
      searchByFts
    }
  });
});
