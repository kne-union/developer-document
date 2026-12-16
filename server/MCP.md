# MCP 使用引导

本服务通过 `@kne/fastify-mcp` 暴露能力：

1. **库内三工具**（OpenAPI allowlist）：`describe_capabilities` / `search_apis` / `call_api`
2. **业务扩展工具**（`registerExtraTools`）：文档检索、worklog/experience、流程管理、应用中心、技能等

## 鉴权

`Authorization: Bearer <keyId>.<secret>`

在管理台「开发者管理 / 安装引导」登录后签发 MCP 密钥；明文 secret 只返回一次。同一密钥也可作为 `initDevDocumentMcp --token` 与 kne-document REST 同步凭证。

## 推荐用法

```text
describe_capabilities
  → 业务工具（search_document_index / search_worklog / flow_* / …）
  → 如需调 OpenAPI 已开启接口：search_apis → call_api(schema) → call_api(invoke)
```

## 禁忌

- 不要把二进制塞进 MCP 参数；部署包等先走 REST 上传拿 `fileId`
- 不要调用未出现在 search / 工具列表中的能力
- 写操作（流程放行、部署等）执行前须向用户确认
