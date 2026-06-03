/*
  数据维护说明：
  1. 当前作品数据由 portfolio-data.js 提供，来源是 tools/generate-portfolio-data.js 自动整理。
  2. 替换图片：把图片放到 images/portfolio 对应目录后，重新运行 node tools/generate-portfolio-data.js。
  3. 新增游戏阵营：在源素材 游戏 文件夹下新增阵营子文件夹，放入图片和提示词.txt 后重新生成数据。
  4. 游戏类采用“阵营资料卡 -> 角色作品组”的结构，后续场景图也可以直接放入阵营目录。
*/

const works = window.portfolioWorks || [];
const gameFactions = window.gameFactions || [];
const categories = ["全部", "古风东方", "场景视觉", "游戏美术", "写实影像"];

const featuredRail = document.querySelector("#featuredRail");
const filterBar = document.querySelector("#filterBar");
const wideRail = document.querySelector("#wideRail");
const factionGrid = document.querySelector("#factionGrid");
const worksGrid = document.querySelector("#worksGrid");
const emptyState = document.querySelector("#emptyState");
const resultCount = document.querySelector("#resultCount");
const searchInput = document.querySelector("#searchInput");
const clearSearch = document.querySelector("#clearSearch");
const modal = document.querySelector("#workModal");
const closeModalButton = document.querySelector("#closeModal");
const copyPromptButton = document.querySelector("#copyPrompt");
const modalImage = document.querySelector("#modalImage");
const modalImageBg = document.querySelector("#modalImageBg");
const modalTitle = document.querySelector("#modalTitle");
const modalCategory = document.querySelector("#modalCategory");
const modalDescription = document.querySelector("#modalDescription");
const modalTags = document.querySelector("#modalTags");
const modalPrompt = document.querySelector("#modalPrompt");
const modalIntro = document.querySelector("#modalIntro");
const modalIntroSection = document.querySelector("#modalIntroSection");
const factionModal = document.querySelector("#factionModal");
const closeFactionModalButton = document.querySelector("#closeFactionModal");
const factionTitle = document.querySelector("#factionTitle");
const factionDescription = document.querySelector("#factionDescription");
const factionKeywordsEl = document.querySelector("#factionKeywords");
const factionCharacterList = document.querySelector("#factionCharacterList");
const imageLightbox = document.querySelector("#imageLightbox");
const closeLightboxButton = document.querySelector("#closeLightbox");
const lightboxImage = document.querySelector("#lightboxImage");
const lightboxCaption = document.querySelector("#lightboxCaption");

let activeCategory = "全部";
let searchTerm = "";
let activePrompt = "";
let activeWork = null;
let isDragging = false;
let dragStartX = 0;
let dragStartScroll = 0;
let activeRailCard = null;
let autoRailFrame = null;
let railPaused = false;
let lastRailTime = 0;
let isWideDragging = false;
let wideDragStartX = 0;
let wideDragStartScroll = 0;
let activeWideCard = null;
let autoWideFrame = null;
let widePaused = false;
let lastWideTime = 0;

function shuffleWorks(items) {
  return [...items].sort(() => Math.random() - 0.5);
}

function getMatchedWorks() {
  const keyword = searchTerm.trim().toLowerCase();

  return works.filter((work) => {
    const categoryMatched = activeCategory === "全部" || work.category === activeCategory;
    const content = `${work.title} ${work.category} ${work.series || ""} ${work.character || ""} ${work.workType || ""} ${work.description} ${work.prompt}`.toLowerCase();
    const keywordMatched = !keyword || content.includes(keyword);
    return categoryMatched && keywordMatched;
  });
}

function getWorkById(id) {
  return works.find((work) => work.id === Number(id));
}

function prepareImageFallbacks() {
  document.querySelectorAll(".image-frame img:not(.image-bg)").forEach((image) => {
    image.onerror = () => {
      const frame = image.closest(".image-frame");
      frame.classList.add("is-missing");
      frame.dataset.title = image.dataset.fallback || "图片待替换";
    };
  });
}

