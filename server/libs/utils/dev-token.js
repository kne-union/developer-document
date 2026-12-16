const unauthorized = message => {
  const error = new Error(message);
  error.statusCode = 401;
  return error;
};

const extractToken = request => {
  const header = request.headers.authorization;
  if (header && /^bearer\s+/i.test(header)) {
    return header.replace(/^bearer\s+/i, '').trim();
  }
  // 部分外部工具（kne-document 同步、MCP 初始化脚本）只会发 x-user-token 头
  return request.headers['x-user-token'] || null;
};

const tryAuthenticateMcpKey = async (fastify, request, token) => {
  if (!fastify.mcp?.services?.key?.verifyBearer || !token) {
    return false;
  }
  // MCP Key 形如 keyId.secret（secret 为 hex）；OIDC JWT 不含此类结构
  if (!/^[^.]+?\.[0-9a-fA-F]+$/.test(token)) {
    return false;
  }
  try {
    const authorization = `Bearer ${token}`;
    const { key } = await fastify.mcp.services.key.verifyBearer(authorization);
    const userInfo = await fastify.account.services.user.getUser({ id: key.subjectId });
    if (!userInfo || !(userInfo.status === 0 || userInfo.status === 1)) {
      throw unauthorized('账号不可用');
    }
    request.user = {
      userId: String(key.subjectId),
      clientId: null,
      scope: [],
      actor: null,
      isClient: false,
      legacy: false,
      expiresAt: null,
      mcpKeyId: key.id
    };
    request.authenticatePayload = { id: request.user.userId };
    request.userInfo = userInfo;
    request.mcpKey = key;
    return true;
  } catch (e) {
    if (e?.statusCode === 401) {
      throw e;
    }
    // verifyBearer 失败时继续尝试 OIDC / 常规用户鉴权
    return false;
  }
};

/**
 * 开发者长期凭证鉴权：优先 MCP Key（与 @kne/fastify-mcp Bearer 同格式），
 * 再尝试 OIDC 开发者令牌（aud 为开发者令牌资源），最后回退常规用户鉴权。
 * 用于 kne-document 同步等需要长期凭证的接口；MCP 协议进门由 fastify-mcp 库内验签。
 */
const createDevTokenAuthenticate = fastify => async request => {
  const token = extractToken(request);
  if (token && (await tryAuthenticateMcpKey(fastify, request, token))) {
    return;
  }
  if (token) {
    let payload = null;
    try {
      payload = await fastify.oidc.verifier.verifyAccessToken(token, { audience: fastify.oidcOptions.devTokenAudience });
    } catch (e) {
      payload = null;
    }
    if (payload) {
      if (!payload.sub || (await fastify.oidc.revocation.isRevoked(payload))) {
        throw unauthorized('开发者令牌已失效，请重新签发');
      }
      const userInfo = await fastify.account.services.user.getUser({ id: payload.sub });
      if (!userInfo || !(userInfo.status === 0 || userInfo.status === 1)) {
        throw unauthorized('账号不可用');
      }
      request.user = {
        userId: String(payload.sub),
        clientId: payload.client_id || null,
        scope: payload.scope ? String(payload.scope).split(' ') : [],
        actor: payload.act?.sub || null,
        isClient: false,
        legacy: false,
        expiresAt: payload.exp || null,
        payload
      };
      request.authenticatePayload = { id: request.user.userId };
      request.userInfo = userInfo;
      return;
    }
  }
  if (!request.headers.authorization && token) {
    request.headers.authorization = `Bearer ${token}`;
  }
  await fastify.account.authenticate.user(request);
};

module.exports = { createDevTokenAuthenticate, extractToken };
