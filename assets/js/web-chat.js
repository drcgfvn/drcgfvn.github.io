
(() => {
  if (document.querySelector("#drcgf-web-chat")) return;
  const style = document.createElement("link");
  style.rel = "stylesheet";
  style.href = "/assets/css/web-chat.css?v=1";
  document.head.append(style);
  const root = document.createElement("div");
  root.id = "drcgf-web-chat";
  root.innerHTML = '<button class="wc-launch" type="button" aria-expanded="false" aria-controls="wc-panel">Chat tư vấn</button>' +
    '<section id="wc-panel" class="wc-panel" aria-label="Tư vấn DR.CGF" hidden>' +
    '<header><div><strong>Trợ lý DR.CGF</strong><small>Tư vấn sản phẩm</small></div>' +
    '<button class="wc-hide" type="button" aria-label="Thu nhỏ" title="Thu nhỏ">−</button></header>' +
    '<div class="wc-history" role="log" aria-live="polite"></div>' +
    '<p class="wc-status" role="status"></p>' +
    '<form><label for="wc-message">Câu hỏi của bạn</label><textarea id="wc-message" rows="1" maxlength="2000" placeholder="Nhập câu hỏi…" required></textarea>' +
    '<button class="wc-send" type="submit">Gửi</button></form>' +
    '<footer><button class="wc-reset" type="button">Xóa cuộc trò chuyện</button>' +
    '<a href="https://m.me/drcgf.vn" target="_blank" rel="noopener">Messenger</a></footer></section>';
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
  let busy = false;
  let expiryTimer;

  async function call(method, message) {
    const response = await fetch("/api/tu-van", {
      method, credentials: "same-origin", cache: "no-store",
      ...(method === "POST" ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify({ message }) } : {})
    });
    const data = await response.json().catch(() => null);
    if (!response.ok || !Array.isArray(data?.history)) {
      throw new Error(data?.error || "Chat web đang gián đoạn. Bạn có thể nhắn qua Messenger.");
    }
    return data;
  }

  function render(messages) {
    history.replaceChildren();
    const entries = messages.length ? messages : [{
      role: "assistant", content: "Dạ em chào anh/chị! Anh/chị muốn tìm hiểu sản phẩm, được tư vấn theo tình trạng da hay cần hỗ trợ đặt hàng ạ?"
    }];
    for (const entry of entries) {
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
      history.append(bubble);
    }
    history.scrollTop = history.scrollHeight;
  }

  async function run(method, message) {
    if (busy) return false;
    busy = true;
    send.disabled = reset.disabled = true;
    status.textContent = method === "POST" ? "Trợ lý đang trả lời…" : "";
    try {
      const data = await call(method, message);
      render(data.history);
      clearTimeout(expiryTimer);
      if (data.expiresAt) {
        expiryTimer = setTimeout(() => render([]), Math.max(0, data.expiresAt - Date.now()));
      }
      status.textContent = method === "DELETE" ? "Đã xóa cuộc trò chuyện." : "";
      return true;
    } catch (error) {
      status.textContent = error.message || "Kết nối bị gián đoạn. Bạn thử lại nhé.";
      return false;
    } finally {
      busy = false;
      send.disabled = reset.disabled = false;
    }
  }

  function toggle(open) {
    panel.hidden = !open;
    launch.hidden = open;
    launch.setAttribute("aria-expanded", String(open));
    if (open) {
      hide.focus({ preventScroll: true });
      void run("GET");
    } else {
      launch.focus({ preventScroll: true });
    }
  }

  launch.addEventListener("click", () => toggle(true));
  hide.addEventListener("click", () => toggle(false));
  panel.addEventListener("keydown", (event) => {
    if (event.key === "Escape") toggle(false);
  });
  reset.addEventListener("click", () => void run("DELETE"));
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const question = input.value.trim();
    if (question && await run("POST", question) && input.value.trim() === question) input.value = "";
  });
  input.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && !event.shiftKey && !event.isComposing) {
      event.preventDefault();
      form.requestSubmit();
    }
  });
  render([]);
  void call("GET").then((messages) => {
    render(messages);
    root.hidden = false;
  }).catch(() => {});
})();