function renderTags(tags = [], limit = tags.length) {
  return tags.slice(0, limit).map((tag) => `<span class="tag-chip">${tag}</span>`).join("");
}

function isFeaturedCandidate(work) {
  const wideKeywords = ["侧躺", "江上", "场景", "资料卡", "三视图", "三维图"];
  return work.category !== "游戏美术" && work.category !== "场景视觉" && !wideKeywords.some((keyword) => work.title.includes(keyword));
}

function renderFeaturedRail() {
  const featuredWorks = shuffleWorks(works.filter(isFeaturedCandidate));
  const loopWorks = [...featuredWorks, ...featuredWorks];

  featuredRail.innerHTML = loopWorks.map((work) => `
    <article class="rail-card" data-id="${work.id}">
      <div class="image-frame" data-title="${work.title}">
        <img src="${work.image}" alt="${work.title}" data-fallback="${work.title}">
      </div>
    </article>
  `).join("");

  prepareImageFallbacks();
  const cardWidth = featuredRail.querySelector(".rail-card")?.offsetWidth || 0;
  if (cardWidth && featuredWorks.length > 1) {
    featuredRail.scrollLeft = Math.floor(Math.random() * featuredWorks.length) * cardWidth;
  }
  startRailAutoScroll();
}

function getWideWorksForCurrentView() {
  return works.filter((work) => work.category !== "游戏美术" && work.isWide);
}

function renderWideRail() {
  const wideWorks = shuffleWorks(getWideWorksForCurrentView());
  wideRail.hidden = wideWorks.length === 0;

  if (!wideWorks.length) {
    wideRail.innerHTML = "";
    cancelAnimationFrame(autoWideFrame);
    return;
  }

  const loopWorks = [...wideWorks, ...wideWorks];
  wideRail.innerHTML = loopWorks.map((work) => `
    <article class="wide-card" data-id="${work.id}">
      <div class="image-frame" data-title="${work.title}">
        <img src="${work.image}" alt="${work.title}" data-fallback="${work.title}">
      </div>
    </article>
  `).join("");

  prepareImageFallbacks();
  startWideAutoScroll();
}

function renderFilters() {
  filterBar.innerHTML = categories.map((category) => {
    const count = category === "全部"
      ? works.length
      : works.filter((work) => work.category === category).length;
    const isActive = category === activeCategory ? " active" : "";
    return `<button class="filter-btn${isActive}" type="button" data-category="${category}">${category} · ${count}</button>`;
  }).join("");
}

function renderFactionCards() {
  factionGrid.innerHTML = gameFactions.map((faction) => {
    const workCount = faction.characters.reduce((sum, character) => sum + character.works.length, 0);
    return `
      <button class="faction-card" type="button" data-faction="${faction.id}">
        <div class="image-frame" data-title="${faction.name}">
          <img class="image-bg" src="${faction.cover}" alt="" aria-hidden="true">
          <img src="${faction.cover}" alt="${faction.name}" data-fallback="${faction.name}">
        </div>
        <div>
          <span class="tag">阵营资料卡</span>
          <h3>${faction.name}</h3>
          <p>${faction.description}</p>
          <div class="faction-stats">
            <span class="faction-stat">${faction.characters.length} 个角色</span>
            <span class="faction-stat">${workCount} 张设定图</span>
            <span class="faction-stat">支持场景扩展</span>
          </div>
        </div>
      </button>
    `;
  }).join("");

  prepareImageFallbacks();
}

