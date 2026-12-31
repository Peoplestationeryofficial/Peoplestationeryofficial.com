// Reload時は、動画データの再描画後に直前のスクロール位置へ戻す。
const reloadScrollKey = "people-stationery-reload-scroll-y";
const navigationEntry = performance.getEntriesByType("navigation")[0];
const isReload = navigationEntry?.type === "reload";
const savedReloadScrollY = isReload ? sessionStorage.getItem(reloadScrollKey) : null;
let reloadPageShown = false;
let reloadLayoutReady = false;

if ("scrollRestoration" in history) history.scrollRestoration = "manual";
window.addEventListener("pagehide", () => {
  sessionStorage.setItem(reloadScrollKey, String(window.scrollY));
});
function finishReloadPositionRestore() {
  reloadLayoutReady = true;
  if (!reloadPageShown || savedReloadScrollY === null) return;
  const y = Number(savedReloadScrollY);
  sessionStorage.removeItem(reloadScrollKey);
  if (Number.isFinite(y)) {
    requestAnimationFrame(() => window.scrollTo({ top: y, left: 0, behavior: "instant" }));
  }
}
window.addEventListener("pageshow", () => {
  reloadPageShown = true;
  if (reloadLayoutReady) finishReloadPositionRestore();
});

const menuButton = document.querySelector(".menu-toggle");
const navigation = document.querySelector(".nav");

menuButton?.addEventListener("click", () => {
  const isOpen = navigation.classList.toggle("is-open");
  menuButton.setAttribute("aria-expanded", String(isOpen));
  menuButton.setAttribute("aria-label", isOpen ? "メニューを閉じる" : "メニューを開く");
});

navigation?.querySelectorAll("a").forEach((link) => {
  link.addEventListener("click", () => {
    navigation.classList.remove("is-open");
    menuButton?.setAttribute("aria-expanded", "false");
  });
});

const year = document.querySelector("[data-current-year]");
if (year) year.textContent = new Date().getFullYear();

// 表示時の文字・セクションのフェード／スライド演出は使用しない。
document.querySelectorAll(".reveal").forEach((item) => item.classList.add("is-visible"));

// GitHub Actions が定期取得する data/videos.json を横動画・縦動画に分けて表示する。
const horizontalGrid = document.querySelector("#horizontal-video-grid");
const verticalGrid = document.querySelector("#vertical-video-grid");
if (horizontalGrid && verticalGrid) {
  fetch("data/videos.json", { cache: "no-store" })
    .then((response) => {
      if (!response.ok) throw new Error("動画データを取得できませんでした");
      return response.json();
    })
    .then((videos) => {
      if (!Array.isArray(videos) || videos.length === 0) {
        throw new Error("動画データがまだありません");
      }

      const createCard = (video, format) => {
        const card = document.createElement("a");
        card.className = `video-card video-card--${format}`;
        card.href = video.url;
        card.target = "_blank";
        card.rel = "noopener noreferrer";
        const image = document.createElement("img");
        image.className = "video-thumbnail";
        image.src = video.thumbnail;
        image.alt = "";
        image.loading = "lazy";
        const body = document.createElement("div");
        body.className = "video-card-body";
        const title = document.createElement("strong");
        title.className = "video-title";
        const titleText = String(video.title || "");
        if (format === "vertical") {
          const labelMatch = titleText.match(/^\s*(【[^】]*】)\s*/);
          const label = document.createElement("span");
          label.className = "video-label";
          label.textContent = labelMatch ? labelMatch[1] : "";
          const description = document.createElement("span");
          description.className = "video-title-text";
          const plainTitle = titleText.replace(/^\s*【[^】]*】\s*/, "");
          description.textContent = Array.from(plainTitle).length > 7
            ? Array.from(plainTitle).slice(0, 7).join("") + "…"
            : plainTitle;
          title.append(label, description);
        } else {
          title.textContent = titleText;
        }
        const date = document.createElement("time");
        date.className = "video-date";
        date.dateTime = video.published;
        date.textContent = new Date(video.published).toLocaleDateString("ja-JP", {
          year: "numeric", month: "numeric", day: "numeric"
        });
        body.append(title, date);
        card.append(image, body);
        return card;
      };

      const isShorts = (video) =>
        String(video.url || "").includes("/shorts/") ||
        String(video.webpageUrl || "").includes("/shorts/") ||
        String(video.link || "").includes("/shorts/");
      const horizontal = videos.filter((video) => !isShorts(video));
      const vertical = videos.filter(isShorts);
      horizontalGrid.replaceChildren(...horizontal.slice(0, 4).map((video) => createCard(video, "horizontal")));
      verticalGrid.replaceChildren(...vertical.slice(0, 4).map((video) => createCard(video, "vertical")));

      if (!horizontal.length) horizontalGrid.innerHTML = '<div class="video-status"><strong>横動画はまだありません。</strong></div>';
      if (!vertical.length) verticalGrid.innerHTML = '<div class="video-status"><strong>縦動画はまだありません。</strong></div>';
    })
    .catch(() => {
      const message = '<div class="video-status"><strong>動画情報を準備中です。</strong>時間をおいて再度ご確認ください。</div>';
      horizontalGrid.innerHTML = message;
      verticalGrid.innerHTML = message;
    })
    .finally(finishReloadPositionRestore);
} else {
  finishReloadPositionRestore();
}
