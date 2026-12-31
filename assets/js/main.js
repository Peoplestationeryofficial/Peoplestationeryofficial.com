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

// GitHub Actions が定期取得する data/videos.json から最新4本を表示する。
const videoGrid = document.querySelector("#video-grid");
if (videoGrid) {
  fetch("data/videos.json", { cache: "no-store" })
    .then((response) => {
      if (!response.ok) throw new Error("動画データを取得できませんでした");
      return response.json();
    })
    .then((videos) => {
      if (!Array.isArray(videos) || videos.length === 0) {
        throw new Error("動画データがまだありません");
      }
      videoGrid.replaceChildren(...videos.slice(0, 4).map((video) => {
        const card = document.createElement("a");
        card.className = "video-card";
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
      }));
    })
    .catch(() => {
      videoGrid.innerHTML = '<div class="video-status"><strong>動画情報を準備中です。</strong>時間をおいて再度ご確認ください。</div>';
    });
}