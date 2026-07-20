const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { randomUUID } = require("node:crypto");
const {
  app,
  BaseWindow,
  WebContentsView,
  ipcMain,
  Menu,
  shell
} = require("electron");

const UI_WIDTH = 286;
const COMPACT_UI_WIDTH = 72;
const TOOLBAR_HEIGHT = 64;
const HIDDEN_BOUNDS = { x: -20000, y: -20000, width: 1, height: 1 };

const START_PAGE = pathToFileURL(
  path.join(__dirname, "../start/start.html")
).toString();

let mainWindow;
let sidebarView;
let toolbarView;
let sessionPath;
const pageViews = new Map();
let saveTimer = null;

const state = {
  activeSpaceId: "space-work",
  compact: false,
  split: null,
  spaces: []
};

function seedState() {
  state.activeSpaceId = "space-work";
  state.compact = false;
  state.split = null;
  state.spaces = [
    {
      id: "space-work",
      name: "Work",
      theme: "#2f7d6d",
      profileId: "profile-work",
      activeTabId: null,
      tabs: []
    },
    {
      id: "space-personal",
      name: "Personal",
      theme: "#9a5f2f",
      profileId: "profile-personal",
      activeTabId: null,
      tabs: []
    },
    {
      id: "space-research",
      name: "Research",
      theme: "#6654a8",
      profileId: "profile-research",
      activeTabId: null,
      tabs: []
    }
  ];
}

function loadSavedState() {
  try {
    if (!fs.existsSync(sessionPath)) {
      seedState();
      return;
    }

    const saved = JSON.parse(fs.readFileSync(sessionPath, "utf8"));
    state.activeSpaceId = saved.activeSpaceId || "space-work";
    state.compact = Boolean(saved.compact);
    state.split = saved.split || null;
    state.spaces = Array.isArray(saved.spaces) ? saved.spaces : [];

    if (state.spaces.length === 0) {
      seedState();
    }
  } catch {
    seedState();
  }
}

function persistStateSoon() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    const snapshot = {
      activeSpaceId: state.activeSpaceId,
      compact: state.compact,
      split: state.split,
      spaces: state.spaces.map((space) => ({
        ...space,
        tabs: space.tabs.map((tab) => ({
          id: tab.id,
          title: tab.title,
          url: toPublicUrl(tab.url),
          favicon: tab.favicon,
          isPinned: tab.isPinned,
          isFavorite: tab.isFavorite,
          isLoading: false
        }))
      }))
    };

    try {
      fs.writeFileSync(sessionPath, JSON.stringify(snapshot, null, 2));
    } catch {
      // Persistence failure should never break browsing.
    }
  }, 250);
}

function toPublicUrl(url) {
  if (!url || url === START_PAGE) {
    return "lab://home";
  }
  return url;
}

function normalizeNavigationInput(input) {
  const raw = String(input || "").trim();
  if (!raw || raw === "lab://home") {
    return START_PAGE;
  }
  if (/^[a-z][a-z0-9+.-]*:/i.test(raw)) {
    return raw;
  }
  if (raw.includes(".") && !raw.includes(" ")) {
    return `https://${raw}`;
  }
  return `https://duckduckgo.com/?q=${encodeURIComponent(raw)}`;
}

function getSpace(spaceId = state.activeSpaceId) {
  return state.spaces.find((space) => space.id === spaceId) || state.spaces[0];
}

function getTab(tabId) {
  for (const space of state.spaces) {
    const tab = space.tabs.find((candidate) => candidate.id === tabId);
    if (tab) {
      return { space, tab };
    }
  }
  return { space: null, tab: null };
}

function getActiveTab() {
  const space = getSpace();
  if (!space) {
    return { space: null, tab: null };
  }
  return { space, tab: space.tabs.find((tab) => tab.id === space.activeTabId) };
}

function serializeState() {
  return {
    activeSpaceId: state.activeSpaceId,
    compact: state.compact,
    split: state.split,
    spaces: state.spaces.map((space) => ({
      id: space.id,
      name: space.name,
      theme: space.theme,
      profileId: space.profileId,
      activeTabId: space.activeTabId,
      tabs: space.tabs.map((tab) => {
        const view = pageViews.get(tab.id);
        const contents = view?.webContents;
        return {
          id: tab.id,
          title: tab.title || "New Tab",
          url: toPublicUrl(tab.url),
          favicon: tab.favicon,
          isPinned: Boolean(tab.isPinned),
          isFavorite: Boolean(tab.isFavorite),
          isLoading: Boolean(tab.isLoading),
          canGoBack: canGoBack(contents),
          canGoForward: canGoForward(contents)
        };
      })
    }))
  };
}

