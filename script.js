// ============================================================
// THE FINVOCATES — shared script
// ============================================================
const GITHUB_USER = "Tejasis17";
const GITHUB_REPO = "thefinvocates-site";
const ARTICLES_FOLDER = "articles";
const BRANCH = "main";

// ---------- helpers ----------

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Friendly display titles for lowercase SEO slugs */
const ARTICLE_TITLES = {
  "rbi-commercial-banks-kyc-directions-2025-summary.html": "RBI Commercial Banks KYC Directions, 2025 (Nov 2026 Update)"
};

/** "RBI-Master-Direction-KYC-2026.pdf" -> "RBI Master Direction KYC 2026" */
function humanizeFilename(filename) {
  const noExt = filename.replace(/\.[^/.]+$/, "");
  return noExt
    .replace(/[-_]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function titleFromFilename(filename) {
  return ARTICLE_TITLES[filename.toLowerCase()] || humanizeFilename(filename);
}

function kindFromFilename(filename) {
  if (/\.pdf$/i.test(filename)) return "PDF";
  if (/\.(md|markdown|html?)$/i.test(filename)) return "ARTICLE";
  return "FILE";
}

function linkAttrsForItem(item, folder) {
  const kind = kindFromFilename(item.name);
  const isPdf = kind === "PDF";
  const isHtml = /\.html?$/i.test(item.name);
  const safeName = escapeHtml(item.name);
  const rawHref = isPdf
    ? item.download_url
    : isHtml
      ? `/${folder}/${encodeURIComponent(item.name)}`
      : item.html_url;
  const href = escapeHtml(rawHref);
  const attrs = isPdf
    ? `download="${safeName}"`
    : isHtml
      ? ""
      : `target="_blank" rel="noopener"`;
  const label = isPdf ? "Download PDF ↓" : isHtml ? "Read article →" : "Read on GitHub →";
  return { kind: escapeHtml(kind), href, attrs, label };
}

function formatFileDate(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(d)) return "";
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

// ---------- GitHub folder → card feed ----------

async function fetchFolderContents(folder) {
  const url = `https://api.github.com/repos/${GITHUB_USER}/${GITHUB_REPO}/contents/${folder}?ref=${BRANCH}`;
  const res = await fetch(url, { headers: { Accept: "application/vnd.github+json" } });
  if (!res.ok) throw new Error(`GitHub API responded ${res.status}`);
  const data = await res.json();
  if (!Array.isArray(data)) throw new Error("Unexpected response shape");
  return data
    .filter((item) => item.type === "file" && !item.name.startsWith(".") && item.name.toLowerCase() !== "readme.md")
    .sort((a, b) => b.name.localeCompare(a.name));
}

function cardHTML(item, folder = ARTICLES_FOLDER) {
  const title = escapeHtml(titleFromFilename(item.name));
  const { kind, href, attrs, label } = linkAttrsForItem(item, folder);
  return `
    <a class="card reveal" href="${href}"${attrs ? ` ${attrs}` : ""}>
      <span class="kind">${kind}</span>
      <span class="title">${title}</span>
      <span class="meta">${label}</span>
    </a>`;
}

function miniItemHTML(item, folder = ARTICLES_FOLDER) {
  const title = escapeHtml(titleFromFilename(item.name));
  const { kind, href, attrs } = linkAttrsForItem(item, folder);
  return `
    <a class="mega-item" href="${href}"${attrs ? ` ${attrs}` : ""}>
      <span class="mi-title">${title}</span>
      <span class="mi-meta">${kind}</span>
    </a>`;
}

async function renderFolderFeed({ folder, gridSelector, megaSelector, limit = 3, emptyLabel = "content", useGitHubApi = false }) {
  const grid = gridSelector ? document.querySelector(gridSelector) : null;
  const mega = megaSelector ? document.querySelector(megaSelector) : null;
  const megaAll = mega && mega.querySelector(".mega-all") ? mega.querySelector(".mega-all").outerHTML : "";

  // Serve hardcoded static article HTML by default (avoids unauthenticated api.github.com HTTP 403 rate limits)
  if (!useGitHubApi) {
    observeReveals();
    return;
  }

  try {
    const items = await fetchFolderContents(folder);

    if (items.length === 0) {
      if (grid) grid.innerHTML = `<div class="empty-state">No ${escapeHtml(emptyLabel)} posted yet. Check back soon.</div>`;
      if (mega && !mega.querySelector("a.mega-item")) {
        mega.innerHTML = `<div class="mega-item"><span class="mi-title">Nothing posted yet</span></div>${megaAll}`;
      }
      return;
    }

    if (grid) grid.innerHTML = items.map((item) => cardHTML(item, folder)).join("");
    if (mega) mega.innerHTML = items.slice(0, limit).map((item) => miniItemHTML(item, folder)).join("") + megaAll;

    observeReveals();
  } catch (err) {
    console.error("Could not load feed:", err);
    if (grid) {
      grid.innerHTML = `<div class="empty-state">Articles are loading slowly, please refresh.</div>`;
    }
    if (mega && !mega.querySelector("a.mega-item")) {
      mega.innerHTML = `<div class="mega-item"><span class="mi-title">Feed temporarily unavailable</span></div>${megaAll}`;
    }
  }
}

// ---------- scroll reveal ----------

function observeReveals() {
  const els = document.querySelectorAll(".reveal:not(.in)");
  if (!("IntersectionObserver" in window)) {
    els.forEach((el) => el.classList.add("in"));
    return;
  }
  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("in");
          io.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.12 }
  );
  els.forEach((el) => io.observe(el));
}

