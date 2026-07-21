const ADMIN_TOKEN_KEY = "rrd_admin_token";
const USE_HTML_ADMIN_PATHS = window.location.pathname.endsWith(".html");
const ADMIN_LOGIN_PATH = USE_HTML_ADMIN_PATHS ? "/admin-login.html" : "/admin/login";
const ADMIN_DASHBOARD_PATH = USE_HTML_ADMIN_PATHS ? "/admin.html" : "/admin";

const loginForm = document.getElementById("adminLoginForm");
const loginFeedback = document.getElementById("adminLoginFeedback");
const adminApp = document.getElementById("adminApp");
const adminFeedback = document.getElementById("adminFeedback");
const uploadFeedback = document.getElementById("uploadFeedback");

const siteSettingsForm = document.getElementById("siteSettingsForm");
const socialList = document.getElementById("socialList");
const saveSiteSettingsBtn = document.getElementById("saveSiteSettingsBtn");
const addSocialBtn = document.getElementById("addSocialBtn");

const littersList = document.getElementById("littersList");
const addLitterBtn = document.getElementById("addLitterBtn");
const publishLittersBtn = document.getElementById("publishLittersBtn");

const galleryList = document.getElementById("galleryList");
const addGalleryItemBtn = document.getElementById("addGalleryItemBtn");
const publishGalleryBtn = document.getElementById("publishGalleryBtn");
const imageUploadForm = document.getElementById("imageUploadForm");
const imageUploadInput = document.getElementById("imageUploadInput");
const uploadedImagesList = document.getElementById("uploadedImagesList");
const refreshUploadsBtn = document.getElementById("refreshUploadsBtn");

const pricingList = document.getElementById("pricingList");
const addPricingCardBtn = document.getElementById("addPricingCardBtn");

const previewLitterImage = document.getElementById("preview-litter-image");
const previewLitterStatus = document.getElementById("preview-litter-status");
const previewLitterName = document.getElementById("preview-litter-name");
const previewLitterSummary = document.getElementById("preview-litter-summary");
const previewLitterDetails = document.getElementById("preview-litter-details");
const previewLitterCta = document.getElementById("preview-litter-cta");
const defaultPreviewLitterImageSrc = previewLitterImage
  ? previewLitterImage.getAttribute("src") || ""
  : "";

const logoutBtn = document.getElementById("adminLogoutBtn");

const state = {
  siteSettings: null,
  litters: [],
  galleryItems: [],
  pricingCards: [],
  uploadedImages: [],
};

let activeLitterPreviewCard = null;

const getToken = () => localStorage.getItem(ADMIN_TOKEN_KEY);

const setFeedback = (target, message, type = "info") => {
  if (!target) {
    return;
  }
  target.textContent = message;
  target.classList.remove("is-error", "is-success");
  if (type === "error") {
    target.classList.add("is-error");
  }
  if (type === "success") {
    target.classList.add("is-success");
  }
};

const initSidebarNav = () => {
  const links = document.querySelectorAll(".admin-sidebar-link");
  if (!links.length) return;

  const setActive = (targetId) => {
    links.forEach((link) => {
      link.classList.toggle("active", link.dataset.section === targetId);
    });
  };

  links.forEach((link) => {
    link.addEventListener("click", (e) => {
      e.preventDefault();
      const targetId = link.dataset.section;
      const target = document.getElementById(targetId);
      if (target) {
        target.scrollIntoView({ behavior: "smooth", block: "start" });
        setActive(targetId);
      }
    });
  });

  const panels = document.querySelectorAll(".admin-panel");
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        setActive(entry.target.id);
      }
    });
  }, { rootMargin: "-30% 0px -60% 0px" });

  panels.forEach((panel) => observer.observe(panel));
};