function canGoBack(contents) {
  return Boolean(contents?.navigationHistory?.canGoBack());
}

function canGoForward(contents) {
  return Boolean(contents?.navigationHistory?.canGoForward());
}

function goBack(contents) {
  if (canGoBack(contents)) {
    contents.navigationHistory.goBack();
  }
}

function goForward(contents) {
  if (canGoForward(contents)) {
    contents.navigationHistory.goForward();
  }
}

function broadcastState() {
  const snapshot = serializeState();
  for (const view of [sidebarView, toolbarView]) {
    if (view && !view.webContents.isDestroyed()) {
      view.webContents.send("browser:state", snapshot);
    }
  }
  persistStateSoon();
}

function createChromeView(surface) {
  const view = new WebContentsView({
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      devTools: true
    }
  });

  mainWindow.contentView.addChildView(view);
  view.webContents.loadFile(path.join(__dirname, "../renderer/index.html"), {
    query: { surface }
  });
  return view;
}

function createPageView(tab) {
  const view = new WebContentsView({
    webPreferences: {
      partition: `persist:${tab.profileId}`,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      devTools: true
    }
  });

  pageViews.set(tab.id, view);
  mainWindow.contentView.addChildView(view);

  const contents = view.webContents;
  contents.setWindowOpenHandler(({ url }) => {
    createTab(tab.spaceId, url, { activate: true });
    return { action: "deny" };
  });

  contents.on("did-start-loading", () => {
    tab.isLoading = true;
    broadcastState();
  });

  contents.on("did-stop-loading", () => {
    tab.isLoading = false;
    tab.url = contents.getURL() || tab.url;
    broadcastState();
  });

  contents.on("did-navigate", (_event, url) => {
    tab.url = url;
    broadcastState();
  });

  contents.on("did-navigate-in-page", (_event, url) => {
    tab.url = url;
    broadcastState();
  });

  contents.on("page-title-updated", (_event, title) => {
    tab.title = title || tab.title;
    broadcastState();
  });

  contents.on("page-favicon-updated", (_event, favicons) => {
    tab.favicon = favicons?.[0] || tab.favicon;
    broadcastState();
  });

  contents.on("will-navigate", (_event, url) => {
    tab.url = url;
    broadcastState();
  });

  return view;
}

function createTab(spaceId, url = START_PAGE, options = {}) {
  const space = getSpace(spaceId);
  if (!space) {
    return null;
  }

  const tab = {
    id: options.id || randomUUID(),
    spaceId: space.id,
    profileId: space.profileId,
    title: options.title || "New Tab",
    url: normalizeNavigationInput(url),
    favicon: options.favicon || null,
    isPinned: Boolean(options.isPinned),
    isFavorite: Boolean(options.isFavorite),
    isLoading: false
  };

  space.tabs.push(tab);
  const view = createPageView(tab);
  view.webContents.loadURL(tab.url);

  if (options.activate !== false) {
    space.activeTabId = tab.id;
    state.activeSpaceId = space.id;
    if (!state.split?.tabIds.includes(tab.id)) {
      state.split = null;
    }
  }

  layoutViews();
  broadcastState();
  return tab;
}

function restoreTabs() {
  for (const space of state.spaces) {
    space.tabs = Array.isArray(space.tabs) ? space.tabs : [];
    const savedTabs = [...space.tabs];
    space.tabs = [];

    if (savedTabs.length === 0) {
      createTab(space.id, START_PAGE, { activate: false });
    } else {
      for (const saved of savedTabs) {
        createTab(space.id, saved.url || START_PAGE, {
          id: saved.id || randomUUID(),
          title: saved.title,
          favicon: saved.favicon,
          isPinned: saved.isPinned,
          isFavorite: saved.isFavorite,
          activate: false
        });
      }
    }

    if (!space.tabs.some((tab) => tab.id === space.activeTabId)) {
      space.activeTabId = space.tabs[0]?.id || null;
    }
  }

  if (!getSpace(state.activeSpaceId)) {
    state.activeSpaceId = state.spaces[0]?.id || null;
  }

  layoutViews();
  broadcastState();
}

