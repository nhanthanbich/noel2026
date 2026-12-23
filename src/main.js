import { initChristmasCard } from "./card/engine.js";
import { DEFAULT_CONFIG, cloneConfig, TEXT_FIELDS } from "./card/defaults.js";
import { getSupabase } from "./lib/supabase.js";

const app = document.getElementById("app");
let cardInstance = null;

function setDocTitle(title) {
  document.title = title || "Merry Christmas — Final Edition";
}

// ---------- Router ----------
function parseRoute() {
  const path = location.pathname.replace(/\/+$/, "");
  if (path === "/studio" || path.startsWith("/studio/")) return { name: "studio" };
  const m = path.match(/^\/(\d{9})$/);
  if (m) return { name: "view", slug: Number(m[1]) };
  return { name: "home" };
}

function navigate(path) {
  history.pushState(null, "", path);
  render();
}

window.addEventListener("popstate", render);

// ---------- Storage helpers ----------
function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error("Không đọc được tệp ảnh"));
    reader.readAsDataURL(file);
  });
}

function dataUrlToBlob(dataUrl) {
  const [meta, b64] = dataUrl.split(",");
  const mime = meta.match(/data:(.*?);/)[1] || "image/jpeg";
  const bin = atob(b64);
  const arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  return new Blob([arr], { type: mime });
}