const updateSiteSettingsPreview = () => {
  if (!siteSettingsForm) return;
  const brandEl = document.getElementById("preview-brand-name");
  const descEl = document.getElementById("preview-footer-desc");
  const phoneEl = document.getElementById("preview-phone");
  const emailEl = document.getElementById("preview-email");
  const socialsEl = document.getElementById("preview-socials");

  const brandVal = siteSettingsForm.elements.brandName && siteSettingsForm.elements.brandName.value;
  const descVal = siteSettingsForm.elements.footerDescription && siteSettingsForm.elements.footerDescription.value;
  const phoneVal = siteSettingsForm.elements.phoneDisplay && siteSettingsForm.elements.phoneDisplay.value;
  const emailVal = siteSettingsForm.elements.email && siteSettingsForm.elements.email.value;

  if (brandEl && brandVal) brandEl.textContent = brandVal;
  if (descEl && descVal) descEl.textContent = descVal;
  if (phoneEl && phoneVal) phoneEl.textContent = `📞 ${phoneVal}`;
  if (emailEl && emailVal) emailEl.textContent = `✉️ ${emailVal}`;

  if (socialsEl) {
    const socialRows = Array.from(socialList ? socialList.querySelectorAll(".admin-inline-group") : []);
    socialsEl.innerHTML = socialRows.map((row) => {
      const name = row.querySelector(".social-name") ? row.querySelector(".social-name").value : "";
      return name ? `<span class="admin-preview-social-pill">${name}</span>` : "";
    }).join("");
  }
};

const updatePricingPreview = () => {
  const previewGrid = document.getElementById("pricingPreviewGrid");
  if (!previewGrid || !pricingList) return;
  const cards = Array.from(pricingList.querySelectorAll(".admin-item-card"));
  if (cards.length === 0) return;
  previewGrid.innerHTML = cards.map((card) => {
    const title = card.querySelector(".pricing-title") ? card.querySelector(".pricing-title").value : "";
    const price = card.querySelector(".pricing-price-range") ? card.querySelector(".pricing-price-range").value : "";
    const desc = card.querySelector(".pricing-description") ? card.querySelector(".pricing-description").value : "";
    return `<div class="admin-preview-price-card">
      <strong>${title || "Title"}</strong>
      <span class="admin-preview-price-value">${price || "$0,000"}</span>
      <p>${desc || "Description"}</p>
    </div>`;
  }).join("");
};

const updateLitterPreview = (sourceCard = null) => {
  if (
    !previewLitterImage ||
    !previewLitterStatus ||
    !previewLitterName ||
    !previewLitterSummary ||
    !previewLitterDetails ||
    !previewLitterCta
  ) {
    return;
  }
  if (!littersList) {
    return;
  }

  const firstCard = littersList.querySelector(".admin-item-card");
  if (!sourceCard || !sourceCard.isConnected) {
    sourceCard = activeLitterPreviewCard && activeLitterPreviewCard.isConnected
      ? activeLitterPreviewCard
      : firstCard;
  }
  if (!sourceCard) {
    return;
  }

  activeLitterPreviewCard = sourceCard;
  const name = sourceCard.querySelector(".litter-name")?.value.trim();
  const status = sourceCard.querySelector(".litter-status")?.value.trim();
  const statusClass = sourceCard.querySelector(".litter-status-class")?.value.trim();
  const summary = sourceCard.querySelector(".litter-summary")?.value.trim();
  const ctaLabel = sourceCard.querySelector(".litter-cta-label")?.value.trim();
  const imageUrl = sourceCard.querySelector(".litter-image")?.value.trim();
  const imageAlt = sourceCard.querySelector(".litter-image-alt")?.value.trim();
  const detailRows = Array.from(sourceCard.querySelectorAll(".detail-row"));
  const details = detailRows
    .map((row) => ({
      label: row.querySelector(".detail-label")?.value.trim() || "",
      value: row.querySelector(".detail-value")?.value.trim() || "",
    }))
    .filter((detail) => detail.label && detail.value);

  previewLitterName.textContent = name || "Litter Name";
  previewLitterStatus.textContent = status || "Status";
  previewLitterStatus.classList.remove("pending", "closed");
  if (statusClass === "pending" || statusClass === "closed") {
    previewLitterStatus.classList.add(statusClass);
  }
  previewLitterSummary.textContent =
    summary || "Mini Bernedoodles | 8 weeks | Ready this month";
  previewLitterCta.textContent = ctaLabel || "See Details";

  if (imageUrl) {
    previewLitterImage.src = imageUrl;
  } else if (defaultPreviewLitterImageSrc) {
    previewLitterImage.src = defaultPreviewLitterImageSrc;
  }
  previewLitterImage.alt = imageAlt || "Litter preview image";

  previewLitterDetails.innerHTML = "";
  if (details.length === 0) {
    const fallbackDetail = document.createElement("span");
    fallbackDetail.textContent = "Add litter details to preview them here.";
    previewLitterDetails.appendChild(fallbackDetail);
    return;
  }

  details.forEach((detail) => {
    const detailEl = document.createElement("span");
    detailEl.textContent = `${detail.label}: ${detail.value}`;
    previewLitterDetails.appendChild(detailEl);
  });
};