function activateTab(tabId) {
  const { space, tab } = getTab(tabId);
  if (!space || !tab) {
    return;
  }
  state.activeSpaceId = space.id;
  space.activeTabId = tab.id;
  if (!state.split?.tabIds.includes(tab.id)) {
    state.split = null;
  }
  layoutViews();
  broadcastState();
}

function closeTab(tabId) {
  const { space, tab } = getTab(tabId);
  if (!space || !tab) {
    return;
  }

  const view = pageViews.get(tab.id);
  if (view) {
    try {
      mainWindow.contentView.removeChildView(view);
      view.webContents.close({ waitForBeforeUnload: false });
    } catch {
      // Closing a crashed or already detached WebContents is harmless here.
    }
    pageViews.delete(tab.id);
  }

  space.tabs = space.tabs.filter((candidate) => candidate.id !== tab.id);
  if (state.split?.tabIds.includes(tab.id)) {
    state.split = null;
  }

  if (space.activeTabId === tab.id) {
    space.activeTabId = space.tabs[0]?.id || null;
  }

  if (space.tabs.length === 0) {
    createTab(space.id, START_PAGE, { activate: true });
    return;
  }

  layoutViews();
  broadcastState();
}

function navigateActive(input) {
  const { tab } = getActiveTab();
  if (!tab) {
    createTab(state.activeSpaceId, input || START_PAGE, { activate: true });
    return;
  }

  const target = normalizeNavigationInput(input);
  const view = pageViews.get(tab.id);
  tab.url = target;
  view?.webContents.loadURL(target);
  broadcastState();
}

function withActiveContents(callback) {
  const { tab } = getActiveTab();
  const contents = tab ? pageViews.get(tab.id)?.webContents : null;
  if (contents && !contents.isDestroyed()) {
    callback(contents, tab);
  }
}

function switchSpace(spaceId) {
  if (!getSpace(spaceId)) {
    return;
  }
  state.activeSpaceId = spaceId;
  state.split = null;
  layoutViews();
  broadcastState();
}

function createSpace(name) {
  const id = `space-${randomUUID()}`;
  const palette = ["#2f7d6d", "#8f4c5a", "#6654a8", "#b08438", "#41767f"];
  const space = {
    id,
    name: name || `Space ${state.spaces.length + 1}`,
    theme: palette[state.spaces.length % palette.length],
    profileId: `profile-${id}`,
    activeTabId: null,
    tabs: []
  };
  state.spaces.push(space);
  createTab(space.id, START_PAGE, { activate: true });
}

function startSplit(orientation) {
  const { space, tab } = getActiveTab();
  if (!space || !tab) {
    return;
  }

  const partner =
    space.tabs.find((candidate) => candidate.id !== tab.id) ||
    createTab(space.id, START_PAGE, { activate: false });

  state.split = {
    orientation: orientation || "horizontal",
    tabIds: [tab.id, partner.id]
  };
  layoutViews();
  broadcastState();
}

function layoutViews() {
  if (!mainWindow || !sidebarView || !toolbarView) {
    return;
  }

  const bounds = mainWindow.getBounds();
  const sidebarWidth = state.compact ? COMPACT_UI_WIDTH : UI_WIDTH;
  const contentX = sidebarWidth;
  const contentY = TOOLBAR_HEIGHT;
  const contentWidth = Math.max(1, bounds.width - sidebarWidth);
  const contentHeight = Math.max(1, bounds.height - TOOLBAR_HEIGHT);

  sidebarView.setBounds({
    x: 0,
    y: 0,
    width: sidebarWidth,
    height: bounds.height
  });
  toolbarView.setBounds({
    x: contentX,
    y: 0,
    width: contentWidth,
    height: TOOLBAR_HEIGHT
  });

  for (const view of pageViews.values()) {
    view.setBounds(HIDDEN_BOUNDS);
  }

  const { space } = getActiveTab();
  if (!space) {
    return;
  }

  const activeIds = getVisibleTabIds(space);
  if (activeIds.length === 0) {
    return;
  }

  if (activeIds.length === 1) {
    pageViews.get(activeIds[0])?.setBounds({
      x: contentX,
      y: contentY,
      width: contentWidth,
      height: contentHeight
    });
    return;
  }

  const gap = 8;
  const first = pageViews.get(activeIds[0]);
  const second = pageViews.get(activeIds[1]);

  if (state.split?.orientation === "vertical") {
    const topHeight = Math.floor((contentHeight - gap) / 2);
    first?.setBounds({
      x: contentX,
      y: contentY,
      width: contentWidth,
      height: topHeight
    });
    second?.setBounds({
      x: contentX,
      y: contentY + topHeight + gap,
      width: contentWidth,
      height: contentHeight - topHeight - gap
    });
    return;
  }

  const leftWidth = Math.floor((contentWidth - gap) / 2);
  first?.setBounds({
    x: contentX,
    y: contentY,
    width: leftWidth,
    height: contentHeight
  });
  second?.setBounds({
    x: contentX + leftWidth + gap,
    y: contentY,
    width: contentWidth - leftWidth - gap,
    height: contentHeight
  });
}

