# 技术架构草案

## 当前选择

第一阶段使用 Electron + WebContentsView。

原因：

- Electron 自带 Chromium，适合快速验证浏览器产品形态。
- WebContentsView 比 BrowserView 更新，后续更容易跟随 Electron/Chromium 变化。
- 每个标签页可以拥有自己的 WebContentsView，便于做分屏、悬浮预览、临时窗口。
- `partition: persist:<profileId>` 可以让不同 Space/Profile 拥有独立 Cookie、缓存、登录态。

## 进程模型

- Main process：窗口、WebContentsView、标签状态、Space/Profile、持久化。
- Chrome UI views：侧边栏和顶部工具栏，各自是受控的本地 HTML view。
- Page views：真实网页内容，每个 tab 一个 WebContentsView。

## 状态模型

```text
AppState
  activeSpaceId
  compact
  split
  spaces[]
    id
    name
    theme
    profileId
    activeTabId
    tabs[]
      id
      title
      url
      favicon
      isPinned
      isFavorite
      isLoading
```

## 已实现的 IPC 动作

- `new-tab`
- `close-tab`
- `activate-tab`
- `navigate`
- `back`
- `forward`
- `reload`
- `stop`
- `switch-space`
- `new-space`
- `toggle-compact`
- `split`
- `clear-split`
- `devtools`

## 后续可替换底座

如果产品形态验证成功，可以按控制力递增迁移：

1. Electron：最快做产品迭代。
2. CEF：更原生，适合 C++/Swift/Qt 壳。
3. Chromium fork：最高控制力，可以深入改网络栈、权限、同步、扩展系统、UI 框架和安全策略。

## 风险点

- Electron 不是完整浏览器发行版，扩展商店、同步、密码管理、安全更新策略都需要额外设计。
- 真正要做可发布浏览器，需要处理自动更新、沙箱、权限提示、下载安全、证书错误、崩溃上报、隐私政策。
- 如果目标是“改内核”，Electron 只能作为原型，不是最终架构。
