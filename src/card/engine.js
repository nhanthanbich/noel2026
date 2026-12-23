// Engine dựng thiệp: bản sao nguyên vẹn từ thiệp gốc, nhận CONFIG động.
const FULL_CIRCLE = Math.PI * 2;

export function initChristmasCard(root, config, options = {}) {
  const CONFIG = config;

  const markup = `
  <canvas id="c"></canvas>
  <button aria-label="Mở lá thư" hidden id="env">
   <span aria-hidden="true" class="env-symbol">
    <svg viewBox="0 0 24 24">
     <rect height="13" rx="1.6" width="17" x="3.5" y="5.5"></rect>
     <path d="m4.2 7 7.8 6 7.8-6"></path>
     <path d="M4.5 17.5 9 13.8M19.5 17.5 15 13.8" opacity=".58"></path>
    </svg>
   </span>
  </button>
  <div hidden id="veil">
   <div id="letter">
    <span aria-hidden="true" class="deco holly"><i class="berries"></i></span>
    <span aria-hidden="true" class="deco snow-ornament">✳</span>
    <button aria-label="Đóng" id="x">✕</button>
    <p id="to"></p>
    <h1 id="title"></h1>
    <p id="body"></p>
    <p id="sign"></p>
    <button id="open"></button>
    <span aria-hidden="true" class="deco mini-tree">
     <svg viewBox="0 0 40 52">
      <path d="M20 3 8 19h7L5 32h10L3 44h34L25 32h10L25 19h7Z" fill="#477d68" stroke="#b9cba9" stroke-width=".8"></path>
      <path d="M17 44h6v6h-6z" fill="#9c7953"></path>
      <path d="M20 2v4" stroke="#e9d38d" stroke-width="1.5"></path>
      <circle cx="14" cy="24" fill="#e8d18c" r="1.1"></circle>
      <circle cx="26" cy="36" fill="#d9a4a0" r="1.1"></circle>
      <circle cx="21" cy="14" fill="#e8d18c" r="1"></circle>
     </svg>
    </span>
   </div>
  </div>
  <div aria-label="Xem ảnh và lời chúc" aria-modal="true" hidden id="gallery-viewer" role="dialog">
   <div id="viewer-panel">
    <button aria-label="Đóng phần xem" id="viewer-close" type="button">✕</button>
    <div id="viewer-image-wrap"><img alt="Ảnh kỷ niệm" id="viewer-image"/></div>
    <div id="viewer-note"><div id="viewer-note-text"></div></div>
    <p aria-live="polite" id="viewer-caption"></p>
   </div>
  </div>`;

  const style = document.createElement("style");
  style.textContent = CARD_CSS;
  root.appendChild(style);
  root.insertAdjacentHTML("beforeend", markup);
  root.classList.add("cc-root");

  const byId = id => root.querySelector("#" + id);

  const canvas = byId("c");
  const canvasContext = canvas.getContext("2d");
  const randomBetween = (min, max) => min + Math.random() * (max - min);
  const chooseRandom = values => values[Math.random() * values.length | 0];

  let viewportWidth, viewportHeight, pixelRatio, centerX, treeBaseY, treeHeight, treeHalfWidth,
    backgroundSprite, snowHillSprite, treeParticles, treeLights, snowflakes, butterflies, stars;

  let galleryItems = [];
  let butterflyBursts = [];
  let butterflyTrails = [];
  let sceneMode = "tree";
  let startTime = performance.now();
  let previousFrameTime = startTime;
  let burstStartTime = 0;
  let pointerDragX = null;
  let pointerMovement = 0;
  let galleryAnimationStartTime = 0;
  let hoveredGalleryItem = null;

  if (options.setDocumentTitle) document.title = CONFIG.pageTitle;

  for (const [id, key] of [["title", "title"], ["body", "body"], ["sign", "sign"], ["open", "button"]]) {
    byId(id).textContent = CONFIG[key];
  }

  const recipientLine = [CONFIG.recipientPrefix, CONFIG.recipient].filter(Boolean).join(" ").trim();
  byId("to").textContent = recipientLine;
  byId("to").hidden = !recipientLine;
  byId("viewer-caption").textContent = CONFIG.photoCaption;
  byId("gallery-viewer").setAttribute("aria-label", CONFIG.viewerAriaLabel);
  byId("env").setAttribute("aria-label", CONFIG.envelopeAriaLabel);
  byId("viewer-image").alt = CONFIG.photoAltPrefix;
  byId("x").setAttribute("aria-label", CONFIG.closeLabel);
  byId("viewer-close").setAttribute("aria-label", CONFIG.viewerCloseLabel);

  const audio = CONFIG.music ? new Audio(CONFIG.music) : null;
  if (audio) audio.loop = true;

  function createSprite(w, h, draw) {
    const c = document.createElement("canvas");
    c.width = Math.max(1, w * pixelRatio);
    c.height = Math.max(1, h * pixelRatio);
    const q = c.getContext("2d");
    q.scale(pixelRatio, pixelRatio);
    draw(q);
    c.w = w;
    c.h = h;
    return c;
  }

  const drawSprite = (sprite, x, y, scale = 1) => {
    canvasContext.drawImage(sprite, x - sprite.w * scale / 2, y - sprite.h * scale / 2, sprite.w * scale, sprite.h * scale);
  };

  const createGlowSprite = col => createSprite(32, 32, q => {
    const r = q.createRadialGradient(16, 16, 0, 16, 16, 16);
    r.addColorStop(0, "#fff");
    r.addColorStop(.18, col);
    r.addColorStop(.45, col + "55");
    r.addColorStop(1, col + "00");
    q.fillStyle = r;
    q.fillRect(0, 0, 32, 32);
  });

  let glowSprites = {};
  let sceneRotation = 0, rotationVelocity = .035;

  function addTreeParticle(rad, ang, y, u, c, s, type = 0, dx = 0, dy = 0, ox = 0) {
    treeParticles.push({
      rad, ang, y, u, c, s, type, dx, dy, ox,
      at: u * 3.6 + randomBetween(0, .35),
      vx: Math.sin(ang) * randomBetween(20, 170),
      vy: randomBetween(-treeHeight * .75, -treeHeight * .05)
    });
  }

  function rebuildScene() {
    const previousButterflies = butterflies || [];
    pixelRatio = Math.min(devicePixelRatio || 1, 2);
    viewportWidth = root.clientWidth || innerWidth;
    viewportHeight = root.clientHeight || innerHeight;
    canvas.width = viewportWidth * pixelRatio;
    canvas.height = viewportHeight * pixelRatio;
    canvasContext.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);

    centerX = viewportWidth / 2;
    treeBaseY = viewportHeight * .85;
    treeHeight = Math.min(viewportHeight * .63, viewportWidth * 1.2);
    treeHalfWidth = treeHeight * .36;
    treeParticles = [];

    backgroundSprite = createSprite(viewportWidth, viewportHeight, q => {
      const r = q.createRadialGradient(centerX, viewportHeight * .55, 0, centerX, viewportHeight * .55, Math.max(viewportWidth, viewportHeight) * .62);
      r.addColorStop(0, "#102d38");
      r.addColorStop(.48, "#0a1d2b");
      r.addColorStop(1, "#030914");
      q.fillStyle = r;
      q.fillRect(0, 0, viewportWidth, viewportHeight);
    });

    snowHillSprite = createSprite(viewportWidth, viewportHeight, q => {
      const r = q.createLinearGradient(0, viewportHeight * .84, 0, viewportHeight);
      r.addColorStop(0, "#eef1f0");
      r.addColorStop(1, "#a8b9ca");
      q.fillStyle = r;
      q.beginPath();
      q.moveTo(0, viewportHeight);
      for (let x = 0; x <= viewportWidth + 8; x += 8) {
        q.lineTo(x, viewportHeight * .875 - Math.sin(x / viewportWidth * FULL_CIRCLE * 1.5 + 1) * viewportHeight * .022);
      }
      q.lineTo(viewportWidth, viewportHeight);
      q.fill();
    });

    for (const c of ["#ffd86b", "#ff8fc4", "#8fd4ff", "#ffffff"]) glowSprites[c] = createGlowSprite(c);

    const n = viewportWidth < 700 ? 2700 : 4600;
    for (let i = 0; i < n; i++) {
      const u = 1 - Math.sqrt(Math.random()), f = (u * 10) % 1, w = treeHalfWidth * (1 - u) * (1.12 - .3 * f) + 1.5, out = Math.sqrt(Math.random()), len = randomBetween(3, 6) * treeHeight / 450;
      const foliage = chooseRandom(["#355f55", "#416f63", "#527f70", "#719887", "#94ad9b"]);
      addTreeParticle(
        w * out, randomBetween(0, FULL_CIRCLE),
        -treeHeight * .09 - u * treeHeight * .9 + out * out * treeHeight * .025 + randomBetween(-2, 2),
        u, foliage, randomBetween(.65, 1.35), Math.random() > .22 ? 1 : 0,
        len * randomBetween(.4, 1), len * randomBetween(.1, .8)
      );
    }

    for (let i = 0; i < 420; i++) {
      const u = .035 + i / 420 * .88;
      addTreeParticle(treeHalfWidth * (1 - u) * 1.08 + 2, u * FULL_CIRCLE * 5.1, -treeHeight * .09 - u * treeHeight * .9, u, "#cdbb80", i % 11 ? 1.1 : 1.8, i % 11 ? 0 : 2);
    }

    treeLights = [];
    for (let i = 0; i < 58; i++) {
      const u = 1 - Math.sqrt(Math.random()),
        d = {
          rad: treeHalfWidth * (1 - u) * randomBetween(.8, 1.05),
          ang: randomBetween(0, FULL_CIRCLE),
          y: -treeHeight * .09 - u * treeHeight * .9,
          u,
          c: chooseRandom(Object.keys(glowSprites)),
          s: randomBetween(10, 20) * treeHeight / 500,
          p: randomBetween(0, FULL_CIRCLE)
        };
      treeLights.push(d);
      addTreeParticle(d.rad, d.ang, d.y, u, d.c, 3.5, 2);
    }

    for (let i = 0; i < 220; i++) {
      addTreeParticle(treeHeight * .018, randomBetween(0, FULL_CIRCLE), randomBetween(-treeHeight * .12, 0), 0, chooseRandom(["#c7955c", "#8a6238"]), 2.2);
    }

    for (let j = 0; j < 7; j++) {
      const z = treeHeight * (j % 2 ? .058 : .042), an = j / 7 * FULL_CIRCLE, c = ["#ffd86b", "#8fd4ff", "#ff8fc4"][j % 3];
      for (let i = 0; i <= 22; i++) {
        const k = i / 22, a = k * FULL_CIRCLE;
        for (const q of [
          [k * z, -z], [k * z, 0], [0, -k * z], [z, -k * z], [z / 2, -k * z], [k * z, -z / 2],
          [z / 2 + Math.sin(a) * z * .32, -z - Math.abs(Math.sin(2 * a)) * z * .3]
        ]) addTreeParticle(treeHalfWidth * .66, an, q[1], 0, c, 1.8, 0, 0, 0, q[0] - z / 2);
      }
    }

    const m = new Map();
    for (const d of treeParticles) {
      const k = d.c + d.type;
      if (!m.has(k)) m.set(k, []);
      m.get(k).push(d);
    }
    treeParticleGroups = [...m.values()];

    stars = Array.from(
      { length: viewportWidth < 700 ? 105 : 185 },
      () => ({
        x: randomBetween(0, viewportWidth),
        y: randomBetween(0, viewportHeight * .88),
        r: randomBetween(.35, 1.15),
        a: randomBetween(.16, .55),
        p: randomBetween(0, FULL_CIRCLE),
        v: randomBetween(.45, 1.25)
      })
    );

    snowflakes = Array.from(
      { length: viewportWidth < 700 ? 72 : 118 },
      () => ({
        x: randomBetween(0, viewportWidth),
        y: randomBetween(0, viewportHeight),
        r: randomBetween(.45, 1.25),
        v: randomBetween(9, 25),
        p: randomBetween(0, FULL_CIRCLE)
      })
    );

    const butterflyStart = [
      { x: .16, y: .31 }, { x: .29, y: .53 }, { x: .43, y: .20 },
      { x: .57, y: .20 }, { x: .71, y: .53 }, { x: .84, y: .31 }
    ];

    butterflies = butterflyStart.map((pos, i) => {
      const c = ["#ff9fd6", "#a9ccff", "#ffd86b"][i % 3], s = previousButterflies[i]?.size || randomBetween(19, 29), prior = previousButterflies[i];
      return {
        x: pos.x, y: pos.y, p: prior?.p ?? randomBetween(0, FULL_CIRCLE), color: c, size: s, alpha: 0,
        sx: pos.x * viewportWidth, sy: pos.y * viewportHeight,
        flight: prior?.flight || null, popUntil: prior?.popUntil || 0,
        img: createSprite(s * 3.2, s * 2.8, q => {
          q.translate(s * 1.6, s * 1.4);
          q.strokeStyle = c;
          q.lineWidth = .9;
          q.lineCap = "round";
          q.shadowColor = c;
          q.shadowBlur = 3;
          for (const mm of [-1, 1]) {
            q.save();
            q.scale(mm, 1);
            q.beginPath();
            q.moveTo(0, 0);
            q.bezierCurveTo(s * .15, -s * .75, s * 1.12, -s * 1.18, s * 1.35, -s * .38);
            q.bezierCurveTo(s * 1.48, s * .12, s * .62, s * .52, 0, 0);
            q.moveTo(0, 0);
            q.bezierCurveTo(s * .18, s * .35, s * .75, s * .9, s * .9, s * .42);
            q.bezierCurveTo(s * .95, s * .12, s * .42, -s * .03, 0, 0);
            q.stroke();
            q.restore();
          }
          q.beginPath();
          q.moveTo(0, -s * .2);
          q.lineTo(-s * .08, -s * .72);
          q.moveTo(0, -s * .2);
          q.lineTo(s * .08, -s * .72);
          q.stroke();
        })
      };
    });

    butterflyBursts = [];
    butterflyTrails = [];

    if (sceneMode === "gallery") createGalleryItems();
  }

  let treeParticleGroups = [];

  const photoImages = CONFIG.photos.map(u => {
    const i = new Image();
    i.onload = () => {
      if (sceneMode === "gallery") createGalleryItems();
    };
    i.src = u;
    return i;
  });

  function drawRoundedRect(q, x, y, w, h, r) {
    q.beginPath();
    q.moveTo(x + r, y);
    q.arcTo(x + w, y, x + w, y + h, r);
    q.arcTo(x + w, y + h, x, y + h, r);
    q.arcTo(x, y + h, x, y, r);
    q.arcTo(x, y, x + w, y, r);
    q.closePath();
  }

  function createPhotoCard(i) {
    const w = 128, h = 184, im = photoImages.length ? photoImages[i % photoImages.length] : null, x = 7, y = 7, iw = w - 14, ih = h - 14;
    return createSprite(w + 14, h + 14, q => {
      q.save();
      q.shadowColor = "#0008";
      q.shadowBlur = 11;
      q.shadowOffsetY = 4;
      q.fillStyle = "#eee9dc";
      drawRoundedRect(q, x, y, w, h, 4);
      q.fill();
      q.restore();

      drawRoundedRect(q, x, y, w, h, 4);
      q.fillStyle = "#f4f0e5";
      q.fill();

      drawRoundedRect(q, x + 4, y + 4, w - 8, h - 8, 2);
      q.save();
      q.clip();

      if (im && im.complete && im.naturalWidth) {
        const k = Math.max(iw / im.width, ih / im.height), sw = iw / k, sh = ih / k;
        q.drawImage(im, (im.width - sw) / 2, (im.height - sh) / 2, sw, sh, x + 7, y + 7, iw - 14, ih - 14);
      } else {
        const r = q.createLinearGradient(x, y, x + w, y + h);
        r.addColorStop(0, ["#42675f", "#7e5960", "#8a7952", "#435c72"][i % 4]);
        r.addColorStop(1, "#142331");
        q.fillStyle = r;
        q.fillRect(x + 7, y + 7, iw - 14, ih - 14);
        q.fillStyle = "#e7dfc7";
        q.font = "32px serif";
        q.textAlign = "center";
        q.fillText("✦", x + w / 2, y + h / 2 + 10);
      }

      const sheen = q.createLinearGradient(0, y + 5, 0, y + h * .55);
      sheen.addColorStop(0, "#fffdf024");
      sheen.addColorStop(1, "#fffdf000");
      q.fillStyle = sheen;
      q.fillRect(x + 5, y + 5, w - 10, h * .48);

      q.restore();

      drawRoundedRect(q, x + 3.5, y + 3.5, w - 7, h - 7, 3);
      q.strokeStyle = "#c6b582";
      q.lineWidth = .75;
      q.stroke();

      drawRoundedRect(q, x + 6, y + 6, w - 12, h - 12, 2);
      q.strokeStyle = "#fffdf0a8";
      q.lineWidth = .55;
      q.stroke();

      q.fillStyle = "#d9c68f";
      q.globalAlpha = .9;
      q.beginPath();
      q.arc(x + w - 9, y + 9, 1.05, 0, FULL_CIRCLE);
      q.fill();
    });
  }

  function wrapWishText(text, font, maxWidth) {
    canvasContext.save();
    canvasContext.font = font;
    const lines = [];
    let line = "";
    for (const word of String(text).split(/\s+/)) {
      const candidate = line ? line + " " + word : word;
      if (line && canvasContext.measureText(candidate).width > maxWidth) {
        lines.push(line);
        line = word;
      } else line = candidate;
    }
    if (line) lines.push(line);
    canvasContext.restore();
    return lines;
  }

  const createWishTextCard = t => {
    const font = "italic 500 26px 'Cormorant Garamond',serif",
      maxText = 238,
      lines = wrapWishText(t, font, maxText),
      w = Math.min(278, Math.max(152, ...lines.map(line => {
        canvasContext.save();
        canvasContext.font = font;
        const width = canvasContext.measureText(line).width;
        canvasContext.restore();
        return width + 38;
      }))),
      lineHeight = 27,
      h = Math.max(58, lines.length * lineHeight + 30);

    return createSprite(w, h, q => {
      q.save();
      q.shadowColor = "#d9c58d24";
      q.shadowBlur = 15;
      q.shadowOffsetY = 3;
      const r = q.createLinearGradient(0, 0, w, h);
      r.addColorStop(0, "#294b50e8");
      r.addColorStop(.48, "#153640e8");
      r.addColorStop(1, "#0c2634e8");
      drawRoundedRect(q, 1, 1, w - 2, h - 2, 10);
      q.fillStyle = r;
      q.fill();
      q.restore();

      q.save();
      drawRoundedRect(q, 2, 2, w - 4, h - 4, 9);
      q.clip();
      const bloom = q.createRadialGradient(w * .5, 0, 0, w * .5, 0, h * .95);
      bloom.addColorStop(0, "#f4dfae20");
      bloom.addColorStop(.65, "#e9d49a08");
      bloom.addColorStop(1, "#e9d49a00");
      q.fillStyle = bloom;
      q.fillRect(0, 0, w, h);
      q.restore();

      q.textAlign = "center";
      q.textBaseline = "middle";
      q.font = font;
      q.shadowColor = "#e7d39a45";
      q.shadowBlur = 6;
      q.fillStyle = "#f5eddd";

      const startY = h / 2 - (lines.length - 1) * lineHeight / 2 + 1;
      lines.forEach((line, index) => q.fillText(line, w / 2, startY + index * lineHeight, maxText));

      q.globalAlpha = .62;
      q.fillStyle = "#f0dca4";
      q.beginPath();
      q.arc(w / 2, 9, 1.1, 0, FULL_CIRCLE);
      q.fill();
    });
  };

  function createGalleryItems() {
    const list = [];
    const entryCount = Math.max(photoImages.length, CONFIG.wishes.length);
    for (let index = 0; index < entryCount; index++) {
      if (index < photoImages.length) list.push({ photo: index });
      if (index < CONFIG.wishes.length) list.push({ text: CONFIG.wishes[index] });
    }
    const totalEntries = list.length;
    galleryItems = list.map((entry, index) => {
      const y = 1 - 2 * (index + 0.5) / totalEntries;
      const radius = Math.sqrt(1 - y * y);
      const angle = index * 2.39996;
      return Object.assign(entry, {
        order: index,
        v: [Math.cos(angle) * radius, y, Math.sin(angle) * radius],
        p: randomBetween(0, FULL_CIRCLE),
        img: entry.text ? createWishTextCard(entry.text) : createPhotoCard(entry.photo)
      });
    });

    galleryDust = Array.from(
      { length: viewportWidth < 700 ? 350 : 700 },
      (_, i) => {
        const arm = i % 3, d = Math.pow(Math.random(), .7), a = arm * FULL_CIRCLE / 3 + d * 4.5 + randomBetween(-.3, .3), r = .15 + d * 1.6;
        return [
          Math.cos(a) * r,
          randomBetween(-.07, .07) * (1.7 - d),
          Math.sin(a) * r,
          randomBetween(.8, 2.2),
          ["#fff", "#ffe3a0", "#a9d4ff", "#ffb6d9"][i % 4]
        ];
      }
    );
  }

  let galleryTilt = -.28, galleryTiltVelocity = 0, galleryDust = [];

  function renderGallery(t, dt) {
    const S = Math.min(Math.max(viewportWidth, 600), viewportHeight * 1.6) / 1000,
      rad = Math.min(viewportWidth * .42, viewportHeight * .49),
      ap = Math.min(1, Math.max(0, (t - burstStartTime - 1.8) / 1.6)),
      grow = .3 + .7 * (1 - Math.pow(1 - ap, 3));

    if (pointerDragX === null) {
      galleryTilt += galleryTiltVelocity * dt;
      galleryTiltVelocity *= .95;
      galleryTilt += (-.28 + Math.sin(t * .35) * .3 - galleryTilt) * dt * .4;
    }

    const cy = viewportHeight * .47, ct = Math.cos(galleryTilt), st = Math.sin(galleryTilt), cr = Math.cos(.18), sr = Math.sin(.18);

    const projectPoint = (v, an, k) => {
      const c = Math.cos(an), nn = Math.sin(an), x = v[0] * c + v[2] * nn, z0 = v[2] * c - v[0] * nn, y = v[1] * ct - z0 * st, z = v[1] * st + z0 * ct, per = 3.2 / (3.2 - z * k);
      return [centerX + (x * cr - y * sr) * rad * k * per, cy + (x * sr + y * cr) * rad * k * per, z, per];
    };

    for (const d of galleryDust) {
      const q = projectPoint(d, sceneRotation * .6, grow);
      canvasContext.globalAlpha = ap * Math.max(.15, .55 + q[2] * .3);
      canvasContext.fillStyle = d[4];
      canvasContext.fillRect(q[0], q[1], d[3] * q[3], d[3] * q[3]);
    }

    for (const o of galleryItems) {
      const q = projectPoint(o.v, sceneRotation, grow * (o.text ? 1.45 : 1.15));
      o.sx = q[0];
      o.sy = q[1] + Math.sin(t + o.p) * 5;
      o.z = q[2];
      o.k = S * q[3] * (o.text ? .74 : .67);
    }

    galleryItems.sort((a, b) => a.z - b.z);

    for (const o of galleryItems) {
      const delay = o.order * .038, reveal = Math.max(0, Math.min(1, (t - galleryAnimationStartTime - delay) / .44)), ease = 1 - Math.pow(1 - reveal, 3);
      if (reveal <= 0) continue;
      const depthAlpha = Math.max(.3, Math.min(1, .7 + o.z * .45)), alpha = ap * depthAlpha * ease;
      const hover = hoveredGalleryItem === o ? 1 : 0, scale = o.text ? (.96 + .04 * ease) : (.94 + .06 * ease);

      if (hover) {
        canvasContext.save();
        canvasContext.globalCompositeOperation = "screen";
        canvasContext.globalAlpha = alpha * .2;
        const halo = canvasContext.createRadialGradient(o.sx, o.sy, 1, o.sx, o.sy, Math.max(o.img.w, o.img.h) * o.k * .78);
        halo.addColorStop(0, "#e8d39a40");
        halo.addColorStop(1, "#e8d39a00");
        canvasContext.fillStyle = halo;
        canvasContext.beginPath();
        canvasContext.ellipse(o.sx, o.sy, o.img.w * o.k * .62, o.img.h * o.k * .58, 0, 0, FULL_CIRCLE);
        canvasContext.fill();
        canvasContext.restore();
      }

      canvasContext.globalAlpha = alpha;
      drawSprite(o.img, o.sx, o.sy, o.k * scale * (1 + hover * .025));
    }

    canvasContext.globalAlpha = 1;
    canvasContext.globalCompositeOperation = "source-over";
  }

  function renderTreeExplosion(b) {
    const p = Math.min(1, b / 2.5), e = p * p * (3 - 2 * p), a = 1 - p, cols = Object.keys(glowSprites);
    canvasContext.globalCompositeOperation = "lighter";
    for (let i = 0; i < treeParticles.length; i += 14) {
      const d = treeParticles[i], c = glowSprites[cols[i % 4]];
      for (let j = 0; j < 3; j++) {
        const q = Math.max(0, e - j * .035), an = d.ang + sceneRotation + q * 2.2, r = d.rad + q * (19.5 + (i % 31) * 2.4);
        canvasContext.globalAlpha = a * (1 - j * .3);
        drawSprite(c, centerX + Math.sin(an) * r, treeBaseY + d.y - q * treeHeight * (.162 + (i % 53) / 80 * 1.08) + Math.cos(an) * r * .12, (.36 - j * .06) * (1 + (i % 5) * .12));
      }
    }
    canvasContext.globalAlpha = a * a;
    drawSprite(glowSprites["#ffd86b"], centerX, treeBaseY - treeHeight * .45, treeHeight * (.0015 + e * .0018));
    canvasContext.globalAlpha = 1;
    canvasContext.globalCompositeOperation = "source-over";
  }

  function renderTree(t, burst) {
    const cs = Math.cos(sceneRotation), sn = Math.sin(sceneRotation), fade = burst ? Math.max(0, 1 - burst / 1.4) : 1, b2 = burst * burst * .47;
    canvasContext.lineCap = "round";

    for (const front of [false, true]) {
      canvasContext.globalAlpha = (front ? 1 : .42) * fade;
      for (const list of treeParticleGroups) {
        const d0 = list[0], line = d0.type === 1;
        canvasContext.beginPath();
        canvasContext.strokeStyle = canvasContext.fillStyle = d0.c;
        canvasContext.lineWidth = .72;

        for (const d of list) {
          if (!burst && d.at > t) continue;
          const si = Math.sin(d.ang), co = Math.cos(d.ang), z = co * cs - si * sn;
          if ((z >= 0) !== front) continue;

          const xx = si * cs + co * sn, x = centerX + xx * d.rad + d.ox + d.vx * b2, y = treeBaseY + d.y + d.vy * burst + z * d.rad * .06;

          if (line) {
            canvasContext.moveTo(x, y);
            canvasContext.lineTo(x + d.dx * xx, y + d.dy);
          } else {
            canvasContext.beginPath();
            canvasContext.arc(x, y, Math.max(.35, d.s * .48), 0, FULL_CIRCLE);
            canvasContext.fill();
          }
        }
        line ? canvasContext.stroke() : canvasContext.fill();
      }
    }

    if (!burst) for (const d of treeLights) if (t > d.u * 3.6 + .3) {
      const a = d.ang + sceneRotation, z = Math.cos(a);
      canvasContext.globalAlpha = (.49 + .22 * Math.sin(t * 1.25 + d.p)) * (z < 0 ? .38 : 1);
      drawSprite(glowSprites[d.c], centerX + Math.sin(a) * d.rad, treeBaseY + d.y + z * d.rad * .06, d.s / 30.5);
    }

    canvasContext.globalAlpha = 1;

    const s = Math.min(1, Math.max(0, t - 3.9)), y = treeBaseY - treeHeight;

    if (s && burst < .2) {
      canvasContext.globalAlpha = .28;
      drawSprite(glowSprites["#ffd86b"], centerX, y, treeHeight * .0027 * s);
      canvasContext.globalAlpha = 1;
      canvasContext.globalCompositeOperation = "source-over";
      canvasContext.fillStyle = "#fff0a8";
      canvasContext.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = i * Math.PI / 5 - Math.PI / 2, r = (i % 2 ? .014 : .034) * treeHeight * s;
        canvasContext.lineTo(centerX + Math.cos(a) * r, y + Math.sin(a) * r);
      }
      canvasContext.fill();
    }

    canvasContext.globalCompositeOperation = "source-over";
  }

  function renderButterflyBursts(t) {
    butterflyBursts = butterflyBursts.filter(b => t - b.at < 1.12);
    if (!butterflyBursts.length) return;

    canvasContext.save();
    canvasContext.globalCompositeOperation = "lighter";

    for (const b of butterflyBursts) {
      const p = Math.max(0, Math.min(1, (t - b.at) / 1.12)), fade = 1 - p;

      const glow = canvasContext.createRadialGradient(b.x, b.y, 0, b.x, b.y, 13 + p * 32);
      glow.addColorStop(0, "#fff4d6" + (Math.round(fade * 105).toString(16).padStart(2, "0")));
      glow.addColorStop(.34, b.color + Math.round(fade * 55).toString(16).padStart(2, "0"));
      glow.addColorStop(1, b.color + "00");

      canvasContext.globalAlpha = fade * .72;
      canvasContext.fillStyle = glow;
      canvasContext.beginPath();
      canvasContext.arc(b.x, b.y, 13 + p * 32, 0, FULL_CIRCLE);
      canvasContext.fill();

      for (let ring = 0; ring < 2; ring++) {
        const rp = Math.max(0, p - ring * .12), radius = 4 + rp * (ring ? 43 : 32);
        canvasContext.globalAlpha = fade * (ring ? .32 : .78);
        canvasContext.strokeStyle = ring ? "#fff0c8" : b.color;
        canvasContext.lineWidth = (ring ? .85 : 1.35) * fade;
        canvasContext.beginPath();
        canvasContext.arc(b.x, b.y, radius, 0, FULL_CIRCLE);
        canvasContext.stroke();
      }

      for (let i = 0; i < 14; i++) {
        const a = i / 14 * FULL_CIRCLE + b.phase, r = 5 + p * (23 + (i % 4) * 5), x = b.x + Math.cos(a) * r, y = b.y + Math.sin(a) * r;
        const size = (i % 4 === 0 ? 2.15 : 1.25) * fade + .12;
        canvasContext.globalAlpha = fade * (i % 4 === 0 ? .95 : .68);
        canvasContext.fillStyle = i % 3 === 0 ? "#fff5d8" : b.color;
        canvasContext.beginPath();
        canvasContext.arc(x, y, size, 0, FULL_CIRCLE);
        canvasContext.fill();

        if (i % 4 === 0) {
          canvasContext.globalAlpha = fade * .8;
          canvasContext.lineWidth = .85 * fade;
          canvasContext.beginPath();
          canvasContext.moveTo(x - 3.4 * fade, y);
          canvasContext.lineTo(x + 3.4 * fade, y);
          canvasContext.moveTo(x, y - 3.4 * fade);
          canvasContext.lineTo(x, y + 3.4 * fade);
          canvasContext.stroke();
        }
      }

      canvasContext.globalAlpha = fade * .95;
      canvasContext.fillStyle = "#fff4d4";
      canvasContext.font = "18px Georgia,serif";
      canvasContext.textAlign = "center";
      canvasContext.fillText("✧", b.x, b.y - 12 - p * 17);
    }

    canvasContext.restore();
    canvasContext.globalAlpha = 1;
    canvasContext.globalCompositeOperation = "source-over";
  }

  function findButterflyAt(x, y) {
    if (sceneMode !== "tree") return null;
    for (let i = butterflies.length - 1; i >= 0; i--) {
      const f = butterflies[i], scale = f.wingScale || 1;
      if (!f.flight && f.alpha > .12 && Math.abs(x - f.sx) < Math.max(18, f.img.w * .47 * scale) && Math.abs(y - f.sy) < Math.max(16, f.img.h * .43)) return f;
    }
    return null;
  }

  function getButterflyDrift(f, t) {
    const wander = Math.max(0, Math.min(1, (t - 4.05) / 2.0));
    return {
      x: (Math.sin(t * .36 + f.p) * viewportWidth * .055 + Math.sin(t * .19 + f.p * 1.7) * viewportWidth * .027) * wander,
      y: (Math.sin(t * .61 + f.p * 2) * viewportHeight * .046 + Math.cos(t * .27 + f.p) * viewportHeight * .025) * wander
    };
  }

  function moveButterflyToNewPosition(f, at) {
    const start = { x: f.sx, y: f.sy }, short = Math.min(viewportWidth, viewportHeight);
    const marginX = Math.min(viewportWidth * .2, Math.max(42, f.img.w * .52));
    const marginY = Math.min(viewportHeight * .16, Math.max(42, f.img.h * .52));
    const bounds = { minX: marginX, maxX: viewportWidth - marginX, minY: marginY, maxY: viewportHeight - marginY };
    const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

    let target = null, bestScore = -Infinity;
    for (let i = 0; i < 24; i++) {
      const angle = randomBetween(0, FULL_CIRCLE), distance = short * randomBetween(.2, .34);
      const candidate = {
        x: clamp(start.x + Math.cos(angle) * distance, bounds.minX, bounds.maxX),
        y: clamp(start.y + Math.sin(angle) * distance * .78, bounds.minY, bounds.maxY)
      };
      const travel = Math.hypot(candidate.x - start.x, candidate.y - start.y);
      if (travel < short * .105) continue;
      let nearest = short;
      for (const other of butterflies) {
        if (other === f) continue;
        nearest = Math.min(nearest, Math.hypot(candidate.x - other.sx, candidate.y - other.sy));
      }
      const score = Math.min(nearest, short * .48) + travel * .1 + randomBetween(0, 3);
      if (score > bestScore) {
        bestScore = score;
        target = candidate;
      }
    }

    if (!target) {
      target = {
        x: clamp(start.x + (start.x < centerX ? 1 : -1) * short * .2, bounds.minX, bounds.maxX),
        y: clamp(start.y + randomBetween(-.12, .12) * short, bounds.minY, bounds.maxY)
      };
    }

    const dx = target.x - start.x, dy = target.y - start.y, len = Math.max(1, Math.hypot(dx, dy));
    const px = -dy / len, py = dx / len, curve = randomBetween(-1, 1) * Math.min(36, len * .2);
    const point = (u, bend) => ({
      x: clamp(start.x + dx * u + px * bend, bounds.minX, bounds.maxX),
      y: clamp(start.y + dy * u + py * bend, bounds.minY, bounds.maxY)
    });

    f.flight = {
      at,
      duration: 2.15 + randomBetween(0, .3),
      p0: { x: start.x / viewportWidth, y: start.y / viewportHeight },
      p1: (() => {
        const p = point(.28, curve);
        return { x: p.x / viewportWidth, y: p.y / viewportHeight };
      })(),
      p2: (() => {
        const p = point(.72, curve * .68);
        return { x: p.x / viewportWidth, y: p.y / viewportHeight };
      })(),
      p3: { x: target.x / viewportWidth, y: target.y / viewportHeight }
    };

    f.popUntil = at + .72;
  }

  function renderButterflyTrails(t) {
    butterflyTrails = butterflyTrails.filter(p => t - p.at < .36);
    if (!butterflyTrails.length) return;

    canvasContext.save();
    canvasContext.globalCompositeOperation = "lighter";
    for (const p of butterflyTrails) {
      const age = (t - p.at) / .36, fade = (1 - age) * .18;
      canvasContext.globalAlpha = fade;
      canvasContext.fillStyle = p.color;
      canvasContext.beginPath();
      canvasContext.arc(p.x, p.y, p.r * (1 - age * .35), 0, FULL_CIRCLE);
      canvasContext.fill();
    }
    canvasContext.restore();
    canvasContext.globalAlpha = 1;
    canvasContext.globalCompositeOperation = "source-over";
  }

  function renderFrame(now) {
    const t = (now - startTime) / 1000, dt = Math.min(.05, (now - previousFrameTime) / 1000), burst = sceneMode === "burst" ? Math.max(.001, t - burstStartTime) : 0;
    previousFrameTime = now;

    if (pointerDragX === null) {
      sceneRotation += rotationVelocity * dt;
      rotationVelocity += (.035 - rotationVelocity) * dt * .9;
    }

    canvasContext.drawImage(backgroundSprite, 0, 0, viewportWidth, viewportHeight);

    canvasContext.save();
    canvasContext.globalCompositeOperation = "screen";

    for (const s of stars) {
      canvasContext.globalAlpha = s.a * (.72 + .28 * Math.sin(t * s.v + s.p));
      canvasContext.fillStyle = "#dbe6e8";
      canvasContext.beginPath();
      canvasContext.arc(s.x, s.y, s.r, 0, FULL_CIRCLE);
      canvasContext.fill();
    }

    for (const f of snowflakes) {
      f.y = (f.y + f.v * dt) % viewportHeight;
      const x = f.x + Math.sin(t * .38 + f.p) * 7;
      canvasContext.globalAlpha = .25 + .34 * Math.abs(Math.sin(t * .7 + f.p));
      canvasContext.fillStyle = "#e8eff0";
      canvasContext.beginPath();
      canvasContext.arc(x, f.y, f.r, 0, FULL_CIRCLE);
      canvasContext.fill();
    }

    canvasContext.restore();
    canvasContext.globalAlpha = 1;
    canvasContext.globalCompositeOperation = "source-over";

    if (sceneMode === "gallery") renderGallery(t, dt);
    else {
      if (burst) renderTreeExplosion(burst);
      if (burst < 1.4) {
        canvasContext.save();
        renderTree(t, burst);
        canvasContext.restore();
      }
      const a = Math.min(1, Math.max(0, t - 2.8)) * Math.max(0, 1 - burst / 1.8);
      if (a) for (const f of butterflies) {

        let qx, qy, flightAngle = 0;

        if (f.flight) {
          const flight = f.flight, progress = Math.max(0, (t - flight.at) / flight.duration);
          if (progress >= 1) {
            const landing = { x: flight.p3.x * viewportWidth, y: flight.p3.y * viewportHeight }, drift = getButterflyDrift(f, t);
            f.x = (landing.x - drift.x) / viewportWidth;
            f.y = (landing.y - drift.y) / viewportHeight;
            f.flight = null;
          } else {
            const e = progress * progress * (3 - 2 * progress), u = 1 - e, { p0, p1, p2, p3 } = flight;
            const u2 = u * u, e2 = e * e, u3 = u2 * u, e3 = e2 * e;
            const px = u3 * p0.x + 3 * u2 * e * p1.x + 3 * u * e2 * p2.x + e3 * p3.x;
            const py = u3 * p0.y + 3 * u2 * e * p1.y + 3 * u * e2 * p2.y + e3 * p3.y;
            const dx = 3 * u2 * (p1.x - p0.x) + 6 * u * e * (p2.x - p1.x) + 3 * e2 * (p3.x - p2.x);
            const dy = 3 * u2 * (p1.y - p0.y) + 6 * u * e * (p2.y - p1.y) + 3 * e2 * (p3.y - p2.y);
            const flutter = Math.sin((t - flight.at) * 6.2 + f.p);
            qx = px * viewportWidth + flutter * 1.7;
            qy = py * viewportHeight + Math.sin((t - flight.at) * 7.1 + f.p) * 2.1;
            flightAngle = Math.atan2(dy * viewportHeight, dx * viewportWidth) * .075 + flutter * .018;
            if (t - (f.lastTrailAt ?? -Infinity) > .13 && progress < .96) {
              butterflyTrails.push({ x: qx, y: qy, at: t, color: f.color, r: randomBetween(.45, .95) });
              f.lastTrailAt = t;
            }
          }
        }

        if (!f.flight) {
          const drift = getButterflyDrift(f, t);
          const marginX = Math.min(viewportWidth * .2, Math.max(42, f.img.w * .52));
          const marginY = Math.min(viewportHeight * .16, Math.max(42, f.img.h * .52));
          qx = Math.max(marginX, Math.min(viewportWidth - marginX, f.x * viewportWidth + drift.x));
          qy = Math.max(marginY, Math.min(viewportHeight - marginY, f.y * viewportHeight + drift.y));
        }

        const flying = !!f.flight, pop = Math.max(0, Math.min(1, (f.popUntil - t) / .72));
        const wing = (.62 + .38 * Math.cos(t * (flying ? 12.5 : pop > 0 ? 17 : 9.7) + f.p));
        f.sx = qx;
        f.sy = qy;
        f.alpha = a;
        f.wingScale = Math.max(.24, wing);

        canvasContext.save();
        canvasContext.translate(qx, qy);
        canvasContext.rotate(flying ? flightAngle : Math.sin(t + f.p) * .16);
        if (pop > 0) {
          canvasContext.save();
          canvasContext.globalCompositeOperation = "screen";
          canvasContext.globalAlpha = pop * .38;
          const halo = canvasContext.createRadialGradient(0, 0, 1, 0, 0, f.size * 2.25);
          halo.addColorStop(0, "#fff5d875");
          halo.addColorStop(.38, f.color + "55");
          halo.addColorStop(1, f.color + "00");
          canvasContext.fillStyle = halo;
          canvasContext.beginPath();
          canvasContext.arc(0, 0, f.size * 2.25, 0, FULL_CIRCLE);
          canvasContext.fill();
          canvasContext.restore();
        }

        canvasContext.scale(wing * (1 + pop * .12), 1 + pop * .1);
        canvasContext.globalAlpha = a;
        canvasContext.shadowColor = f.color;
        canvasContext.shadowBlur = flying ? 3.2 + Math.sin(t * 3.2 + f.p) * .9 + pop * 6 : pop * 12;
        drawSprite(f.img, 0, 0);
        canvasContext.restore();

      }
    }

    renderButterflyBursts(t);
    renderButterflyTrails(t);

    canvasContext.drawImage(snowHillSprite, 0, 0, viewportWidth, viewportHeight);

    byId("env").hidden = !(sceneMode === "tree" && t > 4.4 && byId("veil").hidden);

    if (burst > 2.5) {
      sceneMode = "gallery";
      galleryAnimationStartTime = t;
      hoveredGalleryItem = null;
      createGalleryItems();
    }

    rafId = requestAnimationFrame(renderFrame);
  }

  byId("env").onclick = () => {
    byId("veil").hidden = false;
    byId("x").focus();
    audio && audio.play().catch(() => { });
  };

  function closeLetter() {
    byId("veil").hidden = true;
    byId("env").focus();
  }

  byId("x").onclick = closeLetter;

  const keydownHandler = e => {
    if (e.key !== "Escape") return;
    if (!viewer.hidden) closeGalleryDetail(); else if (!byId("veil").hidden) closeLetter();
  };
  addEventListener("keydown", keydownHandler);

  byId("open").onclick = () => {
    byId("veil").hidden = true;
    sceneMode = "burst";
    burstStartTime = (performance.now() - startTime) / 1000;
  };

  const viewer = byId("gallery-viewer"), viewerImage = byId("viewer-image"), viewerNote = byId("viewer-note-text");

  let lastViewerFocus = null;

  function openGalleryDetail(item) {
    lastViewerFocus = document.activeElement;
    viewer.classList.toggle("note-mode", !!item.text);

    if (item.text) {
      viewerNote.textContent = item.text;
      viewerImage.removeAttribute("src");
      byId("viewer-caption").textContent = "";
    } else {
      viewerImage.src = photoImages[item.photo % photoImages.length].src;
      viewerImage.alt = `${CONFIG.photoAltPrefix} ${item.photo + 1}`;
      byId("viewer-caption").textContent = CONFIG.photoCaption;
    }

    viewer.hidden = false;
    requestAnimationFrame(() => viewer.classList.add("open"));
    byId("viewer-close").focus();
  }

  function closeGalleryDetail() {
    if (viewer.hidden) return;
    viewer.classList.remove("open");
    window.setTimeout(() => {
      viewer.hidden = true;
      viewer.classList.remove("note-mode");
      if (lastViewerFocus && lastViewerFocus.focus) lastViewerFocus.focus();
    }, 340);
  }

  byId("viewer-close").addEventListener("click", closeGalleryDetail);

  viewer.addEventListener("click", e => {
    if (e.target === viewer) closeGalleryDetail();
  });

  function galleryItemAt(x, y) {
    for (let i = galleryItems.length - 1; i >= 0; i--) {
      const o = galleryItems[i];
      if (!o.img || !o.k) continue;
      if (Math.abs(x - o.sx) <= o.img.w * o.k * .52 && Math.abs(y - o.sy) <= o.img.h * o.k * .52) return o;
    }
    return null;
  }

  let lastY = 0;
  canvas.onpointerdown = e => {
    lastY = e.clientY;
    pointerDragX = e.clientX;
    pointerMovement = 0;
    canvas.setPointerCapture(e.pointerId);
  };

  canvas.onpointermove = e => {
    if (pointerDragX === null) {
      hoveredGalleryItem = sceneMode === "gallery" ? galleryItemAt(e.clientX, e.clientY) : null;
      canvas.style.cursor = sceneMode === "gallery" ? (hoveredGalleryItem ? "pointer" : "grab") : (findButterflyAt(e.clientX, e.clientY) ? "pointer" : "grab");
      return;
    }

    hoveredGalleryItem = null;
    const dy = e.clientY - lastY;
    lastY = e.clientY;
    pointerMovement += Math.abs(dy);
    galleryTilt = Math.max(-1.2, Math.min(1.2, galleryTilt - dy * .006));
    galleryTiltVelocity = -dy * .1;

    const d = e.clientX - pointerDragX;
    pointerMovement += Math.abs(d);
    sceneRotation += d * .008;
    rotationVelocity = Math.max(-4, Math.min(4, d * .4));
    pointerDragX = e.clientX;
  };

  canvas.onpointercancel = () => {
    pointerDragX = null;
    hoveredGalleryItem = null;
    canvas.style.cursor = "grab";
  };

  canvas.onpointerleave = () => {
    if (pointerDragX === null) {
      hoveredGalleryItem = null;
      canvas.style.cursor = "grab";
    }
  };

  canvas.onpointerup = e => {
    pointerDragX = null;
    if (pointerMovement > 6) return;

    if (sceneMode === "tree") {
      const f = findButterflyAt(e.clientX, e.clientY);
      if (f) {
        const hitAt = (performance.now() - startTime) / 1000;
        butterflyBursts.push({ x: f.sx, y: f.sy, at: hitAt, color: f.color, phase: randomBetween(0, FULL_CIRCLE) });
        moveButterflyToNewPosition(f, hitAt);
      }
      return;
    }

    if (sceneMode !== "gallery") return;
    const o = galleryItemAt(e.clientX, e.clientY);
    if (!o) return;
    openGalleryDetail(o);
  };

  const resizeHandler = () => rebuildScene();
  addEventListener("resize", resizeHandler);

  // Vẽ lại khi chính khung chứa đổi kích thước (vd: chuyển preview mobile/desktop).
  // Debounce vì ResizeObserver bắn liên tục trong lúc khung chuyển động.
  let frameResizeTimer = null;
  const frameResizeObserver = new ResizeObserver(() => {
    clearTimeout(frameResizeTimer);
    frameResizeTimer = setTimeout(() => rebuildScene(), 140);
  });
  frameResizeObserver.observe(root);

  rebuildScene();

  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => {
    if (sceneMode === "gallery") createGalleryItems();
  });

  let rafId = requestAnimationFrame(renderFrame);

  return {
    destroy() {
      cancelAnimationFrame(rafId);
      clearTimeout(frameResizeTimer);
      frameResizeObserver.disconnect();
      removeEventListener("resize", resizeHandler);
      removeEventListener("keydown", keydownHandler);
      root.querySelectorAll("canvas, #env, #veil, #gallery-viewer, style").forEach(el => el.remove());
      root.classList.remove("cc-root");
      if (audio) { audio.pause(); audio.src = ""; }
    }
  };
}