function getVisibleTabIds(space) {
  if (state.split?.tabIds?.length > 1) {
    const ids = state.split.tabIds.filter((id) =>
      space.tabs.some((tab) => tab.id === id)
    );
    if (ids.length > 1) {
      return ids.slice(0, 2);
    }
  }
  return space.activeTabId ? [space.activeTabId] : [];
}

function installMenu() {
  const template = [
    {
      label: "File",
      submenu: [
        {
          label: "New Tab",
          accelerator: "CmdOrCtrl+T",
          click: () => createTab(state.activeSpaceId, START_PAGE, { activate: true })
        },
        {
          label: "Close Tab",
          accelerator: "CmdOrCtrl+W",
          click: () => {
            const { tab } = getActiveTab();
            if (tab) {
              closeTab(tab.id);
            }
          }
        },
        { type: "separator" },
        { role: "quit" }
      ]
    },
    {
      label: "View",
      submenu: [
        { role: "reload" },
        { role: "toggleDevTools" },
        { type: "separator" },
        {
          label: "Toggle Compact Sidebar",
          accelerator: "CmdOrCtrl+Shift+S",
          click: () => {
            state.compact = !state.compact;
            layoutViews();
            broadcastState();
          }
        }
      ]
    }
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

async function handleAction(_event, message) {
  const { action, payload = {} } = message || {};

  switch (action) {
    case "ui-ready":
      break;
    case "new-tab":
      createTab(state.activeSpaceId, payload.url || START_PAGE, { activate: true });
      break;
    case "close-tab":
      closeTab(payload.tabId);
      break;
    case "activate-tab":
      activateTab(payload.tabId);
      break;
    case "navigate":
      navigateActive(payload.input);
      break;
    case "back":
      withActiveContents((contents) => goBack(contents));
      break;
    case "forward":
      withActiveContents((contents) => goForward(contents));
      break;
    case "reload":
      withActiveContents((contents) => contents.reload());
      break;
    case "stop":
      withActiveContents((contents) => contents.stop());
      break;
    case "switch-space":
      switchSpace(payload.spaceId);
      break;
    case "new-space":
      createSpace(payload.name);
      break;
    case "toggle-compact":
      state.compact = !state.compact;
      layoutViews();
      broadcastState();
      break;
    case "split":
      startSplit(payload.orientation);
      break;
    case "clear-split":
      state.split = null;
      layoutViews();
      broadcastState();
      break;
    case "devtools":
      withActiveContents((contents) => contents.openDevTools({ mode: "detach" }));
      break;
    case "external":
      if (payload.url) {
        shell.openExternal(payload.url);
      }
      break;
    default:
      break;
  }

  broadcastState();
  return serializeState();
}

async function createWindow() {
  sessionPath = path.join(app.getPath("userData"), "session.json");
  loadSavedState();

  mainWindow = new BaseWindow({
    width: 1280,
    height: 820,
    minWidth: 920,
    minHeight: 620,
    title: "Chromium Browser Lab",
    backgroundColor: "#f5f1e8",
    titleBarStyle: "hiddenInset",
    trafficLightPosition: { x: 18, y: 18 }
  });

  sidebarView = createChromeView("sidebar");
  toolbarView = createChromeView("toolbar");

  mainWindow.on("resize", layoutViews);
  mainWindow.on("close", () => {
    clearTimeout(saveTimer);
    persistStateSoon();
  });

  installMenu();
  restoreTabs();
  layoutViews();
}

app.whenReady().then(() => {
  ipcMain.handle("browser:action", handleAction);
  createWindow();

  app.on("activate", () => {
    if (BaseWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});
