
(() => {
  if (document.querySelector("#drcgf-web-chat")) return;
  const style = document.createElement("link");
  style.rel = "stylesheet";
  style.href = "/assets/css/web-chat.css?v=6";
  document.head.append(style);
  const root = document.createElement("div");
  root.id = "drcgf-web-chat";
  root.innerHTML = '<button id="drcgf-chat-launch" class="wc-launch" type="button" aria-expanded="false" aria-controls="wc-panel">Chat tư vấn</button>' +
    '<section id="wc-panel" class="wc-panel" aria-label="Chuyên gia tư vấn DR.CGF" hidden>' +
    '<header><div><img class="wc-brand" src="/favicon.png" width="38" height="38" alt="DR.CGF"><strong>Chuyên gia tư vấn</strong></div>' +
    '<button class="wc-hide" type="button" aria-label="Thu nhỏ" title="Thu nhỏ">−</button></header>' +
    '<div class="wc-history" role="log" aria-live="polite"></div>' +
    '<p class="wc-status" role="status"></p>' +
    '<form><label for="wc-message">Câu hỏi của bạn</label><textarea id="wc-message" rows="1" maxlength="2000" placeholder="Nhập câu hỏi…" required></textarea>' +
    '<button class="wc-send" type="submit">Gửi</button></form>' +
    '<footer><button class="wc-reset" type="button">Xóa cuộc trò chuyện</button></footer>' +
    '<div class="wc-confirm" role="group" aria-labelledby="wc-confirm-title" hidden>' +
    '<strong id="wc-confirm-title">Xóa cuộc trò chuyện này?</strong>' +
    '<p>Lịch sử chat sẽ được xóa.</p><div>' +
    '<button class="wc-cancel" type="button">Hủy</button>' +
    '<button class="wc-confirm-delete" type="button">Xác nhận xóa</button></div></div></section>';
  root.hidden = true;
  document.body.append(root);

  const panel = root.querySelector(".wc-panel");
  const launch = root.querySelector(".wc-launch");
  const hide = root.querySelector(".wc-hide");
  const history = root.querySelector(".wc-history");
  const status = root.querySelector(".wc-status");
  const form = root.querySelector("form");
  const input = root.querySelector("textarea");
  const send = root.querySelector(".wc-send");
  const reset = root.querySelector(".wc-reset");
  const confirmBox = root.querySelector(".wc-confirm");
  const cancel = root.querySelector(".wc-cancel");
  const confirmDelete = root.querySelector(".wc-confirm-delete");
  let busy = false;
  let expiryTimer;
  let displayed = [];

  async function call(method, message) {
    const response = await fetch("/api/tu-van", {
      method, credentials: "same-origin", cache: "no-store",
      ...(method === "POST" ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify({ message }) } : {})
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
    const text = document.createElement("div");
    text.textContent = entry.content;
    bubble.append(text);
    for (const item of entry.images || []) {
      const url = new URL(item, location.origin);
      if (url.origin !== "https://drcgf.vn" || !url.pathname.startsWith("/img-fb/")) continue;
      const link = document.createElement("a");
      link.href = url.href;
      link.target = "_blank";
      link.rel = "noopener";
      const image = document.createElement("img");
      image.src = url.href;
      image.alt = "Ảnh sản phẩm DR.CGF";
      image.loading = "lazy";
      link.append(image);
      bubble.append(link);
    }
    return bubble;
  }

  function scrollToLatest() {
    history.scrollTop = history.scrollHeight;
  }

  function render(messages) {
    displayed = messages;
    const entries = messages.length ? messages : [{
      role: "assistant", content: "Dạ em chào anh/chị! Anh/chị muốn tìm hiểu sản phẩm, được tư vấn theo tình trạng da hay cần hỗ trợ đặt hàng ạ?"
    }];
    history.replaceChildren(...entries.map(createBubble));
    scrollToLatest();
  }

  function showPendingReply(message) {
    const content = message.replace(/(?:\+?84|0)(?:[ .()-]*\d){9}\b/g, "[số điện thoại]");
    const outgoing = createBubble({ role: "user", content });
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
    const removeCount = displayed.length ? trimmed : 1;
    for (let index = 0; index < removeCount; index++) history.firstElementChild.remove();
    pending.outgoing.replaceWith(createBubble(messages.at(-2)));
    pending.typing.replaceWith(createBubble(messages.at(-1)));
    displayed = messages;
    scrollToLatest();
  }

  async function run(method, message) {
    if (busy) return false;
    busy = true;
    send.disabled = reset.disabled = true;
    status.textContent = "";
    const pending = method === "POST" ? showPendingReply(message) : null;
    try {
      const data = await call(method, message);
      if (pending) showAnswer(data.history, pending);
      else render(data.history);
      clearTimeout(expiryTimer);
      if (data.expiresAt) {
        expiryTimer = setTimeout(() => {
          if (!busy) render([]);
        }, Math.max(0, data.expiresAt - Date.now()));
      }
      status.textContent = method === "DELETE" ? "Đã xóa cuộc trò chuyện." : "";
      return true;
    } catch (error) {
      pending?.outgoing.remove();
      pending?.typing.remove();
      status.textContent = error.message || "Kết nối bị gián đoạn. Bạn thử lại nhé.";
      return false;
    } finally {
      busy = false;
      send.disabled = reset.disabled = false;
    }
  }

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
      hide.focus({ preventScroll: true });
      void run("GET");
    } else {
      confirmBox.hidden = true;
      launch.focus({ preventScroll: true });
    }
  }

  function showDeleteConfirmation(show) {
    confirmBox.hidden = !show;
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
  confirmDelete.addEventListener("click", () => {
    showDeleteConfirmation(false);
    void run("DELETE");
  });
  function resizeComposer() {
    input.style.height = "auto";
    input.style.height = input.scrollHeight + 2 + "px";
  }

  input.addEventListener("input", resizeComposer);
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const question = input.value.trim();
    if (!question || busy) return;
    input.value = "";
    resizeComposer();
    if (!(await run("POST", question))) {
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
  void call("GET").then((data) => {
    render(data.history);
    root.hidden = false;
    positionLauncher();
    mobileLayout.addEventListener("change", positionLauncher);
    if (showroom && categoryRow) {
      new MutationObserver(positionLauncher).observe(showroom, { attributes: true, attributeFilter: ["class"] });
    }
  }).catch(() => {});
})();