function renderWorks() {
  const showFactionMode = activeCategory === "游戏美术" && !searchTerm.trim();
  const showFactionsInAll = activeCategory === "全部" && !searchTerm.trim();
  let matchedWorks = getMatchedWorks().filter((work) => {
    return showFactionsInAll ? work.category !== "游戏美术" : true;
  });

  if (activeCategory === "全部") {
    matchedWorks = shuffleWorks(matchedWorks);
  }

  factionGrid.hidden = !(showFactionMode || showFactionsInAll);
  worksGrid.hidden = showFactionMode;

  if (showFactionMode) {
    renderFactionCards();
    worksGrid.innerHTML = "";
    resultCount.textContent = `${gameFactions.length} 个阵营`;
    emptyState.hidden = gameFactions.length > 0;
    return;
  }

  if (showFactionsInAll) {
    renderFactionCards();
  }

  worksGrid.innerHTML = matchedWorks.map((work, index) => `
    <article class="work-card" data-id="${work.id}" style="animation-delay: ${index * 35}ms">
      <div class="work-image image-frame" data-title="${work.title}">
        <img class="image-bg" src="${work.image}" alt="" aria-hidden="true">
        <img src="${work.image}" alt="${work.title}" data-fallback="${work.title}">
      </div>
      <div class="work-body">
        <span class="tag">${work.category}</span>
        <h3>${work.title}</h3>
        <p>${work.description}</p>
        <div class="tag-list work-tags">${renderTags(work.tags, 4)}</div>
        <button class="card-action" type="button" data-id="${work.id}">查看大图 / 提示词</button>
      </div>
    </article>
  `).join("");

  const factionText = showFactionsInAll ? `，${gameFactions.length} 个游戏阵营` : "";
  resultCount.textContent = `${matchedWorks.length} 件作品${factionText}`;
  emptyState.hidden = matchedWorks.length > 0 || (showFactionsInAll && gameFactions.length > 0);
  prepareImageFallbacks();
}

function openModal(work) {
  activeWork = work;
  activePrompt = work.prompt;
  modalTitle.textContent = work.title;
  modalCategory.textContent = work.series
    ? `${work.category} · ${work.series} · ${work.workType}`
    : work.category;
  modalDescription.textContent = work.description;
  // Show/hide clean description intro for game works
  if (work.category === "游戏美术" && work.cleanDescription) {
    modalIntro.textContent = work.cleanDescription;
    modalIntroSection.hidden = false;
    modalIntroSection.querySelector(".intro-label").textContent =
      work.workType === "场景图" ? "场景介绍" : "角色介绍";
  } else {
    modalIntroSection.hidden = true;
  }
  modalTags.innerHTML = renderTags(work.tags);
  modalPrompt.textContent = work.prompt;
  modalImageBg.src = work.image;
  modalImage.src = work.image;
  modalImage.alt = work.title;
  modalImage.dataset.fallback = work.title;
  modalImage.closest(".image-frame").classList.remove("is-missing");
  modalImage.closest(".image-frame").dataset.title = work.title;
  copyPromptButton.textContent = "复制提示词";
  modal.hidden = false;
  document.body.classList.add("modal-open");
  closeModalButton.focus();
}

function closeModal() {
  modal.hidden = true;
  document.body.classList.remove("modal-open");
}

function openFactionModal(faction) {
  factionTitle.textContent = faction.name;
  factionDescription.textContent = faction.description;
  factionKeywordsEl.innerHTML = (faction.keywords || []).map(k =>
    `<span class="tag tag-keyword">${k}</span>`
  ).join("");
  factionCharacterList.innerHTML = faction.characters.map((character) => {
    const characterWorks = character.works
      .map(getWorkById)
      .filter(Boolean)
      .sort((a, b) => ["三维图", "三视图", "角色资料卡", "场景九宫格", "场景俯视图", "场景全景图", "场景图"].indexOf(a.workType) - ["三维图", "三视图", "角色资料卡", "场景九宫格", "场景俯视图", "场景全景图", "场景图"].indexOf(b.workType));

    return `
      <section class="character-block">
        <h3>${character.name}</h3>
        <p>${character.description}</p>
        <div class="character-work-grid">
          ${characterWorks.map((work) => `
            <button class="mini-work-card" type="button" data-id="${work.id}">
              <div class="image-frame" data-title="${work.title}">
                <img class="image-bg" src="${work.image}" alt="" aria-hidden="true">
                <img src="${work.image}" alt="${work.title}" data-fallback="${work.title}">
              </div>
              <div class="mini-work-body">
                <span class="tag">${work.workType}</span>
                <strong>${work.title}</strong>
                <div class="tag-list work-tags">${renderTags(work.tags, 3)}</div>
              </div>
            </button>
          `).join("")}
        </div>
      </section>
    `;
  }).join("");

  factionModal.hidden = false;
  document.body.classList.add("modal-open");
  closeFactionModalButton.focus();
  prepareImageFallbacks();
}

