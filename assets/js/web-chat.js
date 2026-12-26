
(() => {
  if (document.querySelector("#drcgf-web-chat")) return;
  const style = document.createElement("link");
  style.rel = "stylesheet";
  style.href = "/assets/css/web-chat.css?v=59";
  const styleReady = new Promise((resolve, reject) => {
    style.addEventListener("load", resolve, { once: true });
    style.addEventListener("error", reject, { once: true });
  });
  document.head.append(style);
  const root = document.createElement("div");
  root.id = "drcgf-web-chat";
  root.innerHTML = '<button id="drcgf-chat-launch" class="wc-launch" type="button" aria-expanded="false" aria-controls="wc-panel"><svg class="wc-launch-icon" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M21 11.5a8 8 0 0 1-8 8h-3l-5 2v-4.5a8 8 0 0 1 5-13.5h3a8 8 0 0 1 8 8Z"/><circle cx="8.5" cy="11.5" r=".9" fill="currentColor" stroke="none"/><circle cx="12" cy="11.5" r=".9" fill="currentColor" stroke="none"/><circle cx="15.5" cy="11.5" r=".9" fill="currentColor" stroke="none"/></svg><span><strong>Chat tư vấn</strong><small>cùng chuyên gia</small></span></button>' +
    '<section id="wc-panel" class="wc-panel" aria-labelledby="wc-title" hidden>' +
    '<header><div><img class="wc-brand" src="/favicon.png" width="38" height="38" alt="DR.CGF"><span><strong id="wc-title">Chuyên gia DR.CGF <span class="wc-online" aria-label="Đang trực tuyến"></span></strong><small>Tư vấn sản phẩm, chăm sóc da, đặt hàng</small></span></div>' +
    '<button class="wc-hide" type="button" aria-label="Thu nhỏ" data-wc-tip="Thu nhỏ"><span class="wc-icon-label">Thu nhỏ</span><svg class="wc-close-icon" viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 3.5 12.5 12.5M12.5 3.5 3.5 12.5"/></svg></button></header>' +
    '<div class="wc-history" role="log" aria-live="polite"></div>' +
    '<p class="wc-human-status" hidden>Chuyên viên đang trực tiếp hỗ trợ bạn.</p>' +
    '<p class="wc-status" role="status"></p>' +
    '<div class="wc-attachment" hidden></div>' +
    '<form><label for="wc-message">Câu hỏi của bạn</label>' +
    '<input class="wc-file" type="file" accept="image/jpeg,image/png,image/webp" multiple hidden>' +
    '<button class="wc-attach" type="button" aria-label="Đính kèm ảnh" data-wc-tip="Đính kèm ảnh"><span class="wc-icon-label">Đính kèm ảnh</span>' +
    '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="8" cy="9" r="1.5"/><path d="m4 17 5-4 3 2 4-4 5 5"/></svg></button>' +
    '<textarea id="wc-message" rows="1" maxlength="2000" placeholder="Nhập câu hỏi…"></textarea>' +
    '<button class="wc-send" type="submit">Gửi</button></form>' +
    '<footer><button hidden class="wc-reset" type="button">Xóa cuộc trò chuyện</button></footer>' +
    '<div class="wc-shade" hidden><div class="wc-confirm" role="dialog" aria-labelledby="wc-confirm-title">' +
    '<strong id="wc-confirm-title">Xóa cuộc trò chuyện này?</strong>' +
    '<p>Bạn không thể hoàn tác sau khi xóa cuộc trò chuyện này.</p><div>' +
    '<button class="wc-cancel" type="button">Hủy</button>' +
    '<button class="wc-confirm-delete" type="button">Xác nhận xóa</button></div></div></div></section>';
  root.hidden = true;
  document.body.append(root);

  const viewer = document.createElement("dialog");
  viewer.className = "wc-image-viewer";
  viewer.setAttribute("aria-label", "Xem ảnh");
  viewer.innerHTML = '<img alt=""><button type="button" aria-label="Đóng ảnh"><svg class="wc-close-icon" viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 3.5 12.5 12.5M12.5 3.5 3.5 12.5"/></svg></button>';
  root.append(viewer);
  const viewerImage = viewer.querySelector("img");
  const viewerClose = viewer.querySelector("button");
  viewerClose.addEventListener("click", () => viewer.close());
  viewer.addEventListener("click", (event) => {
    if (event.target === viewer) viewer.close();
  });
  viewer.addEventListener("close", () => viewerImage.removeAttribute("src"));

  function createPhoto(src, label, fullSize = src) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "wc-photo";
    button.setAttribute("aria-label", "Xem lớn: " + label);
    const image = document.createElement("img");
    image.src = src;
    image.alt = label;
    image.loading = "lazy";
    button.append(image);
    button.addEventListener("click", () => {
      viewerImage.alt = label;
      viewerImage.src = fullSize;
      viewer.showModal();
      viewerClose.focus();
    });
    return button;
  }

  const panel = root.querySelector(".wc-panel");
  const launch = root.querySelector(".wc-launch");
  const hide = root.querySelector(".wc-hide");
  const history = root.querySelector(".wc-history");
  const status = root.querySelector(".wc-status");
  const form = root.querySelector("form");
  const input = root.querySelector("textarea");
  const send = root.querySelector(".wc-send");
  const reset = root.querySelector(".wc-reset");
  const confirmBox = root.querySelector(".wc-shade");
  const fileInput = root.querySelector(".wc-file");
  const attach = root.querySelector(".wc-attach");
  const preview = root.querySelector(".wc-attachment");
  const cancel = root.querySelector(".wc-cancel");
  const confirmDelete = root.querySelector(".wc-confirm-delete");
  let busy = false,requestRevision=0;
  let opened = false;
  let greetingTimer;
  let audio;

  function enableSound() {
    try {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) return Promise.resolve();
      audio ??= new Audio();
      return audio.resume().catch(() => {});
    } catch {
      return Promise.resolve();
    }
  }

  function incomingSound() {
    if (audio?.state !== "running") return;
    const start = audio.currentTime;
    for (const [frequency, delay] of [[660, 0], [880, 0.07]]) {
      const note = audio.createOscillator();
      const volume = audio.createGain();
      const time = start + delay;
      note.frequency.value = frequency;
      volume.gain.setValueAtTime(0.001, time);
      volume.gain.exponentialRampToValueAtTime(0.12, time + 0.015);
      volume.gain.exponentialRampToValueAtTime(0.001, time + 0.14);
      note.connect(volume).connect(audio.destination);
      note.start(time);
      note.stop(time + 0.15);
      note.onended = () => {
        note.disconnect();
        volume.disconnect();
      };
    }
  }
  let expiryTimer;
  let displayed = [];
  const maxPhotos = 5;
  const photoTypes = ["image/jpeg", "image/png", "image/webp"];
  let selectedImages = [];
  let preparingImage = false;

  async function call(method, message, uploads = []) {
    const response = await fetch("/api/tu-van", {
      method, credentials: "same-origin", cache: "no-store",
      ...(method === "POST" ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify({ message, photos: uploads.map(({ data, preview }) => ({ data, preview })) }) } : {})
    });
    const data = await response.json().catch(() => null);
    if (!response.ok || !Array.isArray(data?.history)) {
      throw new Error(data?.error || "Chat tư vấn đang tạm gián đoạn. Bạn thử lại sau nhé.");
    }
    return data;
  }

  function createBubble(entry) {
    const bubble = document.createElement("div");
    bubble.className = entry.role === "user" ? "wc-bubble wc-user" : "wc-bubble";
    if(entry.role==="staff"){const label=document.createElement("small");label.className="wc-staff-label";label.textContent="Nhân viên DR.CGF";bubble.append(label);}
    const text = document.createElement("div");
    const photos = entry.photos || (entry.attachment ? [entry] : []);
    text.textContent = photos.length ? entry.content.replace(/(?:\n)?\[Khách gửi (?:\d+ )?ảnh\]$/, "") : entry.content;
    if (text.textContent) bubble.append(text);
    photos.forEach(({ attachment, photoId, fullSize }, index) => {
      if (!attachment?.startsWith("data:image/jpeg;base64,")) return;
      const src = photoId ? "/api/tu-van?photo=" + encodeURIComponent(photoId) : fullSize || attachment;
      bubble.append(createPhoto(attachment, "Ảnh khách đã gửi " + (index + 1), src));
    });
    for (const item of entry.images || []) {
      const url = new URL(item, location.origin);
      if (url.origin !== "https://drcgf.vn" || !url.pathname.startsWith("/img-fb/")) continue;
      bubble.append(createPhoto(url.href, "Ảnh sản phẩm DR.CGF"));
    }
    return bubble;
  }

  function scrollToLatest() {
    history.scrollTop = history.scrollHeight;
  }

  function historyAtBottom() {
    return history.scrollHeight - history.clientHeight - history.scrollTop <= 2;
  }

  function render(messages) {
    displayed = messages;
    reset.hidden = messages.length === 0;
    const greeting = {
      role: "assistant", content: "Dạ em chào anh/chị! Anh/chị muốn tìm hiểu sản phẩm, được tư vấn theo tình trạng da hay cần hỗ trợ đặt hàng ạ?"
    };
    history.replaceChildren(...[greeting, ...messages].map(createBubble));
    scrollToLatest();
  }

  function showPendingReply(message, uploads) {
    if (!opened && history.firstElementChild?.hidden) {
      clearTimeout(greetingTimer);
      history.firstElementChild.hidden = false;
      opened = true;
    }
    const outgoing = createBubble({
      role: "user", content: message,
      photos: uploads.map(({ data, preview }) => ({ attachment: preview, fullSize: data }))
    });
    const typing = document.createElement("div");
    typing.className = "wc-bubble wc-typing";
    typing.setAttribute("role", "status");
    typing.setAttribute("aria-label", "Trợ lý đang trả lời");
    for (let index = 0; index < 3; index++) {
      const dot = document.createElement("span");
      dot.setAttribute("aria-hidden", "true");
      typing.append(dot);
    }
    history.append(outgoing, typing);
    scrollToLatest();
    return { outgoing, typing };
  }

  function showAnswer(messages, pending) {
    const previous = messages.slice(0, -2);
    const trimmed = displayed.length - previous.length;
    const sameHistory = trimmed >= 0 && previous.every((entry, index) =>
      JSON.stringify(entry) === JSON.stringify(displayed[trimmed + index])
    );
    if (!sameHistory || messages.at(-2)?.role !== "user" || messages.at(-1)?.role !== "assistant") {
      render(messages);
      return;
    }
    for (let index = 0; index < trimmed; index++) history.children[1].remove();
    pending.outgoing.replaceWith(createBubble(messages.at(-2)));
    pending.typing.replaceWith(createBubble(messages.at(-1)));
    displayed = messages;
    reset.hidden = messages.length === 0;
    scrollToLatest();
  }

  async function run(method, message, uploads = []) {
    if (busy) return false;
    busy = true;++requestRevision;
    send.disabled = reset.disabled = true;
    status.textContent = "";
    const pending = method === "POST" ? showPendingReply(message, uploads) : null;
    try {
      const minimumTypingTime = pending
        ? new Promise((resolve) => setTimeout(resolve, 1800))
        : null;
      const [data] = await Promise.all([call(method, message, uploads), minimumTypingTime]);
      root.querySelector(".wc-human-status").hidden=!data.paused;
      if (pending) {
        showAnswer(data.history, pending);
        if (data.history.at(-1)?.role === "assistant") incomingSound();
      } else render(data.history);
      clearTimeout(expiryTimer);
      if (data.expiresAt) {
        expiryTimer = setTimeout(() => {
          if (!busy) render([]);
        }, Math.max(0, data.expiresAt - Date.now()));
      }
      status.textContent = method === "DELETE" ? "Đã xóa cuộc trò chuyện." : "";
      if (method === "DELETE" && !panel.hidden) input.focus({ preventScroll: true });
      return true;
    } catch (error) {
      pending?.outgoing.remove();
      pending?.typing.remove();
      status.textContent = error.message || "Kết nối bị gián đoạn. Bạn thử lại nhé.";
      return false;
    } finally {
      busy = false;
      send.disabled = preparingImage;
      reset.disabled = false;
    }
  }

  let polling=false;
  setInterval(async()=>{
    if(polling||busy||panel.hidden||document.hidden||!displayed.length)return;
    polling=true;const revision=requestRevision;
    try{const data=await call("GET");if(busy||revision!==requestRevision)return;root.querySelector('.wc-human-status').hidden=!data.paused;
      if(JSON.stringify(data.history)!==JSON.stringify(displayed)){const bottom=historyAtBottom(),top=history.scrollTop;const changed=data.history.at(-1)?.role==='staff';render(data.history);if(!bottom)history.scrollTop=top;if(changed)incomingSound();}
    }catch{}finally{polling=false;}
  },4000);
  const mobileLayout = matchMedia("(max-width: 900px)");
  const categoryRow = document.querySelector("#mobile-categories");
  const showroom = document.querySelector("#experience");

  function positionLauncher() {
    if (!categoryRow) return;
    const inline = mobileLayout.matches && !showroom?.classList.contains("inspect");
    categoryRow.classList.toggle("wc-category-row", inline);
    const target = inline ? categoryRow : root;
    if (launch.parentElement !== target) inline ? target.append(launch) : target.prepend(launch);
  }

  function toggle(open) {
    panel.hidden = !open;
    launch.hidden = open;
    launch.setAttribute("aria-expanded", String(open));
    if (open) {
      const ready = enableSound();
      hide.focus({ preventScroll: true });
      if (!opened && !displayed.length) {
        const greeting = history.firstElementChild;
        greeting.hidden = true;
        clearTimeout(greetingTimer);
        greetingTimer = setTimeout(() => {
          if (panel.hidden || !greeting.isConnected) return;
          opened = true;
          greeting.classList.add("wc-greeting-enter");
          greeting.hidden = false;
          void ready.then(() => { if (!panel.hidden && !displayed.length && !busy) incomingSound(); });
        }, 550);
        return;
      }
      opened = true;
      void run("GET");
    } else {
      clearTimeout(greetingTimer);
      setDeleteConfirmation(false);
      launch.focus({ preventScroll: true });
    }
  }

  function setDeleteConfirmation(show) {
    if (show) {
      const gap = panel.getBoundingClientRect().bottom - input.getBoundingClientRect().top;
      confirmBox.style.setProperty("--wc-confirm-bottom", gap + "px");
    }
    confirmBox.hidden = !show;
    for (const child of panel.children) {
      if (child !== confirmBox) child.inert = show;
    }
  }

  function showDeleteConfirmation(show) {
    setDeleteConfirmation(show);
    (show ? cancel : reset).focus({ preventScroll: true });
  }

  launch.addEventListener("click", () => toggle(true));
  hide.addEventListener("click", () => toggle(false));
  panel.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    if (!confirmBox.hidden) showDeleteConfirmation(false);
    else toggle(false);
  });
  reset.addEventListener("click", () => showDeleteConfirmation(true));
  cancel.addEventListener("click", () => showDeleteConfirmation(false));
  confirmBox.addEventListener("click", (event) => {
    if (event.target === confirmBox) showDeleteConfirmation(false);
  });
  confirmDelete.addEventListener("click", () => {
    showDeleteConfirmation(false);
    void run("DELETE");
  });
  function resizeComposer() {
    const keepAtBottom = historyAtBottom();
    input.style.height = "auto";
    input.style.height = input.scrollHeight + 2 + "px";
    if (keepAtBottom) scrollToLatest();
  }

  function setAttachments(uploads) {
    selectedImages = uploads;
    preview.hidden = !uploads.length;
    preview.replaceChildren();
    uploads.forEach((upload, index) => {
      const tile = document.createElement("div");
      tile.className = "wc-attachment-tile";
      const image = document.createElement("img");
      image.src = upload.preview;
      image.alt = "Ảnh sắp gửi " + (index + 1);
      const remove = document.createElement("button");
      remove.type = "button";
      remove.textContent = "×";
      remove.setAttribute("aria-label", "Bỏ ảnh " + (index + 1));
      remove.addEventListener("click", () => {
        if (!preparingImage) setAttachments(selectedImages.filter((item) => item !== upload));
      });
      tile.append(image, remove);
      preview.append(tile);
    });
  }

  function encodePhoto(bitmap, maxSide, quality) {
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext("2d", { alpha: false });
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.imageSmoothingQuality = "high";
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", quality);
  }

  async function encodeAttachment(file, previous) {
    const bitmap = await createImageBitmap(file);
    try {
      const limit = previous ? 420000 : 860000;
      let data = previous ? encodePhoto(bitmap, 1200, .69) : encodePhoto(bitmap, 1600, .79);
      if (data.length > limit) data = previous ? encodePhoto(bitmap, 1000, .58) : encodePhoto(bitmap, 1200, .69);
      if (previous && data.length > limit) data = encodePhoto(bitmap, 720, .52);
      if (data.length > limit) throw new Error();

      let small = previous?.preview || encodePhoto(bitmap, 440, .83);
      if (small.length > 75000) small = encodePhoto(bitmap, 360, .76);
      if (small.length > 75000) small = encodePhoto(bitmap, 240, .68);
      if (small.length > 75000) throw new Error();
      return { file, data, preview: small };
    } finally {
      bitmap.close();
    }
  }

  async function prepareAttachments(files) {
    if (!files.length || preparingImage) return;
    const available = maxPhotos - selectedImages.length;
    const valid = files.filter((file) => photoTypes.includes(file.type) && file.size <= 15000000);
    if (!available || !valid.length) {
      status.textContent = available ? "Chọn ảnh JPG, PNG hoặc WebP tối đa 15 MB mỗi ảnh." : "Mỗi tin nhắn gửi tối đa 5 ảnh.";
      return;
    }
    preparingImage = true;
    send.disabled = attach.disabled = true;
    status.textContent = "Đang chuẩn bị ảnh…";
    const uploads = [...selectedImages];
    let skipped = valid.length !== files.length;
    try {
      for (const file of valid) {
        if (uploads.length === maxPhotos) break;
        try {
          uploads.push(await encodeAttachment(file));
        } catch {
          skipped = true;
        }
      }
      // Preserve the full-size version unless the batch exceeds the request budget.
      if (uploads.reduce((sum, upload) => sum + upload.data.length + upload.preview.length, 0) > 2480000) {
        for (let index = 0; index < uploads.length; index++) {
          const upload = uploads[index];
          if (upload.data.length > 420000) uploads[index] = await encodeAttachment(upload.file, upload);
        }
      }
      setAttachments(uploads);
      if (!panel.hidden) input.focus({ preventScroll: true });
      status.textContent = valid.length > available ? "Mỗi tin nhắn gửi tối đa 5 ảnh."
        : skipped ? "Một số ảnh không đọc được hoặc vượt giới hạn 15 MB." : "";
    } catch {
      status.textContent = "Nhóm ảnh quá lớn. Anh/chị thử chọn ít ảnh hơn hoặc dùng ảnh nhỏ hơn nhé.";
    } finally {
      preparingImage = false;
      attach.disabled = false;
      send.disabled = busy;
    }
  }

  attach.addEventListener("click", () => fileInput.click());
  fileInput.addEventListener("change", () => {
    const files = Array.from(fileInput.files);
    fileInput.value = "";
    void prepareAttachments(files);
  });
  input.addEventListener("paste", (event) => {
    const clipboard = event.clipboardData;
    if (!clipboard) return;
    const files = Array.from(clipboard.files).filter((file) => file.type.startsWith("image/"));
    const images = files.length ? files : Array.from(clipboard.items)
      .filter((item) => item.kind === "file" && item.type.startsWith("image/"))
      .map((item) => item.getAsFile()).filter(Boolean);
    if (!images.length) return;
    event.preventDefault();

    const text = clipboard.getData("text/plain");
    if (text) {
      const { selectionStart, selectionEnd, maxLength, value } = input;
      const available = Math.max(0, maxLength - value.length + selectionEnd - selectionStart);
      input.setRangeText(text.slice(0, available), selectionStart, selectionEnd, "end");
      resizeComposer();
    }
    void prepareAttachments(images);
  });

  panel.addEventListener("dragover", (event) => {
    if (!event.dataTransfer?.types.includes("Files")) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "copy";
    panel.classList.add("wc-drop-active");
  });
  panel.addEventListener("dragleave", (event) => {
    if (!(event.relatedTarget instanceof Node) || !panel.contains(event.relatedTarget)) {
      panel.classList.remove("wc-drop-active");
    }
  });
  panel.addEventListener("drop", (event) => {
    panel.classList.remove("wc-drop-active");
    const files = Array.from(event.dataTransfer?.files || []);
    if (!files.length) return;
    event.preventDefault();
    void prepareAttachments(files);
  });

  input.addEventListener("pointerdown", (event) => {
    if (event.pointerType === "mouse" && event.button === 0 && document.activeElement !== input) {
      input.focus({ preventScroll: true });
    }
  });
  input.addEventListener("focus", () => {
    if (!historyAtBottom()) return;
    scrollToLatest();
    requestAnimationFrame(() => {
      if (document.activeElement === input && historyAtBottom()) scrollToLatest();
    });
  });
  input.addEventListener("input", resizeComposer);
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const question = input.value.trim();
    if ((!question && !selectedImages.length) || busy || preparingImage) return;
    const uploads = selectedImages;
    setAttachments([]);
    input.value = "";
    resizeComposer();
    if (!(await run("POST", question, uploads))) {
      if (uploads.length && !selectedImages.length && !preparingImage) setAttachments(uploads);
      const draft = input.value;
      input.value = draft ? question + "\n" + draft : question;
      resizeComposer();
    }
  });
  input.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && !event.shiftKey && !event.isComposing) {
      event.preventDefault();
      form.requestSubmit();
    }
  });
  render([]);
  void Promise.all([call("GET"), styleReady]).then(([data]) => {
    render(data.history);
    root.hidden = false;
    positionLauncher();
    mobileLayout.addEventListener("change", positionLauncher);
    if (showroom && categoryRow) {
      new MutationObserver(positionLauncher).observe(showroom, { attributes: true, attributeFilter: ["class"] });
    }
  }).catch(() => {});
})();
