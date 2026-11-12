# 舞序 · Dance Sequence Studio

舞序是一个舞蹈编排工作台。将动作排成时间轴，检查衔接，再生成中文分镜和英文视频提示词。当前收录 1,000 条动作，其中 710 条可直接编排，另有 100 套编排模板。

[生产站](https://dance.zwh233.top/)

## 本地开发

使用 Node.js 22 或更新版本。

```sh
npm install
npm run dev
```

`npm run build` 将页面、动作库和服务端代码打包为 `worker.js`。该文件是构建产物。项目通过浏览器本地存储恢复编排，也支持导入和导出 JSON。

## 生产部署

Cloudflare Workers Builds 跟踪私有仓库的 `main` 分支，执行 `npm run build` 和 `npx wrangler deploy`。生产域名为 `dance.zwh233.top`，HTTP 请求跳转至 HTTPS。

在 Cloudflare 生产环境配置 `TURNSTILE_SITE_KEY`、加密的 `TURNSTILE_SECRET`、`ACCESS_ISSUER` 和 `ACCESS_AUD`。Access 邮箱一次性验证码应用只保护 `/verify-template-email`。Durable Objects 保存模板会话和 IP 限流状态。

首次加载模板触发 Turnstile。同一会话加载第 11 套不同模板时触发邮箱验证，重复加载同一套不占名额。单个 IP 在滚动一秒内发起超过 10 次模板请求会封锁 10 分钟。

## 源码与许可

- `src/page.html` 包含页面和浏览器交互。
- `src/server.js` 包含服务端衔接判断、自动优化、模板和接口。
- `src/library.json` 包含完整动作库。370 条为舞序原创编排，630 条引用 LoveRain1997 的资料。
- `LICENSE` 说明舞序原创部分的版权。第三方 MIT 授权材料保留原版权和许可全文，见 `THIRD_PARTY_NOTICES.txt`。[上游资料](https://github.com/LoveRain1997/h3-prompt-journal)

舞序原创部分保留版权。对外分享可使用单独提取的上游资料索引及随附的第三方许可。