const toErrorMessage = async (response) => {
  try {
    const payload = await response.json();
    if (Array.isArray(payload.errors) && payload.errors.length > 0) {
      return payload.errors.join(" ");
    }
    if (typeof payload.error === "string") {
      return payload.error;
    }
  } catch (_error) {
    return `Request failed with status ${response.status}`;
  }

  return `Request failed with status ${response.status}`;
};

const apiRequest = async (url, options = {}) => {
  const token = getToken();
  const headers = new Headers(options.headers || {});

  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }
  if (options.body && !(options.body instanceof FormData)) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(url, {
    method: options.method || "GET",
    headers,
    body: options.body,
    cache: "no-store",
  });

  if (!response.ok) {
    const message = await toErrorMessage(response);
    throw new Error(message);
  }

  if (response.status === 204) {
    return null;
  }

  return response.json();
};

const createSocialInput = (social = { name: "", href: "" }) => {
  const wrapper = document.createElement("div");
  wrapper.className = "admin-inline-group";
  wrapper.innerHTML = `
    <label>
      Name
      <input type="text" class="social-name" value="${social.name || ""}" required />
    </label>
    <label>
      URL
      <input type="url" class="social-href" value="${social.href || ""}" required />
    </label>
    <button class="btn btn-secondary remove-row-btn" type="button">Remove</button>
  `;

  wrapper.querySelector(".remove-row-btn").addEventListener("click", () => {
    wrapper.remove();
  });

  socialList.appendChild(wrapper);
};

const createDetailsInput = (
  detail = { label: "", value: "" },
  onChange = null,
) => {
  const wrapper = document.createElement("div");
  wrapper.className = "admin-inline-group detail-row";
  wrapper.innerHTML = `
    <label>
      Label
      <input type="text" class="detail-label" value="${detail.label || ""}" placeholder="e.g. Date born" required />
    </label>
    <label>
      Value
      <input type="text" class="detail-value" value="${detail.value || ""}" placeholder="e.g. May 20, 2026" required />
    </label>
    <button class="btn btn-secondary remove-row-btn" type="button">Remove</button>
  `;
  wrapper.querySelector(".remove-row-btn").addEventListener("click", () => {
    wrapper.remove();
    if (typeof onChange === "function") {
      onChange();
    }
  });
  wrapper.querySelector(".detail-label").addEventListener("input", () => {
    if (typeof onChange === "function") {
      onChange();
    }
  });
  wrapper.querySelector(".detail-value").addEventListener("input", () => {
    if (typeof onChange === "function") {
      onChange();
    }
  });
  return wrapper;
};

const createPricingCard = (card) => {
  const el = document.createElement("article");
  el.className = "admin-item-card";
  el.dataset.id = card.id ? String(card.id) : "";
  el.dataset.isNew = card.isNew ? "true" : "false";

  el.innerHTML = `
    <div class="admin-item-head">
      <h3 class="admin-item-heading">${card.title || "New Pricing Card"}</h3>
      <div class="admin-inline-actions">
        <button class="btn btn-primary save-pricing-btn" type="button">Save</button>
        <button class="btn btn-secondary delete-pricing-btn" type="button">Delete</button>
      </div>
    </div>
    <div class="admin-grid-two">
      <label>
        Title
        <input type="text" class="pricing-title" value="${card.title || ""}" required />
      </label>
      <label>
        Price Range
        <input type="text" class="pricing-price-range" value="${card.priceRange || ""}" placeholder="e.g. $3,500 – $6,500" required />
      </label>
    </div>
    <label>
      Description
      <input type="text" class="pricing-description" value="${card.description || ""}" required />
    </label>
  `;

  const titleInput = el.querySelector(".pricing-title");
  const priceInput = el.querySelector(".pricing-price-range");
  const descInput = el.querySelector(".pricing-description");
  const heading = el.querySelector(".admin-item-heading");

  titleInput.addEventListener("input", () => {
    heading.textContent = titleInput.value || "New Pricing Card";
    updatePricingPreview();
  });
  priceInput.addEventListener("input", updatePricingPreview);
  descInput.addEventListener("input", updatePricingPreview);

  el.querySelector(".save-pricing-btn").addEventListener("click", () => savePricingCard(el));
  el.querySelector(".delete-pricing-btn").addEventListener("click", () => deletePricingCard(el));

  pricingList.appendChild(el);
  updatePricingPreview();
};

