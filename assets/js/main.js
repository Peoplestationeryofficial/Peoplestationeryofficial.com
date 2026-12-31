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

const revealItems = document.querySelectorAll(".reveal");
if ("IntersectionObserver" in window) {
  const observer = new IntersectionObserver((entries, currentObserver) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add("is-visible");
        currentObserver.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12 });
  revealItems.forEach((item) => observer.observe(item));
} else {
  revealItems.forEach((item) => item.classList.add("is-visible"));
}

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
        title.textContent = video.title;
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

      const horizontal = videos.filter((video) => video.format !== "vertical");
      const vertical = videos.filter((video) => video.format === "vertical");
      horizontalGrid.replaceChildren(...horizontal.slice(0, 4).map((video) => createCard(video, "horizontal")));
      verticalGrid.replaceChildren(...vertical.slice(0, 4).map((video) => createCard(video, "vertical")));

      if (!horizontal.length) horizontalGrid.innerHTML = '<div class="video-status"><strong>横動画はまだありません。</strong></div>';
      if (!vertical.length) verticalGrid.innerHTML = '<div class="video-status"><strong>縦動画はまだありません。</strong></div>';
    })
    .catch(() => {
      const message = '<div class="video-status"><strong>動画情報を準備中です。</strong>時間をおいて再度ご確認ください。</div>';
      horizontalGrid.innerHTML = message;
      verticalGrid.innerHTML = message;
    });
}
// On a full page reload, start at the top instead of restoring the previous scroll position.
if ("scrollRestoration" in history) {
  history.scrollRestoration = "manual";
}
window.addEventListener("pageshow", () => {
  const navigationEntry = performance.getEntriesByType("navigation")[0];
  if (navigationEntry?.type === "reload") {
    if (location.hash) {
      history.replaceState(null, "", location.pathname + location.search);
    }
    window.scrollTo(0, 0);
    requestAnimationFrame(() => window.scrollTo(0, 0));
  }
});