function closeFactionModal() {
  factionModal.hidden = true;
  document.body.classList.remove("modal-open");
}

function openLightbox(work) {
  lightboxImage.src = work.image;
  lightboxImage.alt = work.title;
  lightboxCaption.textContent = `${work.title} · ${(work.tags || []).slice(0, 5).join(" / ")}`;
  imageLightbox.hidden = false;
  document.body.classList.add("modal-open");
  closeLightboxButton.focus();
}

function closeLightbox() {
  imageLightbox.hidden = true;
  document.body.classList.remove("modal-open");
}

function startRailAutoScroll() {
  cancelAnimationFrame(autoRailFrame);

  const animate = (time) => {
    if (!lastRailTime) lastRailTime = time;
    const deltaTime = time - lastRailTime;
    lastRailTime = time;

    if (!railPaused && !featuredRail.classList.contains("dragging")) {
      const loopPoint = featuredRail.scrollWidth / 2;
      featuredRail.scrollLeft += deltaTime * 0.1;

      if (loopPoint > featuredRail.clientWidth && featuredRail.scrollLeft >= loopPoint) {
        featuredRail.scrollLeft = 0;
      }
    }

    autoRailFrame = requestAnimationFrame(animate);
  };

  autoRailFrame = requestAnimationFrame(animate);
}

function startWideAutoScroll() {
  cancelAnimationFrame(autoWideFrame);
  lastWideTime = 0;

  const loopPoint = () => wideRail.scrollWidth / 2;
  if (wideRail.scrollLeft === 0) {
    wideRail.scrollLeft = Math.max(0, loopPoint() - wideRail.clientWidth);
  }

  const animate = (time) => {
    if (!lastWideTime) lastWideTime = time;
    const deltaTime = time - lastWideTime;
    lastWideTime = time;

    if (!widePaused && !wideRail.classList.contains("dragging")) {
      wideRail.scrollLeft -= deltaTime * 0.045;

      if (wideRail.scrollLeft <= 0) {
        wideRail.scrollLeft = Math.max(0, loopPoint() - wideRail.clientWidth);
      }
    }

    autoWideFrame = requestAnimationFrame(animate);
  };

  autoWideFrame = requestAnimationFrame(animate);
}

async function copyPrompt() {
  const originalText = "复制提示词";

  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(activePrompt);
    } else {
      const textarea = document.createElement("textarea");
      textarea.value = activePrompt;
      textarea.setAttribute("readonly", "");
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      textarea.remove();
    }

    copyPromptButton.textContent = "已复制";
    setTimeout(() => {
      copyPromptButton.textContent = originalText;
    }, 1400);
  } catch (error) {
    copyPromptButton.textContent = "复制失败";
    setTimeout(() => {
      copyPromptButton.textContent = originalText;
    }, 1400);
  }
}

filterBar.addEventListener("click", (event) => {
  const button = event.target.closest(".filter-btn");
  if (!button) return;

  activeCategory = button.dataset.category;
  renderFilters();
  renderWorks();
});

searchInput.addEventListener("input", (event) => {
  searchTerm = event.target.value;
  renderWorks();
});

clearSearch.addEventListener("click", () => {
  searchTerm = searchInput.value;
  renderWorks();
  searchInput.focus();
});

worksGrid.addEventListener("click", (event) => {
  const detailButton = event.target.closest(".card-action");
  if (detailButton) {
    const work = getWorkById(detailButton.dataset.id);
    if (work) openModal(work);
    return;
  }

  const card = event.target.closest(".work-card");
  if (!card) return;

  const work = getWorkById(card.dataset.id);
  if (work) openLightbox(work);
});