const createLitterCard = (litter) => {
  const card = document.createElement("article");
  card.className = "admin-item-card";
  card.dataset.id = litter.id || "";
  card.dataset.isNew = litter.isNew ? "true" : "false";

  card.innerHTML = `
    <div class="admin-item-head">
      <h3>${litter.name || "New Litter"}</h3>
      <div class="admin-inline-actions">
        <button class="btn btn-primary save-litter-btn" type="button">Save</button>
        <button class="btn btn-secondary delete-litter-btn" type="button">Delete</button>
      </div>
    </div>
    <div class="admin-grid-two">
      <label>
        ID
        <input type="text" class="litter-id" value="${litter.id || ""}" placeholder="e.g. maple-theo" required />
        <span class="admin-label-hint">Unique slug. Use letters, numbers, and hyphens.</span>
      </label>
      <label>
        Name
        <input type="text" class="litter-name" value="${litter.name || ""}" placeholder="e.g. Maple x Theo" required />
      </label>
      <label>
        Status
        <input type="text" class="litter-status" value="${litter.status || ""}" placeholder="e.g. Available" required />
      </label>
      <label>
        Status Class
        <select class="litter-status-class">
          <option value="" ${!litter.statusClass ? "selected" : ""}>Default</option>
          <option value="pending" ${litter.statusClass === "pending" ? "selected" : ""}>Pending</option>
          <option value="closed" ${litter.statusClass === "closed" ? "selected" : ""}>Closed</option>
        </select>
      </label>
      <label>
        Feature on Home Page
        <input type="checkbox" class="litter-featured-home" ${litter.featuredHome !== false ? "checked" : ""} />
      </label>
      <label>
        CTA Label
        <input type="text" class="litter-cta-label" value="${litter.ctaLabel || ""}" placeholder="e.g. See Details" required />
      </label>
      <label>
        Contact Name
        <input type="text" class="litter-contact-name" value="${litter.contactName || ""}" placeholder="Shown in contact message context" required />
      </label>
    </div>
    <label>
      Summary
      <input type="text" class="litter-summary" value="${litter.summary || ""}" placeholder="e.g. Mini Bernedoodles | 8 weeks | Ready this month" required />
    </label>
    <div class="admin-grid-two">
      <label>
        Image URL
        <input type="url" class="litter-image" value="${litter.image || ""}" placeholder="https://... or /uploads/..." required />
      </label>
      <label>
        Image Alt
        <input type="text" class="litter-image-alt" value="${litter.imageAlt || ""}" placeholder="Describe the litter photo for accessibility" required />
      </label>
    </div>
    <div class="admin-subsection">
      <div class="admin-subsection-head">
        <h4>Details</h4>
        <button class="btn btn-secondary add-detail-btn" type="button">Add Detail</button>
      </div>
      <div class="details-list"></div>
    </div>
  `;

  const detailsList = card.querySelector(".details-list");
  (Array.isArray(litter.details) ? litter.details : []).forEach((detail) => {
    detailsList.appendChild(
      createDetailsInput(detail, () => updateLitterPreview(card)),
    );
  });
  if (detailsList.children.length === 0) {
    detailsList.appendChild(
      createDetailsInput(undefined, () => updateLitterPreview(card)),
    );
  }

  card.querySelector(".add-detail-btn").addEventListener("click", () => {
    detailsList.appendChild(
      createDetailsInput(undefined, () => updateLitterPreview(card)),
    );
    updateLitterPreview(card);
  });

  card
    .querySelector(".save-litter-btn")
    .addEventListener("click", () => saveLitter(card));
  card
    .querySelector(".delete-litter-btn")
    .addEventListener("click", () => deleteLitter(card));

  card.addEventListener("focusin", () => {
    updateLitterPreview(card);
  });
  card.addEventListener("click", () => {
    updateLitterPreview(card);
  });
  card.querySelectorAll("input, select").forEach((el) => {
    el.addEventListener("input", () => updateLitterPreview(card));
    el.addEventListener("change", () => updateLitterPreview(card));
  });

  littersList.appendChild(card);
  updateLitterPreview(card);
};