async function uploadPhoto(supabase, dataUrl, slug) {
  const blob = dataUrlToBlob(dataUrl);
  const ext = blob.type === "image/png" ? "png" : blob.type === "image/webp" ? "webp" : "jpg";
  const path = `cards/${slug}/${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage.upload("photos", path, blob, {
    contentType: blob.type,
    upsert: false
  });
  if (error) throw error;
  return supabase.storage.from("photos").getPublicUrl(path).data.publicUrl;
}

async function uploadMusic(supabase, file, slug) {
  const ext = file.name.split(".").pop().toLowerCase() || "mp3";
  const path = `cards/${slug}/${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage.upload("photos", path, file, {
    contentType: file.type || "audio/mpeg",
    upsert: false
  });
  if (error) throw error;
  return supabase.storage.from("photos").getPublicUrl(path).data.publicUrl;
}

// ---------- Studio State (session only, không lưu localStorage) ----------
let studioState = null; // { config: {...}, photos: [{ dataUrl, caption, name }], wishes: [...] }

function createStudioState() {
  return {
    config: cloneConfig(DEFAULT_CONFIG),
    photos: [], // [{ dataUrl, caption }] — giữ thứ tự, kéo thả được
    wishes: cloneConfig(DEFAULT_CONFIG.wishes),
    musicFile: null // File nhạc người dùng chọn từ máy, chỉ upload khi Xuất bản
  };
}

function studioConfigFromState() {
  const c = cloneConfig(studioState.config);
  c.wishes = [...studioState.wishes];
  // Preview dùng dataUrl ảnh (nhẹ, đủ để hiển thị); bản xuất bản thay bằng URL storage.
  c.photos = studioState.photos.map(p => p.dataUrl);
  // Preview nhạc dùng blob URL tạm của file nhạc đã chọn.
  c.music = studioState.musicFile ? URL.createObjectURL(studioState.musicFile) : "";
  return c;
}

// ---------- Home ----------
function renderHome() {
  setDocTitle("Christmas Card Studio");
  app.innerHTML = `
  <style>
    .home-root { min-height:100vh; display:grid; place-items:center; background:radial-gradient(ellipse at center,#102d38 0%,#0a1d2b 55%,#030914 100%); color:#f0eee4; font-family:"Cormorant Garamond",Georgia,serif; padding:24px; box-sizing:border-box; }
    .home-card { text-align:center; max-width:420px; }
    .home-card h1 { font-size:38px; font-style:italic; color:#f0d99a; margin:0 0 10px; }
    .home-card p { color:#c9d6c7; line-height:1.6; margin:0 0 28px; font-size:17px; }
    .home-btn { background:#a94350; color:#fff7ef; border:1px solid #e9a9a06b; border-radius:24px; padding:12px 30px; font-size:15px; letter-spacing:.025em; cursor:pointer; font-family:inherit; transition:background .2s,transform .2s; }
    .home-btn:hover { background:#bc5360; transform:translateY(-1px); }
  </style>
  <div class="home-root">
    <div class="home-card">
      <h1>Christmas Card Studio</h1>
      <p>Tạo thiệp Giáng sinh cá nhân: chỉnh mọi dòng chữ, thêm ảnh kỷ niệm, xem trước trực tiếp rồi xuất bản để nhận link công khai.</p>
      <button class="home-btn" id="go-studio">Mở Studio</button>
    </div>
  </div>`;
  app.querySelector("#go-studio").onclick = () => navigate("/studio");
}

// ---------- Public card view ----------
async function renderView(slug) {
  setDocTitle("Đang tải…");
  app.innerHTML = `<div style="min-height:100vh;display:grid;place-items:center;background:#07111d;color:#c9d6c7;font-family:'Cormorant Garamond',serif;font-style:italic">Đang tải thiệp…</div>`;

  const supabase = await getSupabase();

  if (!supabase) {
    showViewUnavailable("Thiệp cần kết nối dữ liệu để hiển thị. Vui lòng thử lại sau.");
    return;
  }

  const { data, error } = await supabase.from("cards").select("config").eq("slug", slug).maybeSingle();

  if (error || !data || !data.config) {
    showViewUnavailable("Không tìm thấy thiệp. Liên kết có thể không đúng hoặc thiệp đã bị gỡ.");
    return;
  }

  app.innerHTML = `<div class="cc-root" id="card-root" style="position:fixed;inset:0"></div>`;
  const root = app.querySelector("#card-root");
  setDocTitle(data.config.pageTitle || DEFAULT_CONFIG.pageTitle);
  cardInstance = initChristmasCard(root, data.config, { setDocumentTitle: false });
}

function showViewUnavailable(message) {
  setDocTitle("Không tìm thấy thiệp");
  app.innerHTML = `<div style="min-height:100vh;display:grid;place-items:center;background:#07111d;color:#c9d6c7;font-family:'Cormorant Garamond',serif;font-style:italic;text-align:center;padding:20px">
    <div><p style="font-size:22px;color:#f0d99a">Không mở được thiệp</p>
    <p>${message}</p>
    <a href="/" style="color:#e9d9ad">Về trang chủ</a></div></div>`;
}

// ---------- Studio ----------
function renderStudio() {
  if (!studioState) studioState = createStudioState();
  setDocTitle("Christmas Card Studio");

  app.innerHTML = `
  <style>
    * { box-sizing:border-box; }
    body { margin:0; font-family:Arial,sans-serif; }
    .studio { display:flex; height:100vh; overflow:hidden; background:#f4f2ee; color:#2c3a3f; }
    .studio-editor { width:410px; min-width:340px; overflow-y:auto; padding:22px 20px 40px; border-right:1px solid #e2ddd2; background:#fbfaf7; }
    .studio-preview { flex:1; display:flex; flex-direction:column; min-width:0; }
    .studio h1 { font-family:'Cormorant Garamond',serif; font-style:italic; color:#a94350; font-size:26px; margin:0 0 2px; }
    .studio-sub { color:#7d8a8f; font-size:12.5px; margin:0 0 18px; }
    .field { margin-bottom:14px; }
    .field label { display:block; font-size:11px; letter-spacing:.06em; text-transform:uppercase; color:#77848a; margin-bottom:4px; font-weight:bold; }
    .field input[type=text], .field textarea {
      width:100%; padding:8px 10px; border:1px solid #d8d2c4; border-radius:7px;
      font:inherit; font-size:13.5px; color:#2c3a3f; background:#fff; resize:vertical;
      transition:border-color .2s;
    }
    .field input:focus, .field textarea:focus { outline:none; border-color:#a94350; }
    .field .hint { font-size:11px; color:#9aa5aa; margin-top:3px; }
    .section { margin-top:24px; padding-top:16px; border-top:1px solid #e8e3d6; }
    .section h2 { font-size:13px; letter-spacing:.09em; text-transform:uppercase; color:#5c6b70; margin:0 0 12px; }
    .wish-row { display:flex; gap:6px; align-items:flex-start; margin-bottom:7px; }
    .wish-row textarea { flex:1; min-height:34px; }
    .icon-btn { border:1px solid #d8d2c4; background:#fff; border-radius:7px; width:30px; height:34px; cursor:pointer; font-size:13px; color:#5c6b70; flex-shrink:0; transition:background .15s; }
    .icon-btn:hover { background:#f1ede2; }
    .icon-btn.danger:hover { background:#f7e3e3; color:#a94350; }
    .photo-item { border:1px solid #d8d2c4; border-radius:9px; padding:9px; margin-bottom:9px; background:#fff; cursor:grab; transition:box-shadow .2s; }
    .photo-item.drag-over { box-shadow:0 0 0 2px #a9435055; }
    .photo-item img { width:100%; height:110px; object-fit:cover; border-radius:6px; display:block; }
    .photo-item .row { display:flex; gap:6px; margin-top:7px; }
    .photo-item input { flex:1; padding:6px 8px; border:1px solid #e2ddd2; border-radius:6px; font:inherit; font-size:12.5px; }
    .photo-item .cap-label { font-size:10.5px; color:#9aa5aa; margin-top:6px; display:block; }
    .add-btn { width:100%; padding:10px; border:1px dashed #b9ae94; background:transparent; border-radius:9px; color:#7c7256; cursor:pointer; font:inherit; font-size:13px; transition:background .15s; }
    .add-btn:hover { background:#f5f1e6; }
    .preview-bar { display:flex; align-items:center; gap:10px; padding:10px 16px; background:#fff; border-bottom:1px solid #e2ddd2; flex-shrink:0; flex-wrap:wrap; }
    .preview-bar .spacer { flex:1; }
    .device-toggle { display:flex; border:1px solid #d8d2c4; border-radius:8px; overflow:hidden; }
    .device-toggle button { border:none; background:#fff; padding:7px 15px; cursor:pointer; font:inherit; font-size:12.5px; color:#5c6b70; }
    .device-toggle button.active { background:#2c3a3f; color:#fff; }
    .preview-wrap { flex:1; display:grid; place-items:center; overflow:hidden; padding:18px; background:#eceadf; }
    .preview-frame { position:relative; overflow:hidden; border-radius:14px; box-shadow:0 14px 44px #0006; background:#07111d; transition:width .35s ease,height .35s ease; }
    .preview-frame.mobile { width:390px; height:min(760px,80vh); }
    .preview-frame.desktop { width:100%; height:100%; border-radius:0; box-shadow:none; }
    .publish-bar { padding:14px 16px; background:#fff; border-top:1px solid #e2ddd2; display:flex; gap:10px; align-items:center; flex-wrap:wrap; flex-shrink:0; }
    .publish-btn { background:#a94350; color:#fff7ef; border:none; border-radius:24px; padding:11px 26px; font:inherit; font-size:14px; cursor:pointer; transition:background .2s,transform .2s; }
    .publish-btn:hover:not(:disabled) { background:#bc5360; transform:translateY(-1px); }
    .publish-btn:disabled { opacity:.6; cursor:wait; }
    .publish-note { font-size:11.5px; color:#9aa5aa; }
    .result { display:none; padding:12px 14px; border-radius:9px; background:#eef4ec; border:1px solid #c8dcc4; font-size:13px; margin-top:12px; word-break:break-all; }
    .result.show { display:block; }
    .result .link { color:#3a6b3f; font-weight:bold; cursor:pointer; text-decoration:underline; }
    .result-btns { display:flex; gap:8px; margin-top:9px; }
    .result-btns button { border:1px solid #c8dcc4; background:#fff; border-radius:7px; padding:6px 12px; font:inherit; font-size:12px; cursor:pointer; }
    .error-msg { display:none; padding:10px 13px; border-radius:9px; background:#f9e9e9; border:1px solid #e2bcbc; color:#8c3a3a; font-size:12.5px; margin-top:12px; }
    .error-msg.show { display:block; }
    .loading-overlay { position:fixed; inset:0; background:#030914cc; display:none; place-items:center; z-index:50; color:#f0d99a; font-family:'Cormorant Garamond',serif; font-style:italic; font-size:20px; }
    .loading-overlay.show { display:grid; }
    @media (max-width:820px) {
      .studio { flex-direction:column; height:auto; overflow:auto; }
      .studio-editor { width:100%; min-width:0; border-right:none; border-bottom:1px solid #e2ddd2; max-height:60vh; }
      .studio-preview { min-height:70vh; }
    }
  </style>
  <div class="studio">
    <div class="studio-editor">
      <h1>Christmas Card Studio</h1>
      <p class="studio-sub">Mọi chỉnh sửa cập nhật xem trước ngay lập tức. Bản nháp chỉ tồn tại trong phiên này.</p>
      <div id="text-fields"></div>
      <div class="section">
        <h2>Lời chúc (gallery)</h2>
        <div id="wishes-list"></div>
        <button class="add-btn" id="add-wish">+ Thêm lời chúc</button>
      </div>
      <div class="section">
        <h2>Nhạc nền</h2>
        <input type="file" id="music-input" accept="audio/*" style="display:none" />
        <div id="music-status" style="display:none;align-items:center;gap:9px;padding:9px 11px;border:1px solid #d8d2c4;border-radius:9px;background:#fff;margin-bottom:8px;font-size:13px;">
          <span id="music-name" style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#2c3a3f"></span>
          <button class="icon-btn danger" id="remove-music" title="Xóa nhạc">✕</button>
        </div>
        <button class="add-btn" id="add-music">+ Chọn file nhạc từ máy (MP3…)</button>
        <p class="hint" style="font-size:11px;color:#9aa5aa;margin-top:8px">Nhạc chỉ phát sau khi người nhận mở thiệp. File chỉ được tải lên khi nhấn Xuất bản.</p>
      </div>
      <div class="section">
        <h2>Ảnh kỷ niệm</h2>
        <div id="photos-list"></div>
        <input type="file" id="photo-input" accept="image/*" multiple style="display:none" />
        <button class="add-btn" id="add-photo">+ Thêm ảnh (chọn nhiều cùng lúc)</button>
        <p class="hint" style="font-size:11px;color:#9aa5aa;margin-top:8px">Kéo để sắp xếp lại thứ tự ảnh. Ảnh chỉ được tải lên khi nhấn Xuất bản.</p>
      </div>
    </div>
    <div class="studio-preview">
      <div class="preview-bar">
        <strong style="font-family:'Cormorant Garamond',serif;font-style:italic;font-size:17px;color:#5c6b70">Xem trước</strong>
        <div class="device-toggle">
          <button id="device-mobile">Mobile</button>
          <button id="device-desktop" class="active">Desktop</button>
        </div>
        <div class="spacer"></div>
        <button class="publish-btn" id="reset-studio" style="background:#5c6b70;font-size:12.5px;padding:8px 18px">Đặt lại</button>
      </div>
      <div class="preview-wrap" id="preview-wrap">
        <div class="preview-frame desktop" id="preview-frame"></div>
      </div>
      <div class="publish-bar">
        <button class="publish-btn" id="publish">Xuất bản</button>
        <span class="publish-note">Ảnh và nội dung chỉ được lưu khi nhấn Xuất bản. Tải lại trang sẽ mất bản nháp.</span>
      </div>
      <div class="result" id="result">
        <div>Đã xuất bản! Link chia sẻ:</div>
        <div class="link" id="result-link"></div>
        <div class="result-btns">
          <button id="copy-link">Sao chép link</button>
          <button id="open-link">Xem thiệp</button>
        </div>
      </div>
      <div class="error-msg" id="error"></div>
    </div>
  </div>
  <div class="loading-overlay" id="loading">Đang tải ảnh lên và xuất bản…</div>`;

  const root = app.querySelector("#preview-frame");
  cardInstance = initChristmasCard(root, studioConfigFromState(), { setDocumentTitle: false });

  // ------- Text fields -------
  const fieldsWrap = app.querySelector("#text-fields");
  for (const f of TEXT_FIELDS) {
    const div = document.createElement("div");
    div.className = "field";
    const isLong = f.multiline || f.key === "body";
    div.innerHTML = `
      <label>${f.label}</label>
      ${isLong ? `<textarea data-key="${f.key}" rows="5"></textarea>` : `<input type="text" data-key="${f.key}" />`}
      <div class="hint">${f.hint}</div>`;
    fieldsWrap.appendChild(div);
    const input = div.querySelector("input,textarea");
    input.value = studioState.config[f.key] || "";
    input.addEventListener("input", () => {
      studioState.config[f.key] = input.value;
      refreshPreview();
    });
  }

  // ------- Wishes -------
  const wishesWrap = app.querySelector("#wishes-list");
  function renderWishes() {
    wishesWrap.innerHTML = "";
    studioState.wishes.forEach((wish, i) => {
      const row = document.createElement("div");
      row.className = "wish-row";
      row.innerHTML = `
        <textarea rows="1" placeholder="Lời chúc ${i + 1}"></textarea>
        <button class="icon-btn" title="Lên" data-act="up">↑</button>
        <button class="icon-btn" title="Xuống" data-act="down">↓</button>
        <button class="icon-btn" title="Nhân bản" data-act="dup">⧉</button>
        <button class="icon-btn danger" title="Xóa" data-act="del">✕</button>`;
      const ta = row.querySelector("textarea");
      ta.value = wish;
      ta.addEventListener("input", () => {
        studioState.wishes[i] = ta.value;
        refreshPreview();
      });
      row.querySelectorAll("button").forEach(btn => {
        btn.onclick = () => {
          const act = btn.dataset.act;
          if (act === "del") studioState.wishes.splice(i, 1);
          if (act === "dup") studioState.wishes.splice(i + 1, 0, studioState.wishes[i]);
          if (act === "up" && i > 0) [studioState.wishes[i - 1], studioState.wishes[i]] = [studioState.wishes[i], studioState.wishes[i - 1]];
          if (act === "down" && i < studioState.wishes.length - 1) [studioState.wishes[i], studioState.wishes[i + 1]] = [studioState.wishes[i + 1], studioState.wishes[i]];
          renderWishes();
          refreshPreview();
        };
      });
      wishesWrap.appendChild(row);
    });
  }
  renderWishes();
  app.querySelector("#add-wish").onclick = () => {
    studioState.wishes.push("Lời chúc mới");
    renderWishes();
    refreshPreview();
  };

  // ------- Music -------
  const musicInput = app.querySelector("#music-input");
  const musicStatus = app.querySelector("#music-status");
  const musicName = app.querySelector("#music-name");
  function renderMusic() {
    if (studioState.musicFile) {
      musicStatus.style.display = "flex";
      musicName.textContent = studioState.musicFile.name;
    } else {
      musicStatus.style.display = "none";
    }
  }
  renderMusic();
  app.querySelector("#add-music").onclick = () => musicInput.click();
  musicInput.addEventListener("change", () => {
    const file = musicInput.files[0];
    if (!file) return;
    if (!file.type.startsWith("audio/")) { alert("Tệp không phải nhạc. Vui lòng chọn file MP3 hoặc âm thanh."); musicInput.value = ""; return; }
    studioState.musicFile = file;
    renderMusic();
    refreshPreview();
  });
  app.querySelector("#remove-music").onclick = () => {
    studioState.musicFile = null;
    musicInput.value = "";
    renderMusic();
    refreshPreview();
  };

  // ------- Photos -------
  const photosWrap = app.querySelector("#photos-list");
  const photoInput = app.querySelector("#photo-input");
  function renderPhotos() {
    photosWrap.innerHTML = "";
    studioState.photos.forEach((photo, i) => {
      const item = document.createElement("div");
      item.className = "photo-item";
      item.draggable = true;
      item.innerHTML = `
        <img src="${photo.dataUrl}" alt="Ảnh ${i + 1}" />
        <span class="cap-label">Caption ảnh ${i + 1}</span>
        <div class="row">
          <input type="text" placeholder="Chú thích cho ảnh này" value="${photo.caption.replace(/"/g, "&quot;")}" />
          <button class="icon-btn danger" title="Xóa ảnh">✕</button>
          <label class="icon-btn" title="Thay ảnh khác" style="display:grid;place-items:center;cursor:pointer">⇄<input type="file" accept="image/*" style="display:none" /></label>
        </div>`;
      const capInput = item.querySelector("input[type=text]");
      capInput.addEventListener("input", () => {
        studioState.photos[i].caption = capInput.value;
        refreshPreview();
      });
      item.querySelector("button").onclick = () => {
        studioState.photos.splice(i, 1);
        renderPhotos();
        refreshPreview();
      };
      item.querySelector("input[type=file]").addEventListener("change", async ev => {
        const file = ev.target.files[0];
        if (!file) return;
        if (!file.type.startsWith("image/")) { alert("Tệp không phải ảnh."); return; }
        try {
          studioState.photos[i] = { dataUrl: await fileToDataUrl(file), caption: studioState.photos[i].caption };
          renderPhotos();
          refreshPreview();
        } catch (err) {
          alert(err.message || "Không đọc được ảnh.");
        }
      });

      // Drag & drop sắp xếp
      item.addEventListener("dragstart", () => { item.classList.add("dragging"); window.__dragPhotoIndex = i; });
      item.addEventListener("dragend", () => { item.classList.remove("dragging"); });
      item.addEventListener("dragover", e => { e.preventDefault(); item.classList.add("drag-over"); });
      item.addEventListener("dragleave", () => item.classList.remove("drag-over"));
      item.addEventListener("drop", e => {
        e.preventDefault();
        item.classList.remove("drag-over");
        const from = window.__dragPhotoIndex;
        if (from === undefined || from === i) return;
        const [moved] = studioState.photos.splice(from, 1);
        studioState.photos.splice(i, 0, moved);
        renderPhotos();
        refreshPreview();
      });

      photosWrap.appendChild(item);
    });
  }
  renderPhotos();

  app.querySelector("#add-photo").onclick = () => photoInput.click();
  photoInput.addEventListener("change", async () => {
    const files = [...photoInput.files];
    for (const file of files) {
      if (!file.type.startsWith("image/")) { alert(`${file.name} không phải tệp ảnh, đã bỏ qua.`); continue; }
      try {
        studioState.photos.push({ dataUrl: await fileToDataUrl(file), caption: "" });
      } catch (err) {
        alert(`Không đọc được ${file.name}.`);
      }
    }
    photoInput.value = "";
    renderPhotos();
    refreshPreview();
  });

  // ------- Preview -------
  function refreshPreview() {
    if (cardInstance) cardInstance.destroy();
    cardInstance = initChristmasCard(root, studioConfigFromState(), { setDocumentTitle: false });
  }

  // Preview lại khi thumbnail ảnh đã load xong (ảnh dataUrl load tức thì nhưng vẫn an toàn)
  // Device toggle
  const frame = app.querySelector("#preview-frame");
  app.querySelector("#device-mobile").onclick = () => {
    frame.className = "preview-frame mobile";
    app.querySelector("#device-mobile").classList.add("active");
    app.querySelector("#device-desktop").classList.remove("active");
  };
  app.querySelector("#device-desktop").onclick = () => {
    frame.className = "preview-frame desktop";
    app.querySelector("#device-desktop").classList.add("active");
    app.querySelector("#device-mobile").classList.remove("active");
  };

  app.querySelector("#reset-studio").onclick = () => {
    if (!confirm("Đặt lại toàn bộ về mặc định? Bản nháp hiện tại sẽ mất.")) return;
    studioState = createStudioState();
    renderStudio();
  };

  // ------- Publish -------
  const loading = app.querySelector("#loading");
  const errorBox = app.querySelector("#error");
  const resultBox = app.querySelector("#result");

  app.querySelector("#publish").onclick = async function () {
    this.disabled = true;
    loading.classList.add("show");
    errorBox.classList.remove("show");
    resultBox.classList.remove("show");

    try {
      const supabase = await getSupabase();
      if (!supabase) {
        throw new Error("Chưa có kết nối dữ liệu. Vui lòng kiểm tra cấu hình Supabase của dự án rồi thử lại.");
      }

      const slug = 100000000 + Math.floor(Math.random() * 900000000);
      // Upload từng ảnh lên Storage
      const photoUrls = [];
      for (const photo of studioState.photos) {
        photoUrls.push(await uploadPhoto(supabase, photo.dataUrl, slug));
      }

      // Upload nhạc nền nếu có
      const musicUrl = studioState.musicFile ? await uploadMusic(supabase, studioState.musicFile, slug) : "";

      const config = cloneConfig(studioState.config);
      config.wishes = [...studioState.wishes];
      config.photos = photoUrls;
      config.music = musicUrl;

      const { data: fnData, error: fnError } = await supabase.functions.invoke("publish-card", {
        body: { config }
      });

      if (fnError || !fnData || !fnData.slug) {
        throw new Error(fnError?.message || "Không thể lưu thiệp. Vui lòng thử lại.");
      }

      const link = `${location.origin}/${fnData.slug}`;
      app.querySelector("#result-link").textContent = link;
      app.querySelector("#result-link").onclick = () => navigate(`/${fnData.slug}`);
      app.querySelector("#copy-link").onclick = async () => {
        try {
          await navigator.clipboard.writeText(link);
          app.querySelector("#copy-link").textContent = "Đã sao chép!";
          setTimeout(() => { app.querySelector("#copy-link").textContent = "Sao chép link"; }, 1800);
        } catch {
          window.prompt("Sao chép link:", link);
        }
      };
      app.querySelector("#open-link").onclick = () => navigate(`/${fnData.slug}`);
      resultBox.classList.add("show");
    } catch (err) {
      errorBox.textContent = err.message || "Có lỗi khi xuất bản. Vui lòng thử lại.";
      errorBox.classList.add("show");
    } finally {
      loading.classList.remove("show");
      this.disabled = false;
    }
  };
}

// ---------- Render ----------
function render() {
  if (cardInstance) {
    cardInstance.destroy();
    cardInstance = null;
  }
  const route = parseRoute();
  if (route.name === "studio") renderStudio();
  else if (route.name === "view") renderView(route.slug);
  else renderHome();
}

render();