factionGrid.addEventListener("click", (event) => {
  const card = event.target.closest(".faction-card");
  if (!card) return;

  const faction = gameFactions.find((item) => item.id === card.dataset.faction);
  if (faction) openFactionModal(faction);
});

factionCharacterList.addEventListener("click", (event) => {
  const card = event.target.closest(".mini-work-card");
  if (!card) return;

  const work = getWorkById(card.dataset.id);
  if (work) {
    closeFactionModal();
    openLightbox(work);
  }
});

modalImage.addEventListener("click", () => {
  if (activeWork) openLightbox(activeWork);
});

featuredRail.addEventListener("pointerdown", (event) => {
  railPaused = true;
  isDragging = false;
  activeRailCard = event.target.closest(".rail-card");
  dragStartX = event.clientX;
  dragStartScroll = featuredRail.scrollLeft;
  featuredRail.classList.add("dragging");
  featuredRail.setPointerCapture(event.pointerId);
});

featuredRail.addEventListener("pointermove", (event) => {
  if (!featuredRail.classList.contains("dragging")) return;
  const delta = event.clientX - dragStartX;
  if (Math.abs(delta) > 18) isDragging = true;
  featuredRail.scrollLeft = dragStartScroll - delta;
});

featuredRail.addEventListener("pointerup", (event) => {
  const shouldOpen = activeRailCard && !isDragging;
  const work = shouldOpen ? getWorkById(activeRailCard.dataset.id) : null;

  featuredRail.classList.remove("dragging");
  featuredRail.releasePointerCapture(event.pointerId);
  railPaused = false;
  activeRailCard = null;

  if (work) openLightbox(work);

  setTimeout(() => {
    isDragging = false;
  }, 80);
});

featuredRail.addEventListener("pointerleave", () => {
  railPaused = false;
  featuredRail.classList.remove("dragging");
  activeRailCard = null;
  setTimeout(() => {
    isDragging = false;
  }, 80);
});

wideRail.addEventListener("pointerdown", (event) => {
  widePaused = true;
  isWideDragging = false;
  activeWideCard = event.target.closest(".wide-card");
  wideDragStartX = event.clientX;
  wideDragStartScroll = wideRail.scrollLeft;
  wideRail.classList.add("dragging");
  wideRail.setPointerCapture(event.pointerId);
});

wideRail.addEventListener("pointermove", (event) => {
  if (!wideRail.classList.contains("dragging")) return;
  const delta = event.clientX - wideDragStartX;
  if (Math.abs(delta) > 18) isWideDragging = true;
  wideRail.scrollLeft = wideDragStartScroll - delta;
});

wideRail.addEventListener("pointerup", (event) => {
  const shouldOpen = activeWideCard && !isWideDragging;
  const work = shouldOpen ? getWorkById(activeWideCard.dataset.id) : null;

  wideRail.classList.remove("dragging");
  wideRail.releasePointerCapture(event.pointerId);
  widePaused = false;
  activeWideCard = null;

  if (work) openLightbox(work);

  setTimeout(() => {
    isWideDragging = false;
  }, 80);
});

wideRail.addEventListener("pointerleave", () => {
  widePaused = false;
  wideRail.classList.remove("dragging");
  activeWideCard = null;
  setTimeout(() => {
    isWideDragging = false;
  }, 80);
});

closeModalButton.addEventListener("click", closeModal);
closeFactionModalButton.addEventListener("click", closeFactionModal);
closeLightboxButton.addEventListener("click", closeLightbox);
copyPromptButton.addEventListener("click", copyPrompt);

modal.addEventListener("click", (event) => {
  if (event.target === modal) closeModal();
});

factionModal.addEventListener("click", (event) => {
  if (event.target === factionModal) closeFactionModal();
});

imageLightbox.addEventListener("click", (event) => {
  if (event.target === imageLightbox) closeLightbox();
});

document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape") return;
  if (!modal.hidden) closeModal();
  if (!factionModal.hidden) closeFactionModal();
  if (!imageLightbox.hidden) closeLightbox();
});

renderFeaturedRail();
renderWideRail();
renderFilters();
renderWorks();