const createGalleryCard = (item) => {
  const card = document.createElement("article");
  card.className = "admin-item-card";
  card.dataset.id = item.id ? String(item.id) : "";
  card.dataset.isNew = item.isNew ? "true" : "false";

  card.innerHTML = `
    <div class="admin-item-head">
      <h3>${item.caption || "New Gallery Item"}</h3>
      <div class="admin-inline-actions">
        <button class="btn btn-primary save-gallery-btn" type="button">Save</button>
        <button class="btn btn-secondary delete-gallery-btn" type="button">Delete</button>
      </div>
    </div>
    <div class="admin-grid-two">
      <label>
        Type
        <select class="gallery-type">
          <option value="image" ${item.type !== "video" ? "selected" : ""}>Image</option>
          <option value="video" ${item.type === "video" ? "selected" : ""}>Video</option>
        </select>
      </label>
      <label>
        Source URL
        <input type="url" class="gallery-src" value="${item.src || ""}" required />
      </label>
      <label>
        Alt Text
        <input type="text" class="gallery-alt" value="${item.alt || ""}" required />
      </label>
      <label>
        Caption
        <input type="text" class="gallery-caption" value="${item.caption || ""}" required />
      </label>
      <label class="gallery-video-url-wrap">
        Video URL
        <input type="url" class="gallery-video-url" value="${item.videoUrl || ""}" />
      </label>
      <label class="gallery-chip-label-wrap">
        Video Chip Label
        <input type="text" class="gallery-chip-label" value="${item.chipLabel || "Instagram video"}" />
      </label>
    </div>
  `;

  const typeSelect = card.querySelector(".gallery-type");
  const videoUrlWrap = card.querySelector(".gallery-video-url-wrap");
  const chipLabelWrap = card.querySelector(".gallery-chip-label-wrap");
  const toggleVideoFields = () => {
    const isVideo = typeSelect.value === "video";
    videoUrlWrap.style.display = isVideo ? "block" : "none";
    chipLabelWrap.style.display = isVideo ? "block" : "none";
  };
  typeSelect.addEventListener("change", toggleVideoFields);
  toggleVideoFields();

  card
    .querySelector(".save-gallery-btn")
    .addEventListener("click", () => saveGalleryItem(card));
  card
    .querySelector(".delete-gallery-btn")
    .addEventListener("click", () => deleteGalleryItem(card));

  galleryList.appendChild(card);
};

const readSiteSettingsPayload = () => {
  const socialRows = Array.from(
    socialList.querySelectorAll(".admin-inline-group"),
  );
  const socials = socialRows.map((row) => ({
    name: row.querySelector(".social-name").value.trim(),
    href: row.querySelector(".social-href").value.trim(),
  }));

  return {
    brandName: siteSettingsForm.elements.brandName.value.trim(),
    footerDescription: siteSettingsForm.elements.footerDescription.value.trim(),
    contact: {
      phoneDisplay: siteSettingsForm.elements.phoneDisplay.value.trim(),
      phoneE164: siteSettingsForm.elements.phoneE164.value.trim(),
      email: siteSettingsForm.elements.email.value.trim(),
    },
    socials,
    whatsappNumber: siteSettingsForm.elements.whatsappNumber.value.trim(),
  };
};

const readLitterPayload = (card) => {
  const detailRows = Array.from(card.querySelectorAll(".detail-row"));
  const details = detailRows.map((row) => ({
    label: row.querySelector(".detail-label").value.trim(),
    value: row.querySelector(".detail-value").value.trim(),
  }));

  return {
    id: card.querySelector(".litter-id").value.trim(),
    name: card.querySelector(".litter-name").value.trim(),
    status: card.querySelector(".litter-status").value.trim(),
    statusClass: card.querySelector(".litter-status-class").value.trim(),
    featuredHome: card.querySelector(".litter-featured-home").checked,
    summary: card.querySelector(".litter-summary").value.trim(),
    ctaLabel: card.querySelector(".litter-cta-label").value.trim(),
    contactName: card.querySelector(".litter-contact-name").value.trim(),
    image: card.querySelector(".litter-image").value.trim(),
    imageAlt: card.querySelector(".litter-image-alt").value.trim(),
    details,
  };
};

