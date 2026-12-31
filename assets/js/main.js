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

// GitHub Actions が定期取得する data/videos.json を新しい順にまとめて表示する。
const latestVideoGrid = document.querySelector("#latest-video-grid");
if (latestVideoGrid) {
  fetch("data/videos.json", { cache: "no-store" })
    .then((response) => {
      if (!response.ok) throw new Error("動画データを取得できませんでした");
      return response.json();
    })
    .then((videos) => {
      if (!Array.isArray(videos) || videos.length === 0) {
        throw new Error("動画データがまだありません");
      }

      const createCard = (video) => {
        const card = document.createElement("a");
        card.className = "video-card" + (String(video.url || "").includes("/shorts/") ? " video-card--vertical" : "");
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
        title.textContent = String(video.title || "");
        const date = document.createElement("time");
        date.className = "video-date";
        date.dateTime = video.published;
        date.textContent = new Date(video.published).toLocaleDateString("ja-JP", {
          year: "numeric", month: "numeric", day: "numeric"
        });
        body.append(title, date);
        const isShorts = String(video.url || "").includes("/shorts/");
        if (isShorts) {
          card.append(image);
        } else {
          card.append(image, body);
        }
        return card;
      };

      const latest = [...videos].sort((a, b) =>
        new Date(b.published).getTime() - new Date(a.published).getTime()
      );
      latestVideoGrid.replaceChildren(...latest.slice(0, 4).map(createCard));
    })
    .catch(() => {
      latestVideoGrid.innerHTML = '<div class="video-status"><strong>動画情報を準備中です。</strong>時間をおいて再度ご確認ください。</div>';
    })
    .finally(finishReloadPositionRestore);
} else {
  finishReloadPositionRestore();
}