const CARD_CSS = `
:root { color-scheme: dark; }
.cc-root {
  margin: 0; height: 100%; overflow: hidden; position: relative;
  container-type: size;
  background: #07111d;
  font-family: "Cormorant Garamond",Georgia,serif;
  font-style: italic;
}
.cc-root canvas { position: absolute; inset: 0; width: 100%; height: 100%; touch-action: none; }
.cc-root button { font: inherit; cursor: pointer; }
.cc-root #env {
  position: absolute; z-index: 2; left: 50%;
  bottom: calc(3.4% + env(safe-area-inset-bottom));
  transform: translateX(-50%);
  width: 52px; height: 52px; min-width: 52px; padding: 0;
  display: grid; place-items: center; border-radius: 50%;
  border: 1px solid #d8c58a70;
  background: radial-gradient(circle at 35% 28%,#29414bdc 0%,#102633f2 56%,#091a28f2 100%);
  color: #e9d9ad;
  box-shadow: 0 0 0 4px #ffffff06,0 7px 22px #0006,inset 0 1px 0 #ffffff12;
  backdrop-filter: blur(9px) saturate(.92);
  -webkit-backdrop-filter: blur(9px) saturate(.92);
  transition: border-color .35s ease,box-shadow .35s ease,filter .35s ease;
  animation: ccEnvFloat 5.6s ease-in-out infinite,ccEnvButtonGlow 5.8s ease-in-out infinite;
}
.cc-root #env:before {
  content: ""; position: absolute; inset: -6px;
  border: 1px solid #e6d39a55; border-radius: 50%;
  pointer-events: none; opacity: 0; transform: scale(.9);
  animation: ccEnvHalo 5.8s ease-in-out infinite;
}
.cc-root #env:after {
  content: ""; position: absolute; right: 8px; top: 7px;
  width: 4px; height: 4px; border-radius: 50%;
  background: #f5e6b7; box-shadow: 0 0 7px 2px #ecd99a70;
  opacity: .34; transform: scale(.8);
  animation: ccEnvGlint 5.2s ease-in-out infinite;
}
.cc-root #env:hover {
  border-color: #f0dda5a6; filter: brightness(1.08);
  box-shadow: 0 0 0 4px #ffffff08,0 9px 25px #0007,0 0 18px #dfc88918,inset 0 1px 0 #ffffff16;
}
.cc-root #env:focus-visible { outline: 2px solid #ead8a4; outline-offset: 5px; }
.cc-root .env-symbol {
  width: 30px; height: 30px; display: grid; place-items: center;
  color: #e7d6a9; filter: drop-shadow(0 0 5px #d8c58a22);
  animation: ccEnvSymbolGlow 5.8s ease-in-out infinite;
}
.cc-root #env svg { width: 23px; height: 23px; fill: none; stroke: currentColor; stroke-width: 1.3; stroke-linecap: round; stroke-linejoin: round; }
@keyframes ccEnvFloat { 0%,100% { transform: translate(-50%,0); } 50% { transform: translate(-50%,-2px); } }
@keyframes ccEnvGlint { 0%,69%,100% { opacity: .24; transform: scale(.72); } 76% { opacity: .9; transform: scale(1.15); } 84% { opacity: .34; transform: scale(.85); } }
@keyframes ccEnvHalo { 0%,100% { transform: scale(.9); opacity: 0; } 34% { transform: scale(1.04); opacity: .32; } 58% { transform: scale(1.17); opacity: 0; } }
@keyframes ccEnvButtonGlow {
  0%,100% { box-shadow: 0 0 0 4px #ffffff06,0 7px 22px #0006,inset 0 1px 0 #ffffff12; }
  38% { box-shadow: 0 0 0 5px #e6d29a09,0 8px 24px #0006,0 0 17px #d9c17a2b,inset 0 1px 0 #ffffff14; }
  58% { box-shadow: 0 0 0 4px #e6d29a04,0 7px 22px #0006,0 0 9px #d9c17a16,inset 0 1px 0 #ffffff12; }
}
@keyframes ccEnvSymbolGlow { 0%,100% { filter: drop-shadow(0 0 4px #d8c58a20); } 40% { filter: drop-shadow(0 0 8px #f0dda56b); } 58% { filter: drop-shadow(0 0 5px #d8c58a35); } }
.cc-root #veil {
  position: absolute; inset: 0; z-index: 5;
  display: flex; align-items: center; justify-content: center;
  padding: 18px; box-sizing: border-box;
  background: #030914b8;
  backdrop-filter: blur(9px) saturate(.78);
  animation: ccVeilIn .55s ease both;
}
@keyframes ccVeilIn { from { opacity: 0; } }
@keyframes ccLetterIn { from { opacity: 0; transform: translateY(18px) scale(.975); } to { opacity: 1; transform: translateY(0) scale(1); } }
.cc-root #letter {
  position: relative; box-sizing: border-box;
  width: min(420px,92cqw); max-height: min(88cqh,760px);
  overflow: auto; padding: 47px 35px 31px;
  color: #f0eee4;
  background: linear-gradient(145deg,#15343cf7 0%,#0b2030fa 58%,#102d32f7 100%);
  border: 1px solid #d1bd82; border-radius: 5px;
  outline: 1px solid #e5d49b45; outline-offset: -8px;
  box-shadow: 0 24px 80px #0009,0 0 42px #d8c17a18;
  font-size: 16.5px; line-height: 1.72;
  animation: ccLetterIn .75s cubic-bezier(.2,.7,.2,1) both;
  scrollbar-width: thin; scrollbar-color: #bca97855 transparent;
}
.cc-root #letter:before { content: ""; position: absolute; inset: 7px; pointer-events: none; border: 1px solid #c8b77a2c; }
.cc-root #to { margin: 0 0 9px; color: #c9d6c7; font: 500 10px/1.3 Arial,sans-serif; letter-spacing: .22em; text-transform: uppercase; opacity: .9; }
.cc-root #title { margin: 0 0 18px; color: #f0d99a; font-size: clamp(24px,6.5cqw,38px); line-height: 1.05; text-shadow: 0 1px 1px #0008; letter-spacing: .015em; }
.cc-root #body { white-space: pre-line; color: #edf0e9; margin: 0 0 19px; animation: ccCopyIn .75s .18s ease both; }
.cc-root #sign { text-align: right; color: #ecdcae; font-size: 17px; margin: 0 0 25px; animation: ccCopyIn .75s .28s ease both; }
@keyframes ccCopyIn { from { opacity: 0; transform: translateY(7px); } to { opacity: 1; transform: translateY(0); } }
.cc-root #open {
  position: relative; z-index: 1;
  background: #a94350; color: #fff7ef;
  border: 1px solid #e9a9a06b; border-radius: 24px;
  padding: 10px 23px; box-shadow: 0 4px 12px #0004;
  font-style: normal; font-size: 14px; letter-spacing: .025em;
  transition: background .2s ease,transform .2s ease,box-shadow .2s ease;
}
.cc-root #open:hover { background: #bc5360; transform: translateY(-1px); box-shadow: 0 6px 16px #0005; }
.cc-root #open:active { transform: translateY(0); }
.cc-root #x {
  position: absolute; right: 13px; top: 12px;
  width: 27px; height: 27px; border-radius: 50%;
  background: #ffffff08; color: #e6e7df;
  border: 1px solid #ffffff2b; font-size: 16px; line-height: 1;
  display: grid; place-items: center; z-index: 2;
}
.cc-root .deco { position: absolute; pointer-events: none; }
.cc-root .holly { left: 15px; top: 13px; width: 29px; height: 19px; }
.cc-root .holly:before,.cc-root .holly:after {
  content: ""; position: absolute; width: 15px; height: 8px; top: 5px;
  background: #628a70; border: 1px solid #9cb59a66; border-radius: 100% 0 100% 0;
}
.cc-root .holly:before { left: 0; transform: rotate(28deg); }
.cc-root .holly:after { left: 9px; transform: scaleX(-1) rotate(28deg); }
.cc-root .berries {
  position: absolute; left: 11px; top: 8px; width: 5px; height: 5px; border-radius: 50%;
  background: #b65d58; box-shadow: 7px 1px 0 #a94e50,3px 7px 0 #c27666;
}
.cc-root .snow-ornament { right: 48px; top: 12px; color: #d8e4e7; font-size: 16px; font-style: normal; opacity: .8; }
.cc-root .mini-tree { right: 17px; bottom: 12px; width: 35px; height: 47px; }
.cc-root .mini-tree svg { width: 100%; height: 100%; overflow: visible; }
.cc-root #gallery-viewer {
  position: absolute; inset: 0; z-index: 8;
  display: flex; align-items: center; justify-content: center;
  padding: 22px; box-sizing: border-box;
  background: radial-gradient(ellipse at center,#102431c9 0%,#030914eF 100%);
  backdrop-filter: blur(11px) saturate(.82);
  -webkit-backdrop-filter: blur(11px) saturate(.82);
  opacity: 0; transition: opacity .32s ease;
}
.cc-root #gallery-viewer.open { opacity: 1; }
.cc-root #viewer-panel {
  position: relative; max-width: min(88cqw,760px); max-height: 88cqh;
  padding: 13px;
  border: 1px solid #d8c58a85; border-radius: 9px;
  background: linear-gradient(145deg,#f5f0e2 0%,#e7dfca 100%);
  box-shadow: 0 24px 80px #000b,0 0 34px #e2ca871f;
  transform: translateY(12px) scale(.965); opacity: 0;
  transition: transform .42s cubic-bezier(.2,.75,.2,1),opacity .32s ease;
}
.cc-root #gallery-viewer.open #viewer-panel { transform: translateY(0) scale(1); opacity: 1; }
.cc-root #viewer-image {
  display: block; max-width: min(82cqw,680px); max-height: 76cqh;
  object-fit: contain; border: 1px solid #bda977; border-radius: 3px;
  background: #12232b; box-shadow: 0 4px 18px #18232a24;
}
.cc-root #viewer-note {
  display: none; width: min(390px,76cqw); min-height: 150px; box-sizing: border-box;
  align-items: center; justify-content: center;
  padding: 37px 30px 31px; position: relative; overflow: hidden;
  border: 1px solid #ffffff0a; border-radius: 7px;
  background: radial-gradient(ellipse at 50% 0%,#38574d 0%,#18363b 48%,#0d2532 100%);
  box-shadow: inset 0 1px 0 #ffffff12,0 8px 28px #07182066,0 0 34px #dfca8b12;
  color: #f1e8d2; text-align: center;
}
.cc-root #viewer-note:before,.cc-root #viewer-note:after {
  content: "✦"; position: absolute; color: #e9d59b; font-size: 11px; opacity: .48; text-shadow: 0 0 8px #e9d59b55;
}
.cc-root #viewer-note:before { top: 16px; left: 50%; transform: translateX(-50%); }
.cc-root #viewer-note:after { bottom: 12px; left: 50%; transform: translateX(-50%); font-size: 9px; opacity: .48; }
.cc-root #viewer-note-text {
  font: italic 500 27px/1.45 "Cormorant Garamond",Georgia,serif;
  text-shadow: 0 1px 10px #e3ce9640; animation: ccNoteReveal .68s .08s both;
}
@keyframes ccNoteReveal {
  from { opacity: 0; transform: translateY(9px) scale(.985); filter: blur(2px); }
  to { opacity: 1; transform: translateY(0) scale(1); filter: blur(0); }
}
.cc-root #viewer-close {
  position: absolute; z-index: 2; right: -11px; top: -11px;
  width: 31px; height: 31px; border-radius: 50%; display: grid; place-items: center;
  background: #102b35; color: #f1e6c6;
  border: 1px solid #d6c18a; box-shadow: 0 3px 12px #0007;
  font: 16px/1 Arial,sans-serif;
  transition: transform .2s ease,background .2s ease;
}
.cc-root #viewer-close:hover { transform: rotate(8deg) scale(1.06); background: #1b4148; }
.cc-root #viewer-close:focus-visible { outline: 2px solid #f1dfaa; outline-offset: 4px; }
.cc-root #viewer-caption {
  margin: 9px 2px 0; color: #52615d;
  font: italic 14px/1.2 "Cormorant Garamond",Georgia,serif;
  text-align: center; letter-spacing: .035em;
}
.cc-root #gallery-viewer.note-mode #viewer-image-wrap,.cc-root #gallery-viewer.note-mode #viewer-caption { display: none; }
.cc-root #gallery-viewer.note-mode #viewer-note { display: flex; }
.cc-root [hidden] { display: none !important; }
@container (max-width:480px) {
  .cc-root #gallery-viewer { padding: 16px; }
  .cc-root #viewer-panel { padding: 9px; max-width: 92cqw; }
  .cc-root #viewer-image { max-width: 86cqw; max-height: 72cqh; }
  .cc-root #viewer-note { width: min(350px,82cqw); padding: 35px 23px 29px; min-height: 138px; }
  .cc-root #viewer-note-text { font-size: 25px; }
  .cc-root #letter { width: 94cqw; max-height: 87cqh; padding: 43px 25px 28px; font-size: 16px; line-height: 1.66; }
  .cc-root #title { font-size: clamp(29px,8cqw,35px); }
  .cc-root #body { line-height: 1.66; }
  .cc-root #env { width: 50px; height: 50px; min-width: 50px; }
}
@media (min-width:900px) and (min-height:700px) {
  .cc-root #letter { padding-top: 52px; padding-bottom: 36px; }
}
@media (prefers-reduced-motion:reduce) {
  .cc-root *,.cc-root *:before,.cc-root *:after {
    animation-duration: .01ms !important;
    animation-iteration-count: 1 !important;
    scroll-behavior: auto !important;
    transition: none !important;
  }
}
`;