const readGalleryPayload = (card) => {
  const type = card.querySelector(".gallery-type").value;
  return {
    type,
    src: card.querySelector(".gallery-src").value.trim(),
    alt: card.querySelector(".gallery-alt").value.trim(),
    caption: card.querySelector(".gallery-caption").value.trim(),
    videoUrl: card.querySelector(".gallery-video-url").value.trim(),
    chipLabel: card.querySelector(".gallery-chip-label").value.trim(),
  };
};

const loadDashboardContent = async () => {
  const content = await apiRequest("/api/content");
  state.siteSettings = content.siteSettings;
  state.litters = content.currentLitters;
  state.galleryItems = content.galleryItems;
  state.pricingCards = content.pricingCards || [];

  siteSettingsForm.elements.brandName.value = content.siteSettings.brandName;
  siteSettingsForm.elements.footerDescription.value =
    content.siteSettings.footerDescription;
  siteSettingsForm.elements.phoneDisplay.value =
    content.siteSettings.contact.phoneDisplay;
  siteSettingsForm.elements.phoneE164.value =
    content.siteSettings.contact.phoneE164;
  siteSettingsForm.elements.email.value = content.siteSettings.contact.email;
  siteSettingsForm.elements.whatsappNumber.value = content.siteSettings.whatsappNumber || "";

  socialList.innerHTML = "";
  content.siteSettings.socials.forEach((social) => createSocialInput(social));

  littersList.innerHTML = "";
  content.currentLitters.forEach((litter) => createLitterCard(litter));
  updateLitterPreview();

  galleryList.innerHTML = "";
  content.galleryItems.forEach((item) => createGalleryCard(item));

  pricingList.innerHTML = "";
  state.pricingCards.forEach((card) => createPricingCard(card));

  updateSiteSettingsPreview();
  updatePricingPreview();

  siteSettingsForm.addEventListener("input", updateSiteSettingsPreview);
};

const createUploadedImageCard = (image) => {
  const card = document.createElement("article");
  card.className = "uploaded-image-card";

  const preview = document.createElement("img");
  preview.className = "uploaded-image-preview";
  preview.src = image.publicPath;
  preview.alt = `Uploaded image ${image.filename}`;
  preview.loading = "lazy";
  preview.decoding = "async";

  const details = document.createElement("div");
  details.className = "uploaded-image-meta";

  const urlLabel = document.createElement("strong");
  urlLabel.textContent = "URL";
  const url = document.createElement("code");
  url.className = "uploaded-image-url";
  url.textContent = image.publicPath;

  const dateLabel = document.createElement("strong");
  dateLabel.textContent = "Uploaded";
  const date = document.createElement("p");
  const parsedDate = new Date(image.uploadedAt);
  date.textContent = Number.isNaN(parsedDate.getTime())
    ? "Unknown date"
    : parsedDate.toLocaleString();

  const deleteBtn = document.createElement("button");
  deleteBtn.type = "button";
  deleteBtn.className = "btn btn-secondary";
  deleteBtn.textContent = "Delete image";
  deleteBtn.addEventListener("click", async () => {
    const confirmed = window.confirm(
      `Delete image "${image.filename}"? This action cannot be undone.`,
    );
    if (!confirmed) {
      return;
    }

    try {
      await apiRequest(
        `/api/admin/uploads/images/${encodeURIComponent(image.filename)}`,
        { method: "DELETE" },
      );
      setFeedback(adminFeedback, `Deleted "${image.filename}".`, "success");
      await loadUploadedImages();
    } catch (error) {
      setFeedback(adminFeedback, error.message, "error");
    }
  });

  details.append(urlLabel, url, dateLabel, date, deleteBtn);
  card.append(preview, details);
  return card;
};

const renderUploadedImages = () => {
  if (!uploadedImagesList) {
    return;
  }

  uploadedImagesList.innerHTML = "";
  if (state.uploadedImages.length === 0) {
    const empty = document.createElement("p");
    empty.className = "admin-hint";
    empty.textContent = "No uploaded images found yet.";
    uploadedImagesList.appendChild(empty);
    return;
  }

  const grid = document.createElement("div");
  grid.className = "uploaded-images-grid";
  state.uploadedImages.forEach((image) => {
    grid.appendChild(createUploadedImageCard(image));
  });
  uploadedImagesList.appendChild(grid);
};

const loadUploadedImages = async () => {
  const uploads = await apiRequest("/api/admin/uploads/images");
  state.uploadedImages = Array.isArray(uploads) ? uploads : [];
  renderUploadedImages();
};