// ---------- touch, mobile hamburger & keyboard nav support ----------

function setupNavSupport() {
  const header = document.querySelector("header.site-header");
  const nav = header ? header.querySelector("nav.main-nav") : null;
  const navRow = header ? header.querySelector(".nav-row") : null;
  const items = document.querySelectorAll(".nav-item");
  const mobileMQ = window.matchMedia("(max-width: 820px)");

  // Mark active page link for screen readers
  const path = window.location.pathname.replace(/\/index\.html$/, "/");
  items.forEach((item) => {
    const trigger = item.querySelector(".nav-trigger");
    if (!trigger) return;
    const href = trigger.getAttribute("href") || "";
    const normalized = href.replace(/\/index\.html$/, "/");
    if (normalized && (path === normalized || (normalized !== "/" && path.startsWith(normalized.replace(/\.html$/, ""))))) {
      trigger.setAttribute("aria-current", "page");
    }
  });

  // Inject accessible mobile hamburger toggle & submenu chevrons
  let toggleBtn = header ? header.querySelector(".nav-toggle") : null;
  if (header && nav && navRow && !toggleBtn) {
    if (!nav.id) nav.id = "primary-nav";
    header.classList.add("js-nav-ready");

    toggleBtn = document.createElement("button");
    toggleBtn.type = "button";
    toggleBtn.className = "nav-toggle";
    toggleBtn.setAttribute("aria-expanded", "false");
    toggleBtn.setAttribute("aria-controls", nav.id);
    toggleBtn.setAttribute("aria-label", "Open navigation menu");
    toggleBtn.innerHTML = `<span class="nav-toggle-bars" aria-hidden="true"><span></span><span></span><span></span></span>`;
    navRow.insertBefore(toggleBtn, nav);

    toggleBtn.addEventListener("click", () => {
      const open = header.classList.toggle("nav-open");
      toggleBtn.setAttribute("aria-expanded", String(open));
      toggleBtn.setAttribute("aria-label", open ? "Close navigation menu" : "Open navigation menu");
      if (!open) items.forEach((i) => i.classList.remove("open"));
    });

    items.forEach((item) => {
      const trigger = item.querySelector(".nav-trigger");
      const mega = item.querySelector(".mega");
      if (trigger && mega && !item.querySelector(".nav-subtoggle")) {
        const subBtn = document.createElement("button");
        subBtn.type = "button";
        subBtn.className = "nav-subtoggle";
        subBtn.setAttribute("aria-expanded", "false");
        subBtn.setAttribute("aria-label", `Toggle ${trigger.textContent.trim()} submenu`);
        subBtn.textContent = "▾";
        subBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          const willOpen = !item.classList.contains("open");
          items.forEach((i) => {
            i.classList.remove("open");
            const b = i.querySelector(".nav-subtoggle");
            if (b) b.setAttribute("aria-expanded", "false");
          });
          if (willOpen) {
            item.classList.add("open");
            subBtn.setAttribute("aria-expanded", "true");
          }
        });
        item.insertBefore(subBtn, mega);
      }
    });
  }

  function closeAllMenus(returnFocusToToggle) {
    items.forEach((i) => {
      i.classList.remove("open");
      const b = i.querySelector(".nav-subtoggle");
      if (b) b.setAttribute("aria-expanded", "false");
    });
    if (header && toggleBtn && header.classList.contains("nav-open")) {
      header.classList.remove("nav-open");
      toggleBtn.setAttribute("aria-expanded", "false");
      toggleBtn.setAttribute("aria-label", "Open navigation menu");
      if (returnFocusToToggle) toggleBtn.focus();
    }
  }

  items.forEach((item) => {
    const trigger = item.querySelector(".nav-trigger");
    if (!trigger) return;
    trigger.addEventListener("click", (e) => {
      if (mobileMQ.matches) {
        // Never hide nav.main-nav synchronously during a cross-page tap,
        // or mobile browsers can cancel navigation before following href.
        const href = trigger.getAttribute("href") || "";
        if (href.startsWith("#") || (href.includes("#") && href.split("#")[0] === window.location.pathname)) {
          setTimeout(() => closeAllMenus(false), 120);
        }
        return;
      }
      const isTouch = window.matchMedia("(hover: none)").matches;
      const mega = item.querySelector(".mega");
      if (isTouch && mega) {
        const isOpen = item.classList.contains("open");
        items.forEach((i) => i.classList.remove("open"));
        if (!isOpen) {
          e.preventDefault();
          item.classList.add("open");
        }
      }
    });

    item.querySelectorAll(".mega a").forEach((link) => {
      link.addEventListener("click", () => {
        if (mobileMQ.matches) {
          const href = link.getAttribute("href") || "";
          if (href.startsWith("#") || (href.includes("#") && href.split("#")[0] === window.location.pathname)) {
            setTimeout(() => closeAllMenus(false), 120);
          }
        }
      });
    });
  });

  document.addEventListener("click", (e) => {
    if (!e.target.closest("header.site-header")) {
      closeAllMenus(false);
    }
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      closeAllMenus(true);
      if (document.activeElement && document.activeElement.closest(".nav-item")) {
        document.activeElement.blur();
      }
    }
  });
}

document.addEventListener("DOMContentLoaded", () => {
  observeReveals();
  setupNavSupport();
});
