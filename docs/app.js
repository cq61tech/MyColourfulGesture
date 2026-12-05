(function () {
  const REPO = "cq61tech/MyColourfulGesture";
  const RELEASE_FALLBACK = "https://github.com/" + REPO + "/releases";

  // 1) Slow blur-to-sharp reveal observer
  const reveals = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08, rootMargin: "0px 0px -30px 0px" }
    );
    reveals.forEach((el) => io.observe(el));
  } else {
    reveals.forEach((el) => el.classList.add("is-visible"));
  }

  requestAnimationFrame(() => {
    document.querySelectorAll(".hero .reveal").forEach((el) => {
      el.classList.add("is-visible");
    });
  });

  // 2) iOS spring press feedback
  document.querySelectorAll(".springable").forEach((el) => {
    el.addEventListener("pointerdown", () => el.classList.add("is-pressed"));
    const release = () => el.classList.remove("is-pressed");
    el.addEventListener("pointerup", release);
    el.addEventListener("pointercancel", release);
    el.addEventListener("pointerleave", release);
  });

  // 3) Interactive Gesture Pill preview controls
  const pill = document.getElementById("demoPill");
  document.querySelectorAll("[data-set-shape]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const shape = btn.getAttribute("data-set-shape");
      if (pill && shape) pill.setAttribute("data-shape", shape);
      document.querySelectorAll("[data-set-shape]").forEach((b) => b.classList.toggle("active", b === btn));
    });
  });

  document.querySelectorAll("[data-set-style]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const style = btn.getAttribute("data-set-style");
      if (pill && style) pill.setAttribute("data-style", style);
      document.querySelectorAll("[data-set-style]").forEach((b) => b.classList.toggle("active", b === btn));
    });
  });

  // 4) Modals (Links, Changelog, Lightbox)
  const linksModal = document.getElementById("linksModal");
  const changelogModal = document.getElementById("changelogModal");
  const lightboxModal = document.getElementById("lightboxModal");
  const lightboxImg = document.getElementById("lightboxImg");

  function openModal(modal) {
    if (!modal) return;
    modal.classList.add("open");
    modal.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
  }

  function closeModal(modal) {
    if (!modal) return;
    modal.classList.remove("open");
    modal.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
  }

  document.getElementById("openLinksBtn")?.addEventListener("click", () => openModal(linksModal));
  document.getElementById("openChangelogBtn")?.addEventListener("click", () => openModal(changelogModal));

  document.querySelectorAll("[data-close-modal]").forEach((btn) => {
    btn.addEventListener("click", () => closeModal(btn.closest(".modal-backdrop")));
  });

  [linksModal, changelogModal, lightboxModal].forEach((m) => {
    m?.addEventListener("click", (e) => {
      if (e.target === m) closeModal(m);
    });
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      [linksModal, changelogModal, lightboxModal].forEach(closeModal);
    }
  });

  document.querySelectorAll("[data-zoom-src]").forEach((wrap) => {
    wrap.addEventListener("click", () => {
      const src = wrap.getAttribute("data-zoom-src");
      const alt = wrap.getAttribute("data-zoom-alt") || "";
      if (src && lightboxImg) {
        lightboxImg.src = src;
        lightboxImg.alt = alt;
        openModal(lightboxModal);
      }
    });
  });

  // 5) Fetch latest GitHub release (falls back to latest pre-release if needed)
  function formatMB(bytes) {
    if (!bytes || bytes <= 0) return "";
    return (bytes / (1024 * 1024)).toFixed(1) + " MB";
  }

  function escapeHtml(str) {
    return str
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function renderMarkdownBasic(md) {
    if (!md) return "<p>No release notes published for this tag.</p>";
    const lines = md.replace(/\r\n/g, "\n").split("\n");
    let html = "";
    let inList = false;

    for (const raw of lines) {
      const line = raw.trim();
      if (!line) {
        if (inList) {
          html += "</ul>";
          inList = false;
        }
        continue;
      }
      if (/^#{1,3}\s+/.test(line)) {
        if (inList) {
          html += "</ul>";
          inList = false;
        }
        html += "<h4>" + escapeHtml(line.replace(/^#{1,3}\s+/, "")) + "</h4>";
      } else if (/^[-*]\s+/.test(line)) {
        if (!inList) {
          html += "<ul>";
          inList = true;
        }
        const item = escapeHtml(line.replace(/^[-*]\s+/, "")).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
        html += "<li>" + item + "</li>";
      } else {
        if (inList) {
          html += "</ul>";
          inList = false;
        }
        const p = escapeHtml(line).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
        html += "<p>" + p + "</p>";
      }
    }
    if (inList) html += "</ul>";
    return html;
  }

  async function loadLatestRelease() {
    const versionEl = document.getElementById("releaseVersion");
    const dateEl = document.getElementById("releaseDate");
    const relBtn = document.getElementById("dlRelease");
    const relMeta = document.getElementById("dlReleaseMeta");
    const dbgBtn = document.getElementById("dlDebug");
    const dbgMeta = document.getElementById("dlDebugMeta");
    const clTitle = document.getElementById("changelogTitle");
    const clBody = document.getElementById("changelogBody");

    try {
      let res = await fetch("https://api.github.com/repos/" + REPO + "/releases/latest", {
        headers: { Accept: "application/vnd.github+json" }
      });
      let data = null;
      if (res.ok) {
        data = await res.json();
      } else {
        const listRes = await fetch("https://api.github.com/repos/" + REPO + "/releases?per_page=1", {
          headers: { Accept: "application/vnd.github+json" }
        });
        if (!listRes.ok) throw new Error("API status " + listRes.status);
        const list = await listRes.json();
        data = Array.isArray(list) ? list[0] : null;
      }
      if (!data) throw new Error("No release data");

      const tag = data.tag_name || "Latest";
      const published = data.published_at ? data.published_at.slice(0, 10) : "";
      if (versionEl) versionEl.textContent = tag;
      if (dateEl && published) dateEl.textContent = "Released " + published;
      if (clTitle) clTitle.textContent = "Changelog (" + tag + ")";
      if (clBody) clBody.innerHTML = renderMarkdownBasic(data.body);

      const assets = Array.isArray(data.assets) ? data.assets : [];
      const apks = assets.filter((a) => /\.apk$/i.test(a.name || ""));
      const debugAsset = apks.find((a) => /debug/i.test(a.name));
      const releaseAsset = apks.find((a) => a !== debugAsset) || apks[0];

      if (releaseAsset && relBtn) {
        relBtn.href = releaseAsset.browser_download_url;
        if (relMeta) relMeta.textContent = "Universal APK · " + formatMB(releaseAsset.size);
      } else if (relBtn) {
        relBtn.href = data.html_url || RELEASE_FALLBACK;
      }

      if (debugAsset && dbgBtn) {
        dbgBtn.href = debugAsset.browser_download_url;
        if (dbgMeta) dbgMeta.textContent = "Non-shrunk build · " + formatMB(debugAsset.size);
      } else if (dbgBtn) {
        dbgBtn.href = data.html_url || RELEASE_FALLBACK;
        if (dbgMeta) dbgMeta.textContent = "Check GitHub Releases";
      }
    } catch (_) {
      if (versionEl) versionEl.textContent = "Latest";
      if (dateEl) dateEl.textContent = "GitHub Releases";
      if (clBody) {
        clBody.innerHTML =
          '<p>Could not load release notes right now. View full history directly on <a class="text-link" href="' +
          RELEASE_FALLBACK +
          '" target="_blank" rel="noopener">GitHub Releases</a>.</p>';
      }
    }
  }

  loadLatestRelease();
})();