const saveSiteSettings = async () => {
  const payload = readSiteSettingsPayload();
  await apiRequest("/api/admin/site-settings", {
    method: "PUT",
    body: JSON.stringify(payload),
  });
  setFeedback(adminFeedback, "Site settings published.", "success");
};

const saveLitter = async (card) => {
  const payload = readLitterPayload(card);
  const isNew = card.dataset.isNew === "true";
  const endpoint = isNew
    ? "/api/admin/litters"
    : `/api/admin/litters/${encodeURIComponent(payload.id)}`;
  const method = isNew ? "POST" : "PUT";

  const saved = await apiRequest(endpoint, {
    method,
    body: JSON.stringify(payload),
  });

  card.dataset.id = saved.id;
  card.dataset.isNew = "false";
  card.querySelector(".admin-item-head h3").textContent = saved.name;
  setFeedback(adminFeedback, `Litter "${saved.name}" published.`, "success");
};

const deleteLitter = async (card) => {
  const id = card.dataset.id;
  const isNew = card.dataset.isNew === "true";
  if (isNew || !id) {
    card.remove();
    updateLitterPreview();
    setFeedback(adminFeedback, "Draft litter removed.", "success");
    return;
  }

  await apiRequest(`/api/admin/litters/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
  card.remove();
  updateLitterPreview();
  setFeedback(adminFeedback, `Litter "${id}" deleted.`, "success");
};

const saveGalleryItem = async (card) => {
  const payload = readGalleryPayload(card);
  const isNew = card.dataset.isNew === "true";
  const id = card.dataset.id;
  const endpoint = isNew
    ? "/api/admin/gallery"
    : `/api/admin/gallery/${encodeURIComponent(id)}`;
  const method = isNew ? "POST" : "PUT";
  const saved = await apiRequest(endpoint, {
    method,
    body: JSON.stringify(payload),
  });

  card.dataset.id = String(saved.id);
  card.dataset.isNew = "false";
  card.querySelector(".admin-item-head h3").textContent = saved.caption;
  setFeedback(adminFeedback, "Gallery item published.", "success");
};

const deleteGalleryItem = async (card) => {
  const id = card.dataset.id;
  const isNew = card.dataset.isNew === "true";
  if (isNew || !id) {
    card.remove();
    setFeedback(adminFeedback, "Draft gallery item removed.", "success");
    return;
  }

  await apiRequest(`/api/admin/gallery/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
  card.remove();
  setFeedback(adminFeedback, "Gallery item deleted.", "success");
};

const publishAllLitters = async () => {
  const litterCards = Array.from(
    littersList.querySelectorAll(".admin-item-card"),
  );
  for (const card of litterCards) {
    await saveLitter(card);
  }
  setFeedback(adminFeedback, "All litter changes published.", "success");
};

const publishAllGalleryItems = async () => {
  const galleryCards = Array.from(
    galleryList.querySelectorAll(".admin-item-card"),
  );
  for (const card of galleryCards) {
    await saveGalleryItem(card);
  }
  setFeedback(adminFeedback, "All gallery changes published.", "success");
};

const readPricingCardPayload = (el) => ({
  title: el.querySelector(".pricing-title").value.trim(),
  priceRange: el.querySelector(".pricing-price-range").value.trim(),
  description: el.querySelector(".pricing-description").value.trim(),
});

const savePricingCard = async (el) => {
  const payload = readPricingCardPayload(el);
  const isNew = el.dataset.isNew === "true";
  const id = el.dataset.id;
  const endpoint = isNew ? "/api/admin/pricing" : `/api/admin/pricing/${encodeURIComponent(id)}`;
  const method = isNew ? "POST" : "PUT";

  const saved = await apiRequest(endpoint, {
    method,
    body: JSON.stringify(payload),
  });

  el.dataset.id = String(saved.id);
  el.dataset.isNew = "false";
  el.querySelector(".admin-item-heading").textContent = saved.title;
  updatePricingPreview();
  setFeedback(adminFeedback, `Pricing card "${saved.title}" saved.`, "success");
};

const deletePricingCard = async (el) => {
  const id = el.dataset.id;
  const isNew = el.dataset.isNew === "true";
  if (isNew || !id) {
    el.remove();
    updatePricingPreview();
    setFeedback(adminFeedback, "Draft pricing card removed.", "success");
    return;
  }
  await apiRequest(`/api/admin/pricing/${encodeURIComponent(id)}`, { method: "DELETE" });
  el.remove();
  updatePricingPreview();
  setFeedback(adminFeedback, "Pricing card deleted.", "success");
};

const initLoginPage = () => {
  if (!loginForm) {
    return;
  }

  loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    setFeedback(loginFeedback, "Signing in...");

    try {
      const formData = new FormData(loginForm);
      const email = String(formData.get("email") || "").trim();
      const password = String(formData.get("password") || "");
      const result = await apiRequest("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      localStorage.setItem(ADMIN_TOKEN_KEY, result.token);
      window.location.href = ADMIN_DASHBOARD_PATH;
    } catch (error) {
      setFeedback(loginFeedback, error.message, "error");
    }
  });
};

