(() => {
  const events = window.TIMELINE_EVENTS || [];
  const stage = document.getElementById("stage");
  const track = document.getElementById("track");
  const nodesEl = document.getElementById("nodes");
  const wave = document.getElementById("wave");
  const hint = document.getElementById("hint");
  const counter = document.getElementById("counter");
  const search = document.getElementById("search");
  const lightbox = document.getElementById("lightbox");
  const lbImg = document.getElementById("lb-img");
  const lbYear = document.getElementById("lb-year");
  const lbTitle = document.getElementById("lb-title");
  const lbDetail = document.getElementById("lb-detail");

  const FALLBACK =
    "data:image/svg+xml," +
    encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="480">
        <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
          <stop stop-color="#e8d4a8"/><stop offset="1" stop-color="#cbb890"/>
        </linearGradient></defs>
        <rect width="100%" height="100%" fill="url(#g)"/>
        <text x="50%" y="50%" text-anchor="middle" fill="#5c4630" font-family="Georgia, serif" font-size="26">CBSE Timeline</text>
      </svg>`
    );

  const STATIC_FALLBACKS = {
    Printing_in_Goa: "Goa",
    Ahmedabad: "Mahatma_Gandhi",
    London_Conference_of_1832: "Greek_War_of_Independence",
    "Silesian_weavers'_uprising": "Revolutions_of_1848",
    "Wildlife_Protection_Act,_1972": "Bengal_tiger",
    Project_Tiger: "Bengal_tiger",
    "Consumer_Protection_Act,_1986": "Supreme_Court_of_India",
    Economic_liberalisation_in_India: "Manmohan_Singh",
    Rural_development: "India",
    Mahatma_Gandhi_National_Rural_Employment_Guarantee_Act: "India",
    "Women's_Reservation_Bill": "Parliament_of_India",
    Vernacular_Press_Act: "British_Raj",
    Dominion_of_Ceylon: "Sri_Lanka",
    Sinhala_Only_Act: "Sri_Lanka"
  };

  const imgCache = new Map();

  function cssNum(name, fallback) {
    const raw = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    const n = parseFloat(raw);
    return Number.isFinite(n) ? n : fallback;
  }

  async function wikiImage(title) {
    if (!title) return null;
    if (imgCache.has(title)) return imgCache.get(title);

    const tryTitles = [title, STATIC_FALLBACKS[title]].filter(Boolean);
    for (const t of tryTitles) {
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          const url =
            "https://en.wikipedia.org/api/rest_v1/page/summary/" +
            encodeURIComponent(t.replace(/ /g, "_"));
          const res = await fetch(url, { headers: { Accept: "application/json" } });
          if (res.status === 429) {
            await new Promise((r) => setTimeout(r, 600 * (attempt + 1)));
            continue;
          }
          if (!res.ok) break;
          const data = await res.json();
          const src =
            (data.originalimage && data.originalimage.source) ||
            (data.thumbnail && data.thumbnail.source) ||
            null;
          if (src) {
            imgCache.set(title, src);
            return src;
          }
          break;
        } catch (_) {
          await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
        }
      }
    }
    imgCache.set(title, null);
    return null;
  }

  function layout() {
    const gap = cssNum("--gap", 280);
    const amp = cssNum("--amp", 118);
    const pad = Math.max(80, stage.clientWidth * 0.08);
    const midY = stage.clientHeight * 0.5;
    const width = pad * 2 + Math.max(0, events.length - 1) * gap + 40;

    track.style.width = `${width}px`;
    wave.setAttribute("viewBox", `0 0 ${width} ${stage.clientHeight}`);
    wave.setAttribute("width", String(width));
    wave.setAttribute("height", String(stage.clientHeight));

    const points = events.map((_, i) => {
      const x = pad + i * gap;
      const peak = i % 2 === 0;
      const y = midY + (peak ? -amp : amp);
      return { x, y, peak };
    });

    let d = "";
    points.forEach((p, i) => {
      if (i === 0) {
        d = `M ${p.x} ${p.y}`;
        return;
      }
      const prev = points[i - 1];
      const cx = (prev.x + p.x) / 2;
      d += ` C ${cx} ${prev.y}, ${cx} ${p.y}, ${p.x} ${p.y}`;
    });
    wave.innerHTML = `<path d="${d}" />`;

    [...nodesEl.children].forEach((node, i) => {
      const p = points[i];
      if (!p) return;
      node.style.left = `${p.x}px`;
      node.style.top = `${p.y}px`;
      node.classList.toggle("is-peak", p.peak);
      node.classList.toggle("is-valley", !p.peak);
    });
  }

  function setImg(img, src) {
    img.onerror = () => {
      img.onerror = null;
      img.src = FALLBACK;
    };
    img.src = src || FALLBACK;
  }

  async function hydrateImages() {
    const imgs = [...nodesEl.querySelectorAll("img[data-wiki]")];
    // Load in small batches so early nodes appear first while scrolling
    const batch = 6;
    for (let i = 0; i < imgs.length; i += batch) {
      const slice = imgs.slice(i, i + batch);
      await Promise.all(
        slice.map(async (img) => {
          const src = await wikiImage(img.dataset.wiki);
          setImg(img, src);
        })
      );
    }
  }

  function openLightbox(ev, imgEl) {
    lbYear.textContent = ev.label;
    lbTitle.textContent = ev.title;
    lbDetail.textContent = ev.detail;
    lbImg.alt = ev.alt || ev.title;
    setImg(lbImg, imgEl?.currentSrc || imgEl?.src || FALLBACK);
    if (typeof lightbox.showModal === "function") lightbox.showModal();
  }

  function render() {
    nodesEl.innerHTML = "";
    events.forEach((ev, i) => {
      const node = document.createElement("article");
      node.className = "node";
      node.dataset.index = String(i);
      node.dataset.hay = `${ev.label} ${ev.title} ${ev.detail}`.toLowerCase();

      const banner = document.createElement("div");
      banner.className = "banner";
      banner.textContent = ev.label;

      const copy = document.createElement("div");
      copy.className = "copy";
      copy.innerHTML = `<h3>${ev.title}</h3><p>${ev.detail}</p>`;

      const thumb = document.createElement("button");
      thumb.type = "button";
      thumb.className = "thumb";
      thumb.setAttribute("aria-label", `Open details: ${ev.title}`);
      const img = document.createElement("img");
      img.alt = ev.alt || ev.title;
      img.decoding = "async";
      img.dataset.wiki = ev.wiki || "";
      img.src = FALLBACK;
      thumb.appendChild(img);
      thumb.addEventListener("click", () => openLightbox(ev, img));

      node.append(banner, copy, thumb);
      nodesEl.appendChild(node);
    });

    counter.textContent = `${events.length} events`;
    layout();
    hydrateImages();
  }

  function applySearch(q) {
    const query = q.trim().toLowerCase();
    let shown = 0;
    [...nodesEl.children].forEach((node) => {
      const match = !query || node.dataset.hay.includes(query);
      node.classList.toggle("is-dim", !match);
      if (match) shown += 1;
    });
    counter.textContent = query
      ? `${shown} / ${events.length} match`
      : `${events.length} events`;

    if (query && shown) {
      const first = [...nodesEl.children].find((n) => !n.classList.contains("is-dim"));
      if (first) {
        const left = first.offsetLeft - stage.clientWidth / 2 + first.offsetWidth / 2;
        stage.scrollTo({ left: Math.max(0, left), behavior: "smooth" });
      }
    }
  }

  let dragging = false;
  let startX = 0;
  let startScroll = 0;
  let moved = false;

  stage.addEventListener("pointerdown", (e) => {
    if (e.target.closest("button, a, input, dialog")) return;
    dragging = true;
    moved = false;
    startX = e.clientX;
    startScroll = stage.scrollLeft;
    stage.classList.add("is-dragging");
    stage.setPointerCapture(e.pointerId);
  });

  stage.addEventListener("pointermove", (e) => {
    if (!dragging) return;
    const dx = e.clientX - startX;
    if (Math.abs(dx) > 4) moved = true;
    stage.scrollLeft = startScroll - dx;
  });

  function endDrag(e) {
    if (!dragging) return;
    dragging = false;
    stage.classList.remove("is-dragging");
    try {
      stage.releasePointerCapture(e.pointerId);
    } catch (_) {}
  }

  stage.addEventListener("pointerup", endDrag);
  stage.addEventListener("pointercancel", endDrag);

  stage.addEventListener(
    "wheel",
    (e) => {
      if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
        stage.scrollLeft += e.deltaY;
        e.preventDefault();
      }
    },
    { passive: false }
  );

  document.addEventListener("keydown", (e) => {
    if (e.target.matches("input, textarea")) return;
    const step = cssNum("--gap", 280);
    if (e.key === "ArrowRight") {
      stage.scrollBy({ left: step, behavior: "smooth" });
      e.preventDefault();
    } else if (e.key === "ArrowLeft") {
      stage.scrollBy({ left: -step, behavior: "smooth" });
      e.preventDefault();
    } else if (e.key === "Home") {
      stage.scrollTo({ left: 0, behavior: "smooth" });
    } else if (e.key === "End") {
      stage.scrollTo({ left: stage.scrollWidth, behavior: "smooth" });
    }
  });

  document.getElementById("btn-start").addEventListener("click", () => {
    stage.scrollTo({ left: 0, behavior: "smooth" });
  });
  document.getElementById("btn-end").addEventListener("click", () => {
    stage.scrollTo({ left: stage.scrollWidth, behavior: "smooth" });
  });

  search.addEventListener("input", () => applySearch(search.value));

  let hinted = false;
  stage.addEventListener("scroll", () => {
    if (!hinted && stage.scrollLeft > 40) {
      hinted = true;
      hint.classList.add("hide");
    }
  });

  window.addEventListener("resize", layout);

  nodesEl.addEventListener(
    "click",
    (e) => {
      if (moved) {
        e.preventDefault();
        e.stopPropagation();
        moved = false;
      }
    },
    true
  );

  render();
  stage.focus({ preventScroll: true });
})();
