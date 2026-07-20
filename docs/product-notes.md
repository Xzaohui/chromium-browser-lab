# Arc / Zen 产品特性总结

调研时间：2026-07-20

## Arc Browser

Arc 是 Chromium 系浏览器，重点不是传统顶部标签栏，而是把浏览器重构成一个以工作流为中心的桌面环境。

核心特点：

- Spaces：不同上下文的浏览区域，每个 Space 有自己的 pinned 区、unpinned 区、主题和图标。
- Profiles：把登录、Cookie、历史、缓存、扩展、设置等隔离到不同 Profile，并可绑定到一个或多个 Space。
- 垂直侧边栏：标签、固定标签、Space 切换都集中在侧边栏。
- Split View：一个窗口中同时查看多个标签，并且分屏本身也可以作为侧边栏中的项目保留。
- Command Bar：用键盘创建标签、搜索、执行动作、移动标签、打开设置等。
- Little Arc / Peek：外部链接或临时查看可以轻量打开，不打乱主工作区。
- Boosts：按网站自定义外观和体验，偏向“编辑互联网”的产品表达。
- Air Traffic Control：按链接规则把页面自动路由到指定 Space。
- 设计气质：强组织感、低干扰、工作流优先、重键盘和动画细节。

注意：Arc 官网在 2026 年 7 月仍提供 Arc 下载，但也提示 Arc 主要接收 Chromium 更新，并将 Dia 作为下一阶段产品。

## Zen Browser

Zen Browser 是 Firefox 系底座，不是 Chromium。它仍然非常适合作为产品参考，因为它把 Firefox 体验重塑成更现代的垂直标签和工作区模型。

核心特点：

- Workspaces：用工作区组织项目和上下文。
- 垂直标签是核心设计，官方 FAQ 表示近期不会支持水平标签。
- Compact Mode：隐藏侧边栏/工具栏，在需要时再显示，强调更大的网页可视区域。
- Split View：支持多个标签并排显示，文档中提到最多可同时查看 4 个标签，并支持横向、纵向、网格布局。
- Glance：快速切换常用标签，减少在历史和标签列表中翻找。
- Mods / CSS Live Editing：强调用户自定义主题和浏览器外观。
- 设计气质：安静、私密、开源、可定制、少干扰。

## 对我们这个项目的启发

可以把两者拆成三层：

1. 信息架构：Spaces / Workspaces、Profiles、Pinned Tabs、Folders。
2. 交互模型：侧边栏、Command Bar、Split View、Peek / Glance、紧凑模式。
3. 个性化层：主题、网站 Boost、快捷键、自定义 CSS。

MVP 不应该一开始就改 Chromium 内核。更合理的是先用 Electron 验证“浏览器壳”和工作流，再决定是否进入 CEF 或 Chromium fork。

## 官方来源

- Arc 官网：https://arc.net/
- Arc Spaces 文档：https://resources.arc.net/hc/en-us/articles/19228064149143-Spaces-Distinct-Browsing-Areas
- Arc Profiles 文档：https://resources.arc.net/hc/en-us/articles/19227964556183-Profiles-Separate-Work-Personal-Browsing
- Arc Split View 文档：https://resources.arc.net/hc/en-us/articles/19335393146775-Split-View-View-Multiple-Tabs-at-Once
- Arc Boosts 文档：https://resources.arc.net/hc/en-us/articles/19212718608151-Boosts-Customize-Any-Website
- Zen 官网：https://zen-browser.app/
- Zen Split View 文档：https://docs.zen-browser.app/user-manual/split-view
- Zen FAQ：https://docs.zen-browser.app/faq
- Electron WebContentsView 文档：https://www.electronjs.org/docs/latest/api/web-contents-view
