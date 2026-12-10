(() => {
  "use strict";

  const LEVEL_LABELS = {
    cao_dang: "Cao đẳng",
    trung_cap: "Trung cấp",
    so_cap: "Sơ cấp",
    dung_chung: "Dùng chung",
  };

  const DOC_TYPE_LABELS = {
    tai_lieu_dao_tao: "Tài liệu đào tạo",
    giao_trinh: "Giáo trình",
    chuong_trinh: "Chương trình đào tạo",
    bai_giang: "Bài giảng",
    tham_khao: "Tài liệu tham khảo",
  };

  let currentStudent = null;

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  // ==================== Modern Web Guidance: Dialog Light-Dismiss Fallback ====================
  function setupDialogFallbacks() {
    const dialogs = document.querySelectorAll("dialog[closedby='any']");
    if (!("closedBy" in HTMLDialogElement.prototype)) {
      dialogs.forEach((dialog) => {
        dialog.addEventListener("click", (event) => {
          if (event.target !== dialog) return;
          const rect = dialog.getBoundingClientRect();
          const inside =
            rect.top <= event.clientY &&
            event.clientY <= rect.top + rect.height &&
            rect.left <= event.clientX &&
            event.clientX <= rect.left + rect.width;
          if (!inside) dialog.close();
        });
      });
    }

    document.querySelectorAll("[data-close-dialog]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-close-dialog");
        const dlg = id ? document.getElementById(id) : null;
        if (dlg && typeof dlg.close === "function") dlg.close();
      });
    });
  }

  // ==================== Modern Web Guidance: :user-invalid ARIA Sync ====================
  function setupFormValidationSync() {
    const announcer = document.createElement("div");
    announcer.setAttribute("aria-live", "polite");
    announcer.className = "visually-hidden";
    document.body.append(announcer);
    let announceTimer;

    const linkError = (el, shown) => {
      const errorId = el.dataset.error;
      if (!errorId) return;
      const ids = (el.getAttribute("aria-describedby") || "")
        .split(/\s+/)
        .filter((id) => id && id !== errorId);
      if (shown) ids.push(errorId);
      if (ids.length) el.setAttribute("aria-describedby", ids.join(" "));
      else el.removeAttribute("aria-describedby");
    };

    const supportsUserInvalid = CSS.supports("selector(:user-invalid)");

    const syncField = (el, announce = false) => {
      if (!el.matches?.("input, select, textarea")) return;
      const invalid = supportsUserInvalid
        ? el.matches(":user-invalid")
        : el.classList.contains("user-invalid-fallback");
      el.setAttribute("aria-invalid", invalid ? "true" : "false");
      linkError(el, invalid);
      if (invalid && announce && el.dataset.error) {
        const errNode = document.getElementById(el.dataset.error);
        if (errNode) {
          clearTimeout(announceTimer);
          announceTimer = setTimeout(() => {
            announcer.textContent = errNode.textContent.trim();
          }, 400);
        }
      }
    };

    document.querySelectorAll("input, select, textarea").forEach((el) => {
      el.setAttribute("aria-invalid", "false");
    });

    document.addEventListener("blur", (e) => {
      const el = e.target;
      if (!supportsUserInvalid && el.checkValidity && el.value) {
        el.classList.toggle("user-invalid-fallback", !el.validity.valid);
        el.classList.toggle("user-valid-fallback", el.validity.valid);
      }
      syncField(el, true);
    }, true);

    document.addEventListener("input", (e) => {
      const el = e.target;
      if (!supportsUserInvalid && el.classList?.contains("user-invalid-fallback")) {
        el.classList.toggle("user-invalid-fallback", !el.validity.valid);
      }
      if (el.hasAttribute?.("aria-invalid")) syncField(el, false);
    });

    document.addEventListener("invalid", (e) => {
      const el = e.target;
      if (!supportsUserInvalid) el.classList?.add("user-invalid-fallback");
      syncField(el, false);
    }, true);
  }

  // ==================== Auth State & Modals ====================
  function renderAuthNav() {
    const slot = document.getElementById("auth-nav-slot");
    if (!slot) return;

    if (!currentStudent) {
      slot.innerHTML = `<button type="button" class="btn btn-primary btn-sm" data-open-login>Đăng nhập</button>`;
      slot.querySelector("[data-open-login]")?.addEventListener("click", () => {
        document.getElementById("login-dialog")?.showModal();
      });
      return;
    }

    const label = `${currentStudent.student_code} — ${currentStudent.full_name}`;
    slot.innerHTML = `<button
      type="button"
      class="user-avatar-btn"
      id="btn-open-profile"
      aria-label="${escapeHtml(`Mở hồ sơ tài khoản ${label}`)}"
      title="${escapeHtml(label)}"
    >
      <svg class="user-avatar-icon" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"></path>
        <circle cx="12" cy="7" r="4"></circle>
      </svg>
      <span class="user-avatar-status" aria-hidden="true"></span>
    </button>`;

    slot.querySelector("#btn-open-profile")?.addEventListener("click", () => {
      const info = document.getElementById("profile-info");
      if (info && currentStudent) {
        info.innerHTML = `
          <div><dt>Mã sinh viên</dt><dd>${escapeHtml(currentStudent.student_code)}</dd></div>
          <div><dt>Lớp</dt><dd>${escapeHtml(currentStudent.class_name)}</dd></div>
          <div><dt>Họ và tên</dt><dd>${escapeHtml(currentStudent.full_name)}</dd></div>
          <div><dt>Ngày sinh</dt><dd>${escapeHtml(currentStudent.dob_display)}</dd></div>
        `;
      }
      document.getElementById("profile-dialog")?.showModal();
    });
  }

  async function loadCurrentStudent() {
    try {
      const res = await fetch("/api/auth/me", { credentials: "same-origin" });
      if (res.ok) {
        const data = await res.json();
        currentStudent = data.student || null;
      } else {
        currentStudent = null;
      }
    } catch {
      currentStudent = null;
    }
    renderAuthNav();
    if (document.body.dataset.page === "detail" && currentStudent) {
      await unlockReader();
    }
  }

  function showFormAlert(form, message, isSuccess = false) {
    const box = form.querySelector("[data-form-alert]");
    if (!box) return;
    if (!message) {
      box.hidden = true;
      box.textContent = "";
      box.classList.remove("is-success");
      return;
    }
    box.textContent = message;
    box.classList.toggle("is-success", isSuccess);
    box.hidden = false;
  }

  async function handleLoginSubmit(form, onSuccess) {
    showFormAlert(form, "");
    if (!form.reportValidity()) return;

    const formData = new FormData(form);
    const submitBtn = form.querySelector('button[type="submit"]');
    if (submitBtn) submitBtn.disabled = true;

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          student_code: String(formData.get("student_code") || "").trim(),
          pin: String(formData.get("pin") || "").trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showFormAlert(form, data.error || "Đăng nhập không thành công.");
        return;
      }
      currentStudent = data.student;
      form.reset();
      renderAuthNav();
      if (onSuccess) await onSuccess();
    } catch {
      showFormAlert(form, "Không thể kết nối máy chủ. Vui lòng thử lại.");
    } finally {
      if (submitBtn) submitBtn.disabled = false;
    }
  }

  function setupAuthForms() {
    document.querySelectorAll("[data-open-login]").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.getElementById("login-dialog")?.showModal();
      });
    });

    const modalForm = document.getElementById("modal-login-form");
    modalForm?.addEventListener("submit", (e) => {
      e.preventDefault();
      handleLoginSubmit(modalForm, async () => {
        document.getElementById("login-dialog")?.close();
        if (document.body.dataset.page === "detail") {
          await unlockReader();
        }
      });
    });

    const inlineForm = document.getElementById("inline-login-form");
    inlineForm?.addEventListener("submit", (e) => {
      e.preventDefault();
      handleLoginSubmit(inlineForm, async () => {
        await unlockReader();
      });
    });

    const changePinForm = document.getElementById("change-pin-form");
    changePinForm?.addEventListener("submit", async (e) => {
      e.preventDefault();
      showFormAlert(changePinForm, "");
      if (!changePinForm.reportValidity()) return;

      const fd = new FormData(changePinForm);
      try {
        const res = await fetch("/api/auth/change-pin", {
          method: "POST",
          credentials: "same-origin",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            current_pin: String(fd.get("current_pin") || "").trim(),
            new_pin: String(fd.get("new_pin") || "").trim(),
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          showFormAlert(changePinForm, data.error || "Không thể đổi mã PIN.");
          return;
        }
        changePinForm.reset();
        showFormAlert(changePinForm, data.message || "Đổi mã PIN thành công.", true);
      } catch {
        showFormAlert(changePinForm, "Lỗi kết nối máy chủ.");
      }
    });

    document.getElementById("btn-logout")?.addEventListener("click", async () => {
      await fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" });
      currentStudent = null;
      document.getElementById("profile-dialog")?.close();
      renderAuthNav();
      if (document.body.dataset.page === "detail") {
        const locked = document.getElementById("reader-locked");
        const active = document.getElementById("reader-active");
        const iframe = document.getElementById("pdf-iframe");
        if (iframe) iframe.src = "about:blank";
        if (active) active.hidden = true;
        if (locked) locked.hidden = false;
      }
    });
  }

  // ==================== Detail Page: PDF Reader ====================
  async function unlockReader() {
    const slug = document.body.dataset.docSlug;
    if (!slug) return;
    const locked = document.getElementById("reader-locked");
    const active = document.getElementById("reader-active");
    const iframe = document.getElementById("pdf-iframe");

    try {
      const res = await fetch(`/api/documents/${encodeURIComponent(slug)}/reader`, {
        credentials: "same-origin",
      });
      if (!res.ok) return;
      const data = await res.json();
      if (iframe && data.embed_url) {
        iframe.src = data.embed_url;
      }
      if (locked) locked.hidden = true;
      if (active) active.hidden = false;
    } catch {
      // Keep locked state if request fails
    }
  }

  function setupDetailFullscreen() {
    const btn = document.getElementById("btn-fullscreen");
    const wrap = document.getElementById("reader-frame-wrap");
    if (!btn || !wrap) return;
    btn.addEventListener("click", () => {
      if (document.fullscreenElement) {
        document.exitFullscreen?.();
      } else {
        wrap.requestFullscreen?.();
      }
    });
  }

  // ==================== Catalog Page: Live Search & Filters ====================
  function setupCatalogFilters() {
    if (document.body.dataset.page !== "catalog") return;

    const searchForm = document.getElementById("catalog-search-form");
    const searchInput = document.getElementById("search-input");
    const facultyWrap = document.getElementById("faculty-pills");
    const pillsWrap = document.getElementById("program-pills");
    const levelSelect = document.getElementById("filter-level");
    const docTypeSelect = document.getElementById("filter-doctype");
    const sortSelect = document.getElementById("filter-sort");
    const filterToggleBtn = document.getElementById("btn-toggle-filters");
    const filterBadge = document.getElementById("filter-active-badge");
    const advancedPanel = document.getElementById("advanced-filters");
    const clearBtn = document.getElementById("btn-clear-filters");
    const grid = document.getElementById("book-grid");
    const summary = document.getElementById("result-summary");
    const pagination = document.getElementById("pagination");
    const catalogSection = document.querySelector(".catalog-section");

    const params = new URLSearchParams(window.location.search);
    const state = {
      q: params.get("q") || "",
      faculty: params.get("faculty") || "",
      program: params.get("program") || "",
      level: params.get("level") || "",
      doc_type: params.get("doc_type") || "",
      sort: params.get("sort") || "updated",
      page: Number(params.get("page") || "1") || 1,
    };

    if (searchInput && state.q) searchInput.value = state.q;
    if (levelSelect && state.level) levelSelect.value = state.level;
    if (docTypeSelect && state.doc_type) docTypeSelect.value = state.doc_type;
    if (sortSelect && state.sort) sortSelect.value = state.sort;

    const reduceMotion = () =>
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const railBoxes = Array.from(document.querySelectorAll("[data-rail-box]"));

    function syncRailBox(box) {
      const rail = box.querySelector(".chip-rail");
      if (!rail) return;
      const prevBtn = box.querySelector('[data-rail-nav="prev"]');
      const nextBtn = box.querySelector('[data-rail-nav="next"]');
      const maxScroll = Math.max(0, rail.scrollWidth - rail.clientWidth);
      const hasMoreStart = maxScroll > 4 && rail.scrollLeft > 4;
      const hasMoreEnd = maxScroll > 4 && maxScroll - rail.scrollLeft > 4;

      if (!CSS.supports("animation-timeline", "scroll()")) {
        rail.classList.toggle("more-start", hasMoreStart);
        rail.classList.toggle("more-end", hasMoreEnd);
      }

      if (prevBtn) {
        const wasFocused = document.activeElement === prevBtn;
        prevBtn.hidden = !hasMoreStart;
        if (wasFocused && prevBtn.hidden && nextBtn && !nextBtn.hidden) {
          nextBtn.focus();
        }
      }
      if (nextBtn) {
        const wasFocused = document.activeElement === nextBtn;
        nextBtn.hidden = !hasMoreEnd;
        if (wasFocused && nextBtn.hidden && prevBtn && !prevBtn.hidden) {
          prevBtn.focus();
        }
      }
    }

    function syncAllRails() {
      railBoxes.forEach(syncRailBox);
    }

    railBoxes.forEach((box) => {
      const rail = box.querySelector(".chip-rail");
      if (!rail) return;
      const prevBtn = box.querySelector('[data-rail-nav="prev"]');
      const nextBtn = box.querySelector('[data-rail-nav="next"]');

      prevBtn?.addEventListener("click", () => {
        const step = Math.max(180, Math.round(rail.clientWidth * 0.72));
        rail.scrollBy({ left: -step, behavior: reduceMotion() ? "auto" : "smooth" });
      });

      nextBtn?.addEventListener("click", () => {
        const step = Math.max(180, Math.round(rail.clientWidth * 0.72));
        rail.scrollBy({ left: step, behavior: reduceMotion() ? "auto" : "smooth" });
      });

      rail.addEventListener("scroll", () => syncRailBox(box), { passive: true });

      // Translate vertical mouse wheel to horizontal scroll when rail overflows
      rail.addEventListener(
        "wheel",
        (e) => {
          if (rail.scrollWidth <= rail.clientWidth + 4) return;
          if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
            e.preventDefault();
            rail.scrollLeft += e.deltaY;
          }
        },
        { passive: false }
      );

      // Mouse click-and-drag scrolling when rail overflows
      let isDown = false;
      let startX = 0;
      let startScroll = 0;
      let dragged = false;

      rail.addEventListener("pointerdown", (e) => {
        if (e.pointerType !== "mouse" || e.button !== 0) return;
        if (rail.scrollWidth <= rail.clientWidth + 4) return;
        isDown = true;
        dragged = false;
        startX = e.clientX;
        startScroll = rail.scrollLeft;
      });

      window.addEventListener("pointermove", (e) => {
        if (!isDown) return;
        const dx = e.clientX - startX;
        if (!dragged && Math.abs(dx) > 6) {
          dragged = true;
          rail.classList.add("is-dragging");
        }
        if (dragged) {
          rail.scrollLeft = startScroll - dx;
        }
      });

      window.addEventListener("pointerup", () => {
        if (!isDown) return;
        isDown = false;
        rail.classList.remove("is-dragging");
        if (dragged) {
          rail.dataset.suppressClick = "1";
          setTimeout(() => {
            delete rail.dataset.suppressClick;
          }, 0);
        }
      });

      rail.addEventListener(
        "click",
        (e) => {
          if (rail.dataset.suppressClick === "1") {
            e.preventDefault();
            e.stopPropagation();
          }
        },
        true
      );
    });

    window.addEventListener("resize", syncAllRails, { passive: true });
    syncAllRails();

    function syncFilterMetaUI() {
      const advCount = (state.level ? 1 : 0) + (state.doc_type ? 1 : 0);
      if (filterBadge) {
        filterBadge.textContent = String(advCount);
        filterBadge.hidden = advCount === 0;
      }
      const hasAnyFilter = Boolean(
        state.q || state.faculty || state.program || state.level || state.doc_type
      );
      if (clearBtn) clearBtn.hidden = !hasAnyFilter;
    }

    function syncPillUI() {
      facultyWrap?.querySelectorAll(".faculty-pill").forEach((pill) => {
        const active = (pill.getAttribute("data-faculty") || "") === state.faculty;
        pill.classList.toggle("is-active", active);
        pill.setAttribute("aria-pressed", active ? "true" : "false");
      });

      pillsWrap?.querySelectorAll(".pill").forEach((pill) => {
        const progSlug = pill.getAttribute("data-program") || "";
        const progFaculty = pill.getAttribute("data-faculty") || "";
        const visible = !state.faculty || !progSlug || progFaculty === state.faculty;
        pill.hidden = !visible;
        const active = progSlug === state.program;
        pill.classList.toggle("is-active", active);
        pill.setAttribute("aria-pressed", active ? "true" : "false");
      });

      syncFilterMetaUI();
      requestAnimationFrame(syncAllRails);
    }

    function renderCards(items) {
      if (!grid) return;
      if (!items.length) {
        grid.innerHTML = `<div class="empty-state">
          <h3>Không tìm thấy tài liệu phù hợp</h3>
          <p>Thử xóa bộ lọc hoặc nhập từ khóa ngắn hơn (hỗ trợ tiếng Việt không dấu).</p>
        </div>`;
        return;
      }

      grid.innerHTML = items
        .map((doc) => {
          const docTypeLabel = DOC_TYPE_LABELS[doc.doc_type] || doc.doc_type;
          const levelLabel = LEVEL_LABELS[doc.level] || doc.level;
          return `<article class="book-card">
            <a class="book-card-link" href="/doc/${encodeURIComponent(doc.slug)}">
              <div class="book-cover-frame">
                <img src="${escapeHtml(doc.cover_url)}" alt="Bìa ${escapeHtml(doc.title)}" class="book-cover-img" width="420" height="600" loading="lazy">
              </div>
              <div class="book-card-body">
                <div class="book-badges">
                  <span class="badge-program" style="--prog-color:${escapeHtml(doc.program_color)}">${escapeHtml(doc.program_name)}</span>
                  <span class="badge-type">${escapeHtml(docTypeLabel)}</span>
                </div>
                <h3 class="book-title">${escapeHtml(doc.title)}</h3>
                <div class="book-meta-row">
                  <span>${escapeHtml(doc.code ? `${doc.code} • ` : "")}${escapeHtml(levelLabel)}</span>
                  <span class="book-views">${Number(doc.view_count)} lượt đọc</span>
                </div>
              </div>
            </a>
          </article>`;
        })
        .join("");
    }

    function renderPagination(page, totalPages) {
      if (!pagination) return;
      if (totalPages <= 1) {
        pagination.hidden = true;
        pagination.innerHTML = "";
        return;
      }
      pagination.hidden = false;
      const btns = [];
      if (page > 1) {
        btns.push(
          `<button type="button" class="btn btn-sm btn-outline" data-page-num="${page - 1}" aria-label="Trang trước">‹ Trước</button>`
        );
      }

      const pages = new Set([1, totalPages, page - 1, page, page + 1]);
      const sorted = Array.from(pages)
        .filter((p) => p >= 1 && p <= totalPages)
        .sort((a, b) => a - b);

      let prev = 0;
      for (const p of sorted) {
        if (prev && p - prev > 1) {
          btns.push(`<span class="pagination-ellipsis" aria-hidden="true">…</span>`);
        }
        btns.push(
          `<button type="button" class="btn btn-sm ${p === page ? "btn-primary" : "btn-outline"}" data-page-num="${p}" ${p === page ? 'aria-current="page"' : ""}>${p}</button>`
        );
        prev = p;
      }

      if (page < totalPages) {
        btns.push(
          `<button type="button" class="btn btn-sm btn-outline" data-page-num="${page + 1}" aria-label="Trang sau">Sau ›</button>`
        );
      }

      pagination.innerHTML = btns.join("");
      pagination.querySelectorAll("[data-page-num]").forEach((btn) => {
        btn.addEventListener("click", () => {
          state.page = Number(btn.getAttribute("data-page-num")) || 1;
          fetchCatalog();
          catalogSection?.scrollIntoView({ behavior: "smooth", block: "start" });
        });
      });
    }

    async function fetchCatalog() {
      const qs = new URLSearchParams();
      if (state.q) qs.set("q", state.q);
      if (state.faculty) qs.set("faculty", state.faculty);
      if (state.program) qs.set("program", state.program);
      if (state.level) qs.set("level", state.level);
      if (state.doc_type) qs.set("doc_type", state.doc_type);
      if (state.sort && state.sort !== "updated") qs.set("sort", state.sort);
      if (state.page > 1) qs.set("page", String(state.page));

      const nextUrl = qs.toString() ? `/?${qs.toString()}` : "/";
      window.history.replaceState(null, "", nextUrl);

      const res = await fetch(`/api/documents?${qs.toString()}`);
      if (!res.ok) return;
      const data = await res.json();
      renderCards(data.items || []);
      renderPagination(data.page || 1, data.total_pages || 1);
      if (summary) {
        summary.innerHTML = `<strong>${data.total || 0}</strong> tài liệu`;
      }
    }

    filterToggleBtn?.addEventListener("click", () => {
      if (!advancedPanel) return;
      const expanded = filterToggleBtn.getAttribute("aria-expanded") === "true";
      filterToggleBtn.setAttribute("aria-expanded", expanded ? "false" : "true");
      advancedPanel.classList.toggle("is-open", !expanded);
    });

    clearBtn?.addEventListener("click", () => {
      state.q = "";
      state.faculty = "";
      state.program = "";
      state.level = "";
      state.doc_type = "";
      state.page = 1;
      if (searchInput) searchInput.value = "";
      if (levelSelect) levelSelect.value = "";
      if (docTypeSelect) docTypeSelect.value = "";
      syncPillUI();
      pillsWrap?.scrollTo({ left: 0, behavior: "smooth" });
      facultyWrap?.scrollTo({ left: 0, behavior: "smooth" });
      fetchCatalog();
    });

    searchForm?.addEventListener("submit", (e) => {
      e.preventDefault();
      state.q = (searchInput?.value || "").trim();
      state.page = 1;
      syncFilterMetaUI();
      fetchCatalog();
    });

    facultyWrap?.addEventListener("click", (e) => {
      const btn = e.target.closest(".faculty-pill");
      if (!btn) return;
      state.faculty = btn.getAttribute("data-faculty") || "";
      if (state.faculty && state.program) {
        const activeProgBtn = pillsWrap?.querySelector(
          `.pill[data-program="${CSS.escape(state.program)}"]`
        );
        if (activeProgBtn && activeProgBtn.getAttribute("data-faculty") !== state.faculty) {
          state.program = "";
        }
      }
      state.page = 1;
      syncPillUI();
      if (facultyWrap && facultyWrap.scrollWidth > facultyWrap.clientWidth + 4) {
        btn.scrollIntoView({ behavior: reduceMotion() ? "auto" : "smooth", inline: "center", block: "nearest" });
      }
      if (pillsWrap && pillsWrap.scrollWidth > pillsWrap.clientWidth + 4) {
        pillsWrap.scrollTo({ left: 0, behavior: reduceMotion() ? "auto" : "smooth" });
      }
      fetchCatalog();
    });

    pillsWrap?.addEventListener("click", (e) => {
      const btn = e.target.closest(".pill");
      if (!btn) return;
      state.program = btn.getAttribute("data-program") || "";
      state.page = 1;
      syncPillUI();
      if (pillsWrap.scrollWidth > pillsWrap.clientWidth + 4) {
        btn.scrollIntoView({ behavior: reduceMotion() ? "auto" : "smooth", inline: "center", block: "nearest" });
      }
      fetchCatalog();
    });

    levelSelect?.addEventListener("change", () => {
      state.level = levelSelect.value;
      state.page = 1;
      syncFilterMetaUI();
      fetchCatalog();
    });

    docTypeSelect?.addEventListener("change", () => {
      state.doc_type = docTypeSelect.value;
      state.page = 1;
      syncFilterMetaUI();
      fetchCatalog();
    });

    sortSelect?.addEventListener("change", () => {
      state.sort = sortSelect.value;
      state.page = 1;
      fetchCatalog();
    });

    const initialTotalPages = Number(catalogSection?.getAttribute("data-total-pages") || "1") || 1;
    if (state.q || state.faculty || state.program || state.level || state.doc_type || state.sort !== "updated" || state.page > 1) {
      syncPillUI();
      fetchCatalog();
    } else {
      syncFilterMetaUI();
      if (initialTotalPages > 1) {
        renderPagination(1, initialTotalPages);
      }
    }
  }

  setupDialogFallbacks();
  setupFormValidationSync();
  setupAuthForms();
  setupDetailFullscreen();
  setupCatalogFilters();
  loadCurrentStudent();
})();