const initDashboardPage = async () => {
  if (!adminApp) {
    return;
  }

  const token = getToken();
  if (!token) {
    window.location.href = ADMIN_LOGIN_PATH;
    return;
  }

  try {
    await apiRequest("/api/auth/me");
    await loadDashboardContent();
    setFeedback(adminFeedback, "Dashboard loaded.", "success");
  } catch (error) {
    localStorage.removeItem(ADMIN_TOKEN_KEY);
    window.location.href = ADMIN_LOGIN_PATH;
    return;
  }

  addSocialBtn.addEventListener("click", () => {
    createSocialInput();
    updateSiteSettingsPreview();
  });

  saveSiteSettingsBtn.addEventListener("click", async () => {
    try {
      await saveSiteSettings();
    } catch (error) {
      setFeedback(adminFeedback, error.message, "error");
    }
  });

  addLitterBtn.addEventListener("click", () => {
    createLitterCard({
      isNew: true,
      id: "",
      name: "",
      status: "Available",
      statusClass: "",
      featuredHome: true,
      summary: "",
      ctaLabel: "Request Details",
      contactName: "",
      image: "",
      imageAlt: "",
      details: [{ label: "Date born", value: "" }],
    });
  });

  publishLittersBtn.addEventListener("click", async () => {
    try {
      await publishAllLitters();
    } catch (error) {
      setFeedback(adminFeedback, error.message, "error");
    }
  });

  if (addPricingCardBtn) {
    addPricingCardBtn.addEventListener("click", () => {
      createPricingCard({ isNew: true, title: "", priceRange: "", description: "" });
    });
  }

  addGalleryItemBtn.addEventListener("click", () => {
    createGalleryCard({
      isNew: true,
      type: "image",
      src: "",
      alt: "",
      caption: "",
      videoUrl: "",
      chipLabel: "Instagram video",
    });
  });

  publishGalleryBtn.addEventListener("click", async () => {
    try {
      await publishAllGalleryItems();
    } catch (error) {
      setFeedback(adminFeedback, error.message, "error");
    }
  });

  imageUploadForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!imageUploadInput.files || imageUploadInput.files.length === 0) {
      setFeedback(uploadFeedback, "Select an image file to upload.", "error");
      return;
    }

    const formData = new FormData();
    formData.append("image", imageUploadInput.files[0]);
    setFeedback(uploadFeedback, "Uploading...");

    try {
      const uploaded = await apiRequest("/api/admin/uploads/image", {
        method: "POST",
        body: formData,
      });
      setFeedback(
        uploadFeedback,
        `Uploaded: ${uploaded.publicPath}`,
        "success",
      );
      imageUploadForm.reset();
      await loadUploadedImages();
    } catch (error) {
      setFeedback(uploadFeedback, error.message, "error");
    }
  });

  if (refreshUploadsBtn) {
    refreshUploadsBtn.addEventListener("click", async () => {
      try {
        await loadUploadedImages();
        setFeedback(adminFeedback, "Image library refreshed.", "success");
      } catch (error) {
        setFeedback(adminFeedback, error.message, "error");
      }
    });
  }

  logoutBtn.addEventListener("click", async () => {
    try {
      await apiRequest("/api/auth/logout", { method: "POST" });
    } catch (error) {
      setFeedback(adminFeedback, error.message, "error");
    }
    localStorage.removeItem(ADMIN_TOKEN_KEY);
    window.location.href = ADMIN_LOGIN_PATH;
  });

  initSidebarNav();
  try {
    await loadUploadedImages();
  } catch (error) {
    setFeedback(adminFeedback, error.message, "error");
  }
};

initLoginPage();
initDashboardPage();
