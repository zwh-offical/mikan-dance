# 舞序 v3.0.1 — Mikan设计

完整前后端源码，可独立部署到自己的 Cloudflare Workers，无需 ChatGPT Sites、模型 API 或数据库。默认公开访问。

## 文件说明

- `worker.js`：已构建的完整 Worker，可直接部署。
- `src/page.html`：页面样式与浏览器交互。
- `src/server.js`：冲突检查、自动优化、分页查询、提示词生成及请求校验。
- `src/library.json`：648 条动作资料，保留原始来源字段。
- `scripts/build.mjs`：把源码重新组合为 worker.js。
- `wrangler.jsonc`：Worker 名称 mikan-dance，域名 dance.zwh233.top。
- `LICENSE`：本站原创部分的版权说明。
- `THIRD_PARTY_NOTICES.txt`：引用资料的 MIT 原版权声明和许可全文。

## 命令行部署

安装 Node.js 22 或更新版本，在本目录运行：

```sh
npm install
npx wrangler login
npm run deploy
```

登录自己的 Cloudflare 账号。zwh233.top 必须是该账号内的有效 Cloudflare 域名；配置文件会请求绑定 dance.zwh233.top，Cloudflare 自动管理自定义域名的 DNS 与证书。如果账号尚未启用 workers.dev，首次部署可能要求先设置。

若 dance.zwh233.top 已有 CNAME 指向 custom-domains.chatgpt.site，先核对并移除这一条旧绑定记录，再绑定 Worker 自定义域名；不要删除主站 www 或根域名记录。之前 ChatGPT Sites 的验证 TXT 对这个独立 Worker 不起作用。

## 控制台部署

1. 进入 Cloudflare → Workers & Pages，创建 mikan-dance Worker。
2. 在代码编辑器中，用本包 worker.js 的全部内容替换示例代码，保存并部署。代码采用带 export default 的 ES Module 格式。
3. 在 Worker 的 Settings → Domains & Routes → Add → Custom Domain 添加 dance.zwh233.top。
4. 等域名与证书生效后访问 https://dance.zwh233.top。不配置 Cloudflare Access 登录限制，即可公开访问。

## 修改与本地开发

修改 src/ 内文件，再执行 npm run build。npm run dev 会启动 Wrangler 开发服务器。

不要双击 HTML 当成离线版使用，编排和生成依赖 /api/ 服务端接口。首次使用序列为空白，之后会恢复同一浏览器 localStorage 中保存的序列和音乐设置。

增减动作时，也需同步 src/page.html 中的 TOTALS 收录统计；模板示例 ID 位于 DEMOS。

## 版权与安全

网站原创部分署名 Mikan；引用的 h3-prompt-journal 资料保留 LoveRain1997 的 MIT 声明及来源。MIT 不自动覆盖被引用的第三方视频、音乐等素材。

本包不含 Cloudflare Token、账号密码或会话凭据。不要将 Token、.env 或私有源码提交至公开仓库。服务端规则和完整数据不作为静态文件提供；可见页面和正常接口响应无法保证不可复制。

当前频率限制是 Worker 实例内存中的基础限制，并非跨节点共享的严格配额。公网运营如需严格防滥用，可进一步配置 Cloudflare WAF、Turnstile 或持久化计数。
