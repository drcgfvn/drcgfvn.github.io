(function () {
  "use strict";
  if (document.documentElement.dataset.siteWindow === "true") return;

  // Cloudflare-safe: không suy ra site root từ document.currentScript vì Rocket Loader có thể thay đổi script đang thực thi.
  var siteRoot = new URL("/", window.location.origin);
  var mobileMedia = window.matchMedia("(max-width: 884px)");

  ensureStylesheet("drcgf-site-enhancements", "assets/css/site-enhancements.css?v=20261023-v2r1");

  function ensureStylesheet(id, relativePath) {
    if (document.getElementById(id)) return;

    var link = document.createElement("link");
    link.id = id;
    link.rel = "stylesheet";
    link.href = new URL(relativePath, siteRoot).href;
    (document.head || document.documentElement).appendChild(link);
  }

  function scheduleMobileSetup() {
    window.setTimeout(setupMobileControls, 0);
    window.setTimeout(setupMobileControls, 500);
  }

  function setupSharedBackToTop() {
    var link = document.getElementById("top-link");
    if (!link || link.__drcgfSharedBound) return;
    link.__drcgfSharedBound = true;

    function update() {
      link.classList.toggle("active", window.scrollY > 300);
    }

    link.addEventListener("click", function (event) {
      event.preventDefault();
      try {
        window.scrollTo({ top: 0, left: 0, behavior: "smooth" });
      } catch (error) {
        window.scrollTo(0, 0);
      }
    });
    update();
    window.addEventListener("scroll", update, { passive: true });
  }

  window.loadSharedComponent = function (componentName, target) {
    var slots = [];
    if (target) {
      slots = [target];
    } else {
      slots = Array.prototype.slice.call(
        document.querySelectorAll('[data-shared-component="' + componentName + '"]')
      );
    }
    if (!slots.length) return Promise.resolve();

    var componentUrl = new URL("/components/" + componentName + ".html", window.location.origin);
    return fetch(componentUrl.href, { cache: "no-store" })
      .then(function (response) {
        if (!response.ok) throw new Error("HTTP " + response.status);
        return response.text();
      })
      .then(function (html) {
        var resolvedHtml = html.replace(/\{\{ROOT\}\}/g, siteRoot.href);
        slots.forEach(function (slot) {
          slot.insertAdjacentHTML("beforebegin", resolvedHtml);
          slot.remove();
        });

        if (componentName === "menumain") {
          scheduleMobileSetup();
          var currentPath = window.location.pathname.replace(/index\.html$/, "").replace(/\/$/, "");
          var navItems = document.querySelectorAll("#wide-nav .nav > li");
          var bestItem = null, bestLength = -1;
          Array.prototype.forEach.call(navItems, function (item) {
            item.classList.remove("current-menu-item", "current-menu-ancestor");
            var anchor = item.querySelector("a.nav-top-link");
            if (!anchor) return;
            anchor.removeAttribute("aria-current");
            var path = new URL(anchor.href).pathname.replace(/index\.html$/, "").replace(/\/$/, "");
            var match = currentPath === path || (path && currentPath.indexOf(path + "/") === 0);
            if (path === "/san-pham" && currentPath.indexOf("/danh-muc-san-pham") === 0) match = true;
            if (path === "/category/tin-tuc" && (/^\/(tin-tuc|tai-lieu)/).test(currentPath)) match = true;
            if (match && path.length > bestLength) {bestItem = item; bestLength = path.length;}
          });
          if (bestItem) {
            bestItem.classList.add("current-menu-item");
            bestItem.querySelector("a.nav-top-link").setAttribute("aria-current", "page");
          }
        }
        if (componentName === "footermain") {
          setupSharedBackToTop();
          syncMobileBackToTop();
        }
      })
      .catch(function (error) {
        console.error("Không tải được component " + componentName + ":", error);
        slots.forEach(function (slot) {
          slot.setAttribute("data-shared-error", "true");
        });
      });
  };

  function loadDeclaredSharedComponents() {
    var slots = document.querySelectorAll("[data-shared-component]");
    Array.prototype.forEach.call(slots, function (slot) {
      if (slot.getAttribute("data-shared-loaded") === "true") return;
      var name = slot.getAttribute("data-shared-component");
      if (name) window.loadSharedComponent(name, slot);
    });
  }

  function getMenuTrigger() {
    return document.querySelector('a[data-open="#main-menu"]');
  }

  function getSearchTrigger() {
    return document.querySelector('a[data-open="#search-lightbox"]');
  }

  function getBackdrop() {
    var backdrop = document.getElementById("drcgf-mobile-backdrop");
    if (!backdrop && document.body) {
      backdrop = document.createElement("button");
      backdrop.id = "drcgf-mobile-backdrop";
      backdrop.className = "drcgf-mobile-backdrop";
      backdrop.type = "button";
      backdrop.setAttribute("aria-label", "Đóng cửa sổ");
      document.body.appendChild(backdrop);
    }
    return backdrop;
  }

  function makeCloseButton(label, className) {
    var button = document.createElement("button");
    button.type = "button";
    button.className = className;
    button.setAttribute("aria-label", label);
    button.innerHTML = '<span aria-hidden="true">&times;</span>';
    return button;
  }

  function removeThemeSubmenuToggles(menu) {
    if (!menu) return;
    var themeToggles = menu.querySelectorAll("button.toggle");
    Array.prototype.forEach.call(themeToggles, function (button) {
      button.remove();
    });
  }

  function observeThemeSubmenuToggles(menu) {
    if (!menu || menu.__drcgfToggleObserver) return;
    var observer = new MutationObserver(function () {
      removeThemeSubmenuToggles(menu);
    });
    observer.observe(menu, { childList: true, subtree: true });
    menu.__drcgfToggleObserver = observer;
  }

  function setupGlobalFixedHeader() {
    var header = document.getElementById("header");
    if (!header || !document.body) return;

    header.classList.remove(
      "has-sticky",
      "sticky-jump",
      "sticky-hide-on-scroll",
      "sticky-hide-on-scroll--active",
      "show-on-scroll",
      "stuck",
      "is-sticky"
    );
    header.classList.toggle("drcgf-fixed-header", mobileMedia.matches);

    var wrapper = header.querySelector(".header-wrapper");
    if (wrapper) {
      wrapper.classList.remove("stuck");
      ["position", "top", "left", "right", "bottom", "transform", "-webkit-transform", "animation"].forEach(function (property) {
        wrapper.style.removeProperty(property);
      });
    }

    var spacer = document.getElementById("drcgf-fixed-header-space");
    if (!spacer && header.parentNode) {
      spacer = document.createElement("div");
      spacer.id = "drcgf-fixed-header-space";
      spacer.setAttribute("aria-hidden", "true");
      header.parentNode.insertBefore(spacer, header);
    }

    function updateHeaderSpace() {
      if (!spacer || !header) return;
      // Keep the spacer as the original header location across viewport changes.
      header.classList.toggle("drcgf-fixed-header", mobileMedia.matches);
      if (mobileMedia.matches) {
        if (header.parentElement !== document.body) document.body.appendChild(header);
      } else if (spacer.parentNode && spacer.nextSibling !== header) {
        spacer.parentNode.insertBefore(header, spacer.nextSibling);
      }
      var height = mobileMedia.matches ? 70 : 0;
      spacer.style.height = height + "px";
      spacer.style.minHeight = height + "px";
      document.documentElement.style.setProperty("--drcgf-header-height", height + "px");
    }

    updateHeaderSpace();
    window.setTimeout(updateHeaderSpace, 50);
    window.setTimeout(updateHeaderSpace, 400);

    if (!header.__drcgfResizeBound) {
      window.addEventListener("resize", updateHeaderSpace, { passive: true });
      if (window.ResizeObserver) {
        header.__drcgfResizeObserver = new ResizeObserver(updateHeaderSpace);
        header.__drcgfResizeObserver.observe(header);
      }
      header.__drcgfResizeBound = true;
    }
  }

  function normalizeMobileHeader() {
    setupGlobalFixedHeader();
  }

  function restoreDesktopHeader() {
    setupGlobalFixedHeader();
  }

  function observeMobileHeader() {
    /* PC cuộn theo trang; mobile giữ header fixed. */
  }

  function setupMobileControls() {
    var menu = document.getElementById("main-menu");
    var search = document.getElementById("search-lightbox");
    if (!menu || !search || !document.body) return;

    /* Đưa hai lớp phủ ra thẳng body để sticky header/transform của theme
       không làm lệch hoặc cắt panel trên điện thoại. */
    if (menu.parentElement !== document.body) document.body.appendChild(menu);
    if (search.parentElement !== document.body) document.body.appendChild(search);
    getBackdrop();

    setupGlobalFixedHeader();
    removeThemeSubmenuToggles(menu);
    observeThemeSubmenuToggles(menu);

    var sidebar = menu.querySelector(".sidebar-menu");
    if (sidebar && !sidebar.querySelector(".drcgf-mobile-menu-close")) {
      sidebar.insertBefore(
        makeCloseButton("Đóng menu", "drcgf-mobile-close drcgf-mobile-menu-close"),
        sidebar.firstChild
      );
    }

    if (!search.querySelector(".drcgf-mobile-search-close")) {
      search.insertBefore(
        makeCloseButton("Đóng tìm kiếm", "drcgf-mobile-close drcgf-mobile-search-close"),
        search.firstChild
      );
    }

    var parents = menu.querySelectorAll("li.menu-item-has-children");
    Array.prototype.forEach.call(parents, function (item) {
      if (item.querySelector(":scope > .drcgf-submenu-toggle")) return;
      var submenu = item.querySelector(":scope > .sub-menu, :scope > ul.children");
      var link = item.querySelector(":scope > a");
      if (!submenu || !link) return;

      var toggle = document.createElement("button");
      toggle.type = "button";
      toggle.className = "drcgf-submenu-toggle";
      toggle.setAttribute("aria-expanded", "false");
      toggle.setAttribute("aria-label", "Mở menu con " + link.textContent.trim());
      toggle.innerHTML = '<span aria-hidden="true"></span>';
      item.insertBefore(toggle, submenu);
    });
  }

  function openMenu() {
    if (!mobileMedia.matches) return;
    setupMobileControls();
    closeSearch(false);

    var menu = document.getElementById("main-menu");
    var trigger = getMenuTrigger();
    if (!menu) return;

    menu.classList.add("drcgf-mobile-panel-open");
    document.body.classList.add("drcgf-mobile-menu-active");
    document.body.classList.remove("drcgf-mobile-search-active");
    if (trigger) trigger.setAttribute("aria-expanded", "true");

    // Không tự động focus vào ô tìm kiếm hoặc nút đóng khi mở menu.
    // Bỏ focus khỏi nút vừa bấm để giao diện không hiện trạng thái chọn.
    window.setTimeout(function () {
      var active = document.activeElement;
      if (active && typeof active.blur === "function") active.blur();
    }, 0);
  }

  function closeMenu(restoreFocus) {
    var menu = document.getElementById("main-menu");
    var trigger = getMenuTrigger();
    if (menu) menu.classList.remove("drcgf-mobile-panel-open");
    if (document.body) document.body.classList.remove("drcgf-mobile-menu-active");
    if (trigger) trigger.setAttribute("aria-expanded", "false");
    if (restoreFocus && trigger) trigger.focus();
  }

  function openSearch() {
    if (!mobileMedia.matches) return;
    setupMobileControls();
    closeMenu(false);

    var search = document.getElementById("search-lightbox");
    var trigger = getSearchTrigger();
    if (!search) return;

    search.classList.add("drcgf-mobile-panel-open");
    document.body.classList.add("drcgf-mobile-search-active");
    document.body.classList.remove("drcgf-mobile-menu-active");
    if (trigger) trigger.setAttribute("aria-expanded", "true");

    var field = search.querySelector("input.search-field");
    if (field) window.setTimeout(function () { field.focus(); }, 40);
  }

  function closeSearch(restoreFocus) {
    var search = document.getElementById("search-lightbox");
    var trigger = getSearchTrigger();
    if (search) search.classList.remove("drcgf-mobile-panel-open");
    if (document.body) document.body.classList.remove("drcgf-mobile-search-active");
    if (trigger) trigger.setAttribute("aria-expanded", "false");
    if (restoreFocus && trigger) trigger.focus();
  }

  document.addEventListener("click", function (event) {
    if (!mobileMedia.matches) return;

    var menuButton = event.target.closest('a[data-open="#main-menu"]');
    if (menuButton) {
      event.preventDefault();
      event.stopImmediatePropagation();
      openMenu();
      if (typeof menuButton.blur === "function") menuButton.blur();
      return;
    }

    var searchButton = event.target.closest('a[data-open="#search-lightbox"]');
    if (searchButton) {
      event.preventDefault();
      event.stopImmediatePropagation();
      openSearch();
      return;
    }

    if (event.target.closest(".drcgf-mobile-menu-close")) {
      event.preventDefault();
      closeMenu(true);
      return;
    }

    if (event.target.closest(".drcgf-mobile-search-close")) {
      event.preventDefault();
      closeSearch(true);
      return;
    }

    if (event.target.closest("#drcgf-mobile-backdrop")) {
      event.preventDefault();
      closeMenu(false);
      closeSearch(false);
      return;
    }

    var submenuButton = event.target.closest(".drcgf-submenu-toggle");
    if (submenuButton) {
      event.preventDefault();
      event.stopImmediatePropagation();
      var item = submenuButton.parentElement;
      var wasOpen = item.classList.contains("drcgf-submenu-open");
      Array.prototype.forEach.call(item.parentElement.children, function (sibling) {
        sibling.classList.remove("drcgf-submenu-open");
        var toggle = sibling.querySelector(".drcgf-submenu-toggle");
        if (toggle) toggle.setAttribute("aria-expanded", "false");
      });
      var isOpen = !wasOpen;
      item.classList.toggle("drcgf-submenu-open", isOpen);
      submenuButton.setAttribute("aria-expanded", isOpen ? "true" : "false");
    }
  }, true);

  // Route static-site search directly; bypass legacy theme/WordPress AJAX handlers.
  document.addEventListener("submit", function (event) {
    var form = event.target.closest("#header form.searchform, #main-menu form.searchform, #search-lightbox form.searchform");
    if (!form) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    var input = form.querySelector('input[name="q"],input[name="s"]');
    var query = input ? input.value.trim() : "";
    if (!query) { if(input) input.focus(); return; }
    var destination = new URL("tim-kiem/index.html", siteRoot);
    destination.searchParams.set("q", query);
    window.location.assign(destination.href);
  }, true);


  var lastTopActivation = 0;

  function runMobileBackToTop(event) {
    if (!mobileMedia.matches) return;
    var target = event.target;
    var topLink = target && target.closest ? target.closest("#top-link.back-to-top") : null;
    if (!topLink) return;

    if (event.cancelable) event.preventDefault();
    event.stopPropagation();
    if (typeof event.stopImmediatePropagation === "function") event.stopImmediatePropagation();

    var now = Date.now();
    if (now - lastTopActivation < 450) return;
    lastTopActivation = now;

    if (typeof topLink.blur === "function") topLink.blur();

    try {
      window.scrollTo({ top: 0, left: 0, behavior: "smooth" });
    } catch (error) {
      window.scrollTo(0, 0);
    }

    // Safari iOS đôi khi dừng smooth-scroll khi thanh địa chỉ thay đổi kích thước.
    // Fallback này bảo đảm một lần chạm luôn về đầu trang.
    window.setTimeout(function () {
      var y = window.pageYOffset || document.documentElement.scrollTop || 0;
      if (y > 2) window.scrollTo(0, 0);
      syncMobileBackToTop();
      if (typeof topLink.blur === "function") topLink.blur();
    }, 650);
  }

  document.addEventListener("touchend", runMobileBackToTop, { capture: true, passive: false });
  document.addEventListener("click", runMobileBackToTop, true);

  function syncMobileBackToTop() {
    if (!mobileMedia.matches) return;
    var topLink = document.getElementById("top-link");
    if (!topLink) return;
    var shouldShow = (window.pageYOffset || document.documentElement.scrollTop || 0) > 180;
    topLink.classList.toggle("active", shouldShow);
    topLink.classList.toggle("drcgf-top-visible", shouldShow);
    topLink.setAttribute("aria-hidden", shouldShow ? "false" : "true");
    if (!shouldShow && typeof topLink.blur === "function") topLink.blur();
  }

  var topButtonFrame = 0;
  window.addEventListener("scroll", function () {
    if (!mobileMedia.matches || topButtonFrame) return;
    topButtonFrame = window.requestAnimationFrame(function () {
      topButtonFrame = 0;
      syncMobileBackToTop();
    });
  }, { passive: true });

  window.addEventListener("load", syncMobileBackToTop);
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", syncMobileBackToTop);
  } else {
    syncMobileBackToTop();
  }

  document.addEventListener("keydown", function (event) {
    if (event.key !== "Escape") return;
    if (document.body && document.body.classList.contains("drcgf-mobile-menu-active")) {
      closeMenu(true);
    } else if (document.body && document.body.classList.contains("drcgf-mobile-search-active")) {
      closeSearch(true);
    }
  });

  function closePanelsOnDesktop() {
    if (!mobileMedia.matches) {
      closeMenu(false);
      closeSearch(false);
    }
    setupGlobalFixedHeader();
  }

  if (mobileMedia.addEventListener) {
    mobileMedia.addEventListener("change", closePanelsOnDesktop);
  } else if (mobileMedia.addListener) {
    mobileMedia.addListener(closePanelsOnDesktop);
  }

  window.addEventListener("load", function () {
    setupMobileControls();
    setupGlobalFixedHeader();
  });

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () {
      loadDeclaredSharedComponents();
      setupMobileControls();
      setupGlobalFixedHeader();
    });
  } else {
    loadDeclaredSharedComponents();
    setupMobileControls();
    setupGlobalFixedHeader();
  }
})();

// Shared view navigation for the existing company website.
(function(){if(document.querySelector('script[src*="/view-switch.js"]'))return;var s=document.createElement("script");s.src="/assets/js/view-switch.js?v=13";s.defer=true;document.head.appendChild(s);})();

(function () {
  if (document.querySelector('script[src*="/assets/js/web-chat.js"]')) return;
  var script = document.createElement("script");
  script.src = "/assets/js/web-chat.js?v=51";
  script.defer = true;
  document.head.appendChild(script);
})();