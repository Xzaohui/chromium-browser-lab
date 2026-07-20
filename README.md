# Chromium Browser Lab

一个受 Arc Browser 和 Zen Browser 启发的 Chromium 桌面浏览器原型。第一版使用 Electron 作为 Chromium 宿主，重点验证产品交互，而不是直接 fork Chromium。

## 为什么先用 Electron

直接 fork Chromium 可以改内核和浏览器底层行为，但工程量非常大。这个项目先用 Electron 快速搭建：

- Chromium 渲染能力
- 独立桌面窗口
- 多 Space / 多 Profile 的浏览会话隔离
- 侧边栏标签管理
- 分屏浏览
- 紧凑模式
- 后续可迁移到更深的 Chromium fork 或 CEF 架构

Electron 官方已将 `BrowserView` 标记为 deprecated，并建议使用 `WebContentsView`。本项目第一版直接采用 `WebContentsView`。

## 快速启动

```bash
cd /Users/xuzaohui/Desktop/project/chromium-browser-lab
npm install
npm start
```

语法检查：

```bash
npm run check
```

## 第一版已经包含

- 左侧 Space 切换：Work、Personal、Research
- 每个 Space 使用独立 Chromium session partition，模拟 Arc 的 Profile 隔离
- 侧边栏标签列表、激活、关闭、新建
- 顶部地址栏导航
- 后退、前进、刷新、停止加载
- 横向/纵向分屏
- 紧凑侧边栏
- 当前状态持久化到 Electron `userData/session.json`
- 新窗口链接自动转为新标签

## 下一步路线

1. 加入真正的书签、历史和下载中心。
2. 增加 Command Bar，支持搜索标签、执行动作、移动标签到 Space。
3. 做 Arc 风格的 pinned tabs / favorites / folders。
4. 做 Zen 风格的 hover compact mode、Glance、可配置快捷键。
5. 增加 Boosts 类能力：按域名注入 CSS / JS，自定义网站外观。
6. 增加同步层：先本地 JSON，再 SQLite，最后云同步。
7. 如需更深内核能力，再评估 CEF 或 Chromium fork。

## 参考调研

详见 [docs/product-notes.md](docs/product-notes.md) 和 [docs/architecture.md](docs/architecture.md)。
