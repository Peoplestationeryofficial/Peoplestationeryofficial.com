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
        card.className = "video-card";
        card.href = video.url;
        card.target = "_blank";
        card.rel = "noopener noreferrer";

        const image = document.createElement("img");
        image.className = "video-thumbnail";
        const standardThumbnail = video.thumbnail;
        const highResolutionThumbnail = standardThumbnail.replace(
          "/hqdefault.jpg",
          "/maxresdefault.jpg"
        );
        image.src = highResolutionThumbnail;
        image.alt = "";
        image.loading = "lazy";
        // maxres版が用意されていない動画は元のサムネイルへ戻す。
        if (highResolutionThumbnail !== standardThumbnail) {
          image.onerror = () => {
            image.onerror = null;
            image.src = standardThumbnail;
          };
        }

        // サムネイルの下に動画タイトルを表示する。
        const body = document.createElement("div");
        body.className = "video-card-body";

        const title = document.createElement("span");
        title.className = "video-title";
        title.textContent = video.title || "タイトル未設定";

        body.append(title);
        card.append(image, body);
        return card;
      };

      const latestShorts = [...videos]
        .filter((video) => String(video.url || "").includes("/shorts/"))
        .sort((a, b) =>
          new Date(b.published).getTime() - new Date(a.published).getTime()
        )
        .slice(0, 8);

      if (latestShorts.length === 0) {
        latestVideoGrid.innerHTML = '<div class="video-status"><strong>Shortsを準備中です。</strong>Shortsの動画データが追加されると、ここに表示されます。</div>';
        return;
      }

      latestVideoGrid.replaceChildren(...latestShorts.map(createCard));
      // Start half a card into the rail: four complete Shorts sit in the center,
      // with a neighboring thumbnail peeking in from each edge.
      requestAnimationFrame(() => {
        const firstCard = latestVideoGrid.querySelector(".video-card");
        if (!firstCard) return;
        const styles = getComputedStyle(latestVideoGrid);
        const gap = parseFloat(styles.columnGap || styles.gap) || 0;
        const paddingLeft = parseFloat(styles.paddingLeft) || 0;
        latestVideoGrid.scrollLeft = paddingLeft + (firstCard.getBoundingClientRect().width + gap) / 2;
      });
    })
    .catch(() => {
      latestVideoGrid.innerHTML = '<div class="video-status"><strong>動画情報を準備中です。</strong>時間をおいて再度ご確認ください。</div>';
    })
    .finally(finishReloadPositionRestore);
} else {
  finishReloadPositionRestore();
}
