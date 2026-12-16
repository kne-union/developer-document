const fp = require('fastify-plugin');
const { createDevTokenAuthenticate } = require('../utils/dev-token');

module.exports = fp(async (fastify, options) => {
  const { services } = fastify[options.name];
  const { authenticate } = fastify.account;
  const authenticateDevToken = createDevTokenAuthenticate(fastify);

  // 创建文档
  fastify.post(
    `${options.prefix}/document/create`,
    {
      onRequest: [authenticate.user, authenticate.admin],
      schema: {
        summary: '创建文档',
        body: {
          type: 'object',
          properties: {
            name: { type: 'string' },
            content: { type: 'string', default: '' },
            status: { type: 'string', enum: ['draft', 'published'], default: 'draft' },
            isPublic: { type: 'boolean', default: false },
            groups: { type: 'array', items: { type: 'object' }, default: [] }
          },
          required: ['name']
        }
      }
    },
    async request => {
      return services.document.create(request.userInfo, {
        ...request.body
      });
    }
  );

  // 更新文档
  fastify.post(
    `${options.prefix}/document/update`,
    {
      onRequest: [authenticate.user, authenticate.admin],
      schema: {
        summary: '更新文档',
        body: {
          type: 'object',
          properties: {
            id: { type: 'string' },
            name: { type: 'string' },
            content: { type: 'string', default: '' },
            status: { type: 'string', enum: ['draft', 'published'], default: 'draft' },
            isPublic: { type: 'boolean', default: false },
            groups: { type: 'array', items: { type: 'object' }, default: [] }
          },
          required: ['id']
        }
      }
    },
    async request => {
      return services.document.update(request.body);
    }
  );

  // 删除文档
  fastify.post(
    `${options.prefix}/document/delete`,
    {
      onRequest: [authenticate.user, authenticate.admin],
      schema: {
        summary: '删除文档',
        body: {
          type: 'object',
          properties: {
            id: { type: 'string' }
          },
          required: ['id']
        }
      }
    },
    async request => {
      await services.document.remove(request.body);
      return { success: true };
    }
  );

  // 获取文档详情
  fastify.get(
    `${options.prefix}/document/detail`,
    {
      schema: {
        summary: '获取文档详情',
        query: {
          type: 'object',
          properties: {
            id: { type: 'string' },
            version: { type: 'number' },
            includeDraft: { type: 'boolean' }
          },
          required: ['id']
        }
      }
    },
    async request => {
      const includeDraft = request.query.includeDraft === true || request.query.includeDraft === 'true';
      let isAdmin = false;
      if (includeDraft) {
        try {
          await authenticate.user(request);
          await authenticate.admin(request);
          isAdmin = true;
        } catch {
          isAdmin = false;
        }
      }
      return services.document.detail({
        ...request.query,
        includeDraft,
        isAdmin
      });
    }
  );

  // 获取文档列表（管理后台）
  fastify.get(
    `${options.prefix}/document/list`,
    {
      onRequest: [authenticate.user],
      schema: {
        summary: '获取文档列表（管理后台）',
        query: {
          type: 'object',
          properties: {
            keyword: { type: 'string' },
            status: { type: 'string', enum: ['draft', 'published'] },
            isPublic: { type: 'boolean' },
            group: { type: 'string' },
            perPage: { type: 'number', default: 20 },
            currentPage: { type: 'number', default: 1 },
            createdUserId: { type: 'string' },
            createdAtStart: { type: 'string' },
            createdAtEnd: { type: 'string' },
            reader: { type: 'boolean' }
          }
        }
      }
    },
    async request => {
      return services.document.list(request.query);
    }
  );

  // 发布文档
  fastify.post(
    `${options.prefix}/document/publish`,
    {
      onRequest: [authenticate.user, authenticate.admin],
      schema: {
        summary: '发布文档',
        body: {
          type: 'object',
          properties: {
            id: { type: 'string' }
          },
          required: ['id']
        }
      }
    },
    async request => {
      return services.document.publish(request.body);
    }
  );

  // 取消发布文档
  fastify.post(
    `${options.prefix}/document/unpublish`,
    {
      onRequest: [authenticate.user, authenticate.admin],
      schema: {
        summary: '取消发布文档',
        body: {
          type: 'object',
          properties: {
            id: { type: 'string' }
          },
          required: ['id']
        }
      }
    },
    async request => {
      return services.document.unpublish(request.body);
    }
  );

  // 全文搜索（登录用户可读全部 document）
  fastify.get(
    `${options.prefix}/document/search`,
    {
      onRequest: [authenticateDevToken],
      schema: {
        summary: '全文搜索文档',
        query: {
          type: 'object',
          properties: {
            query: { type: 'string' },
            limit: { type: 'number', default: 3 }
          },
          required: ['query']
        }
      }
    },
    async request =>
      services.document.searchByFts({
        ...request.query,
        userId: request.userInfo.id,
        source: 'rest'
      })
  );

  // 获取公开文档列表（前台）
  fastify.get(
    `${options.prefix}/document/public/list`,
    {
      schema: {
        summary: '获取公开文档列表（前台）',
        query: {
          type: 'object',
          properties: {
            keyword: { type: 'string' },
            group: { type: 'string' },
            groups: { type: 'array', items: { type: 'string' } },
            perPage: { type: 'number', default: 20 },
            currentPage: { type: 'number', default: 1 }
          }
        }
      }
    },
    async request => {
      return services.document.getPublicList(request.query);
    }
  );
});
