const api = window.browserLab;
const app = document.querySelector("#app");
const params = new URLSearchParams(window.location.search);
const surface = params.get("surface") || "sidebar";
let currentState = null;

api.onState((state) => {
  currentState = state;
  render();
});

api.invoke("ui-ready", { surface }).then((state) => {
  currentState = state;
  render();
});

function activeSpace() {
  return currentState?.spaces.find(
    (space) => space.id === currentState.activeSpaceId
  );
}

function activeTab() {
  const space = activeSpace();
  return space?.tabs.find((tab) => tab.id === space.activeTabId);
}

function domainFromUrl(url) {
  if (!url || url === "lab://home") {
    return "Start";
  }
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

function initials(value) {
  return String(value || "T")
    .trim()
    .slice(0, 1)
    .toUpperCase();
}

function render() {
  if (!currentState) {
    app.innerHTML = "";
    return;
  }

  document.documentElement.style.setProperty(
    "--accent",
    activeSpace()?.theme || "#2f7d6d"
  );

  if (surface === "toolbar") {
    renderToolbar();
  } else {
    renderSidebar();
  }
}

function renderSidebar() {
  const space = activeSpace();
  const tabs = space?.tabs || [];
  app.innerHTML = `
    <section class="sidebar ${currentState.compact ? "compact" : ""}">
      <header class="brand">
        <div class="brand-mark"></div>
        <div class="brand-copy">
          <div class="brand-title">Browser Lab</div>
          <div class="brand-meta">Chromium workflow prototype</div>
        </div>
      </header>

      <nav class="space-list" aria-label="Spaces">
        ${currentState.spaces
          .map(
            (item) => `
              <button class="space-button ${item.id === space?.id ? "active" : ""}"
                data-action="switch-space"
                data-space-id="${item.id}"
                title="${item.name}">
                <span class="space-dot" style="background:${item.theme}"></span>
              </button>
            `
          )
          .join("")}
      </nav>

      <section class="tabs">
        <div class="tab-section-label">
          <span>${space?.name || "Space"}</span>
          <span>${tabs.length}</span>
        </div>
        <div class="tab-list">
          ${tabs.map(renderTab).join("")}
        </div>
      </section>

      <footer class="sidebar-actions">
        <button class="action-button" data-action="new-tab">
          <span class="wide-only">New Tab</span>
          <span class="compact-only">+</span>
        </button>
        <button class="action-button" data-action="toggle-compact">
          <span class="wide-only">${currentState.compact ? "Expand" : "Compact"}</span>
          <span class="compact-only">[]</span>
        </button>
      </footer>
    </section>
  `;
}

function renderTab(tab) {
  const space = activeSpace();
  const isActive = tab.id === space?.activeTabId;
  const favicon = tab.favicon
    ? `<img src="${tab.favicon}" alt="" />`
    : `<span>${initials(tab.title || domainFromUrl(tab.url))}</span>`;
  const title = tab.isLoading ? `${tab.title || "Loading"}...` : tab.title;

  return `
    <article class="tab ${isActive ? "active" : ""}" data-action="activate-tab" data-tab-id="${tab.id}">
      <div class="tab-favicon">${favicon}</div>
      <div class="tab-copy">
        <div class="tab-title">${escapeHtml(title || "New Tab")}</div>
        <div class="tab-url">${escapeHtml(domainFromUrl(tab.url))}</div>
      </div>
      <button class="tab-action" data-action="close-tab" data-tab-id="${tab.id}" title="Close">x</button>
    </article>
  `;
}

function renderToolbar() {
  const space = activeSpace();
  const tab = activeTab();
  const isSplit = Boolean(currentState.split);
  const url = tab?.url || "lab://home";

  app.innerHTML = `
    <section class="toolbar">
      <div class="toolbar-group">
        <button class="toolbar-button" data-action="back" title="Back" ${tab?.canGoBack ? "" : "disabled"}>&lt;</button>
        <button class="toolbar-button" data-action="forward" title="Forward" ${tab?.canGoForward ? "" : "disabled"}>&gt;</button>
        <button class="toolbar-button" data-action="${tab?.isLoading ? "stop" : "reload"}" title="${tab?.isLoading ? "Stop" : "Reload"}">
          ${tab?.isLoading ? "x" : "R"}
        </button>
      </div>

      <form class="address-form" data-action="navigate">
        <label class="address-wrap">
          <input class="address-input" name="address" value="${escapeAttribute(url)}" spellcheck="false" />
          <button class="go-button" type="submit">Go</button>
        </label>
      </form>

      <div class="toolbar-group">
        <div class="active-context" title="${escapeAttribute(space?.name || "")}">
          <span class="context-dot"></span>
          <span class="context-title">${escapeHtml(space?.name || "Space")}</span>
        </div>
        <button class="toolbar-button" data-action="split-horizontal" title="Horizontal Split">H</button>
        <button class="toolbar-button" data-action="split-vertical" title="Vertical Split">V</button>
        <button class="toolbar-button" data-action="${isSplit ? "clear-split" : "new-tab"}" title="${isSplit ? "Exit Split" : "New Tab"}">
          ${isSplit ? "1" : "+"}
        </button>
        <button class="toolbar-button" data-action="devtools" title="DevTools">D</button>
      </div>
    </section>
  `;

  const input = app.querySelector(".address-input");
  input?.addEventListener("focus", () => input.select());
}

app.addEventListener("click", (event) => {
  const button = event.target.closest("[data-action]");
  if (!button) {
    return;
  }

  const action = button.dataset.action;
  event.stopPropagation();

  if (action === "switch-space") {
    api.invoke("switch-space", { spaceId: button.dataset.spaceId });
    return;
  }

  if (action === "activate-tab") {
    api.invoke("activate-tab", { tabId: button.dataset.tabId });
    return;
  }

  if (action === "close-tab") {
    api.invoke("close-tab", { tabId: button.dataset.tabId });
    return;
  }

  if (action === "new-tab") {
    api.invoke("new-tab");
    return;
  }

  if (action === "toggle-compact") {
    api.invoke("toggle-compact");
    return;
  }

  if (action === "back" || action === "forward" || action === "reload") {
    api.invoke(action);
    return;
  }

  if (action === "stop" || action === "clear-split" || action === "devtools") {
    api.invoke(action);
    return;
  }

  if (action === "split-horizontal") {
    api.invoke("split", { orientation: "horizontal" });
    return;
  }

  if (action === "split-vertical") {
    api.invoke("split", { orientation: "vertical" });
  }
});

app.addEventListener("submit", (event) => {
  const form = event.target.closest("[data-action='navigate']");
  if (!form) {
    return;
  }
  event.preventDefault();
  const input = new FormData(form).get("address");
  api.invoke("navigate", { input });
});

function escapeHtml(value) {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function escapeAttribute(value) {
  return escapeHtml(value).replace(/`/g, "&#096;");
}
