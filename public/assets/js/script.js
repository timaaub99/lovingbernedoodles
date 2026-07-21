const menuToggle = document.querySelector(".menu-toggle");
const siteNav = document.querySelector(".site-nav");
const year = document.getElementById("year");
const contactForm = document.getElementById("contactForm");
const formStatus = document.querySelector(".form-status");
const lightbox = document.getElementById("lightbox");
const lightboxImage = document.getElementById("lightboxImage");
const lightboxCaption = document.getElementById("lightboxCaption");
const lightboxAction = document.getElementById("lightboxAction");
const litterModal = document.getElementById("litterModal");
const litterModalTitle = document.getElementById("litterModalTitle");
const litterModalImage = document.getElementById("litterModalImage");
const litterModalList = document.getElementById("litterModalList");
const litterModalContactLink = document.getElementById(
  "litterModalContactLink",
);

const DEFAULT_CONTENT_MODEL = {
  siteSettings: {
    brandName: "Loving Bernedoodles",
    footerDescription:
      "Healthy, family-raised Bernedoodles with breeder support at every step.",
    contact: {
      phoneDisplay: "214-406-3244",
      phoneE164: "+12144063244",
      email: "hello@lovingbernedoodles.com",
    },
    socials: [
      { name: "Instagram", href: "https://www.instagram.com/" },
      { name: "Facebook", href: "https://www.facebook.com/" },
      { name: "TikTok", href: "https://www.tiktok.com/" },
    ],
  },
  currentLitters: [
    {
      id: "maple-theo",
      name: "Maple x Theo",
      status: "Available",
      statusClass: "",
      featuredHome: true,
      summary: "Mini Bernedoodles | 8 weeks | Ready this month",
      ctaLabel: "Request Details",
      contactName: "Maple x Theo",
      image:
        "https://images.unsplash.com/photo-1561037404-61cd46aa615b?auto=format&fit=crop&w=900&q=80",
      imageAlt: "Maple and Theo Bernedoodle puppies in a cozy blanket setup",
      details: [
        { label: "Date born", value: "May 20, 2026" },
        { label: "Age", value: "8 weeks" },
        { label: "Expected size", value: "Mini Bernedoodle (25-35 lbs)" },
        { label: "Gender availability", value: "2 females, 1 male" },
      ],
    },
    {
      id: "luna-bear",
      name: "Luna x Bear",
      status: "Waitlist Open",
      statusClass: "pending",
      featuredHome: true,
      summary: "Standard Bernedoodles | 5 weeks | Reserve now",
      ctaLabel: "Join Waitlist",
      contactName: "Luna x Bear",
      image:
        "https://images.unsplash.com/photo-1517849845537-4d257902454a?auto=format&fit=crop&w=900&q=80",
      imageAlt: "Luna and Bear Bernedoodle litter pups on a soft rug",
      details: [
        { label: "Date born", value: "June 10, 2026" },
        { label: "Age", value: "5 weeks" },
        { label: "Expected size", value: "Standard Bernedoodle (50-65 lbs)" },
        { label: "Gender availability", value: "Waitlist open" },
      ],
    },
    {
      id: "daisy-finn",
      name: "Daisy x Finn",
      status: "Fully Reserved",
      statusClass: "closed",
      featuredHome: false,
      summary: "Micro Mini Bernedoodles | New litter planned",
      ctaLabel: "Get Updates",
      contactName: "Daisy x Finn",
      image:
        "https://images.unsplash.com/photo-1537151625747-768eb6cf92b2?auto=format&fit=crop&w=900&q=80",
      imageAlt:
        "Daisy and Finn planned Bernedoodle litter announcement portrait",
      details: [
        { label: "Planned litter window", value: "Late Summer 2026" },
        { label: "Expected size", value: "Micro Mini Bernedoodle (15-25 lbs)" },
        { label: "Reservation status", value: "Fully reserved" },
        { label: "Update option", value: "Join notification list" },
      ],
    },
  ],
  galleryItems: [
    {
      type: "image",
      src: "https://images.unsplash.com/photo-1518717758536-85ae29035b6d?auto=format&fit=crop&w=900&q=80",
      alt: "Puppy portrait outdoors",
      caption: "Puppy playtime",
    },
  ],
};

let litterDetailsById = {};

const escapeHtml = (value) =>
  String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

const setDynamicState = (id, message = "", type = "info") => {
  const stateElement = document.getElementById(id);
  if (!stateElement) {
    return;
  }

  if (!message) {
    stateElement.hidden = true;
    stateElement.textContent = "";
    stateElement.classList.remove("is-error", "is-muted");
    return;
  }

  stateElement.hidden = false;
  stateElement.textContent = message;
  stateElement.classList.remove("is-error", "is-muted");
  if (type === "error") {
    stateElement.classList.add("is-error");
  } else {
    stateElement.classList.add("is-muted");
  }
};

const normalizeSiteSettings = (rawSiteSettings = {}) => {
  const fallback = DEFAULT_CONTENT_MODEL.siteSettings;
  const contact =
    rawSiteSettings.contact && typeof rawSiteSettings.contact === "object"
      ? rawSiteSettings.contact
      : {};
  const socials = Array.isArray(rawSiteSettings.socials)
    ? rawSiteSettings.socials
    : [];

  return {
    brandName:
      typeof rawSiteSettings.brandName === "string" &&
      rawSiteSettings.brandName.trim()
        ? rawSiteSettings.brandName.trim()
        : fallback.brandName,
    footerDescription:
      typeof rawSiteSettings.footerDescription === "string" &&
      rawSiteSettings.footerDescription.trim()
        ? rawSiteSettings.footerDescription.trim()
        : fallback.footerDescription,
    contact: {
      phoneDisplay:
        typeof contact.phoneDisplay === "string" && contact.phoneDisplay.trim()
          ? contact.phoneDisplay.trim()
          : fallback.contact.phoneDisplay,
      phoneE164:
        typeof contact.phoneE164 === "string" && contact.phoneE164.trim()
          ? contact.phoneE164.trim()
          : fallback.contact.phoneE164,
      email:
        typeof contact.email === "string" && contact.email.trim()
          ? contact.email.trim()
          : fallback.contact.email,
    },
    socials: socials
      .filter(
        (social) =>
          social &&
          typeof social.name === "string" &&
          typeof social.href === "string",
      )
      .map((social) => ({
        name: social.name.trim(),
        href: social.href.trim(),
      }))
      .filter((social) => social.name && social.href),
  };
};

const normalizeLitters = (rawLitters = []) => {
  if (!Array.isArray(rawLitters)) {
    return [];
  }

  return rawLitters
    .filter((litter) => litter && typeof litter === "object")
    .map((litter) => {
      const details = Array.isArray(litter.details) ? litter.details : [];
      const normalizedDetails = details
        .filter((detail) => detail && typeof detail === "object")
        .map((detail) => ({
          label: typeof detail.label === "string" ? detail.label.trim() : "",
          value: typeof detail.value === "string" ? detail.value.trim() : "",
        }))
        .filter((detail) => detail.label && detail.value);

      if (
        typeof litter.id !== "string" ||
        typeof litter.name !== "string" ||
        typeof litter.status !== "string" ||
        typeof litter.summary !== "string" ||
        typeof litter.ctaLabel !== "string" ||
        typeof litter.contactName !== "string" ||
        typeof litter.image !== "string" ||
        typeof litter.imageAlt !== "string"
      ) {
        return null;
      }

      return {
        id: litter.id.trim(),
        name: litter.name.trim(),
        status: litter.status.trim(),
        statusClass:
          typeof litter.statusClass === "string"
            ? litter.statusClass.trim()
            : "",
        featuredHome: litter.featuredHome !== false,
        summary: litter.summary.trim(),
        ctaLabel: litter.ctaLabel.trim(),
        contactName: litter.contactName.trim(),
        image: litter.image.trim(),
        imageAlt: litter.imageAlt.trim(),
        details: normalizedDetails,
      };
    })
    .filter(Boolean);
};

const normalizeGalleryItems = (rawGalleryItems = []) => {
  if (!Array.isArray(rawGalleryItems)) {
    return [];
  }

  return rawGalleryItems
    .filter((item) => item && typeof item === "object")
    .map((item) => {
      const isVideo = item.type === "video";
      if (
        typeof item.src !== "string" ||
        typeof item.alt !== "string" ||
        typeof item.caption !== "string" ||
        (isVideo && typeof item.videoUrl !== "string")
      ) {
        return null;
      }

      return {
        type: isVideo ? "video" : "image",
        src: item.src.trim(),
        alt: item.alt.trim(),
        caption: item.caption.trim(),
        videoUrl: isVideo ? item.videoUrl.trim() : "",
        chipLabel:
          typeof item.chipLabel === "string" && item.chipLabel.trim()
            ? item.chipLabel.trim()
            : "Instagram video",
      };
    })
    .filter((item) => item && item.src && item.alt && item.caption);
};

const normalizeContentModel = (rawModel = {}) => ({
  siteSettings: normalizeSiteSettings(rawModel.siteSettings),
  currentLitters: normalizeLitters(rawModel.currentLitters),
  galleryItems: normalizeGalleryItems(rawModel.galleryItems),
});

const fetchContentFromApi = async () => {
  const response = await fetch("/api/content", { cache: "no-store" });
  if (!response.ok) {
    throw new Error(`API request failed with status ${response.status}`);
  }

  const payload = await response.json();
  return normalizeContentModel(payload);
};

const fetchContentFromJson = async () => {
  const response = await fetch("content-model.json", { cache: "no-store" });
  if (!response.ok) {
    throw new Error(
      `Fallback JSON request failed with status ${response.status}`,
    );
  }

  const payload = await response.json();
  return normalizeContentModel(payload);
};

const loadContentModel = async () => {
  try {
    return await fetchContentFromApi();
  } catch (apiError) {
    console.warn(
      "API content unavailable. Falling back to content-model.json.",
      apiError,
    );
  }

  try {
    return await fetchContentFromJson();
  } catch (fileError) {
    console.warn(
      "content-model.json unavailable. Falling back to default content.",
      fileError,
    );
  }

  return DEFAULT_CONTENT_MODEL;
};

const ensureFooterLayout = () => {
  const siteFooter = document.querySelector(".site-footer");
  if (!siteFooter) {
    return null;
  }

  const footerContainer = siteFooter.querySelector(".container");
  const footerText = footerContainer?.querySelector("p");
  const footerLinks = footerContainer?.querySelector(".footer-links");
  if (!footerContainer || !footerText || !footerLinks) {
    return null;
  }

  let footerContent = siteFooter.querySelector(".footer-content");
  if (!footerContent) {
    footerContent = document.createElement("div");
    footerContent.className = "footer-content";

    const footerBrand = document.createElement("div");
    footerBrand.className = "footer-brand";
    const footerTitle = document.createElement("h3");
    footerTitle.className = "footer-brand-title";
    const footerDesc = document.createElement("p");
    footerDesc.className = "footer-brand-desc";
    footerText.classList.add("footer-copy");
    footerBrand.append(footerTitle, footerDesc, footerText);
    footerLinks.classList.add("footer-links-grid");

    const footerSocial = document.createElement("div");
    footerSocial.className = "footer-social";
    const socialLabel = document.createElement("p");
    socialLabel.textContent = "Follow our journey";
    const socialLinks = document.createElement("div");
    socialLinks.className = "footer-social-links";
    footerSocial.append(socialLabel, socialLinks);

    footerContainer.innerHTML = "";
    footerContent.append(footerBrand, footerLinks, footerSocial);
    footerContainer.appendChild(footerContent);
  }

  return {
    footerTitle: siteFooter.querySelector(".footer-brand-title"),
    footerDesc: siteFooter.querySelector(".footer-brand-desc"),
    socialLinks: siteFooter.querySelector(".footer-social-links"),
  };
};

const applySiteSettings = (siteSettings) => {
  document.querySelectorAll(".brand").forEach((brand) => {
    brand.textContent = siteSettings.brandName;
  });

  document.querySelectorAll('a[href^="tel:"]').forEach((phoneLink) => {
    phoneLink.href = `tel:${siteSettings.contact.phoneE164}`;
    phoneLink.textContent = siteSettings.contact.phoneDisplay;
  });

  document.querySelectorAll('a[href^="mailto:"]').forEach((emailLink) => {
    emailLink.href = `mailto:${siteSettings.contact.email}`;
    emailLink.textContent = siteSettings.contact.email;
  });

  const footerLayout = ensureFooterLayout();
  if (
    footerLayout?.footerTitle &&
    footerLayout.footerDesc &&
    footerLayout.socialLinks
  ) {
    footerLayout.footerTitle.textContent = siteSettings.brandName;
    footerLayout.footerDesc.textContent = siteSettings.footerDescription;
    footerLayout.socialLinks.innerHTML = "";

    const socials = siteSettings.socials.length
      ? siteSettings.socials
      : DEFAULT_CONTENT_MODEL.siteSettings.socials;
    socials.forEach((social) => {
      const socialLink = document.createElement("a");
      socialLink.href = social.href;
      socialLink.target = "_blank";
      socialLink.rel = "noopener noreferrer";
      socialLink.textContent = social.name;
      footerLayout.socialLinks.appendChild(socialLink);
    });
  }
};

const renderFeaturedLitters = (litters) => {
  const featuredLittersGrid = document.getElementById("featuredLittersGrid");
  if (!featuredLittersGrid) {
    return;
  }

  if (litters.length === 0) {
    featuredLittersGrid.innerHTML = "";
    setDynamicState(
      "featuredLittersState",
      "No featured litters are available right now.",
    );
    return;
  }

  setDynamicState("featuredLittersState");
  featuredLittersGrid.innerHTML = litters
    .slice(0, 3)
    .map(
      (litter) => `
      <article class="card litter-card">
        <div class="litter-card-media">
          <img class="litter-card-image" src="${escapeHtml(litter.image)}" alt="${escapeHtml(litter.imageAlt)}" loading="lazy" decoding="async" />
        </div>
        <p class="tag ${escapeHtml(litter.statusClass)}">${escapeHtml(litter.status)}</p>
        <h3>${escapeHtml(litter.name)}</h3>
        <p>${escapeHtml(litter.summary)}</p>
        <button class="btn btn-secondary litter-details-btn" type="button" data-litter="${escapeHtml(litter.id)}">${escapeHtml(litter.ctaLabel)}</button>
      </article>
      `,
    )
    .join("");
};

const renderCurrentLitters = (litters) => {
  const currentLittersGrid = document.getElementById("currentLittersGrid");
  if (!currentLittersGrid) {
    return;
  }

  if (litters.length === 0) {
    currentLittersGrid.innerHTML = "";
    setDynamicState(
      "currentLittersState",
      "No current litters available right now.",
    );
    return;
  }

  setDynamicState("currentLittersState");
  currentLittersGrid.innerHTML = litters
    .map(
      (litter) => `
      <article class="card litter-card">
        <div class="litter-card-media">
          <img class="litter-card-image" src="${escapeHtml(litter.image)}" alt="${escapeHtml(litter.imageAlt)}" loading="lazy" decoding="async" />
        </div>
        <p class="tag ${escapeHtml(litter.statusClass)}">${escapeHtml(litter.status)}</p>
        <h3>${escapeHtml(litter.name)}</h3>
        <p>${escapeHtml(litter.summary)}</p>
        <button class="btn btn-secondary litter-details-btn" type="button" data-litter="${escapeHtml(litter.id)}">${escapeHtml(litter.ctaLabel)}</button>
      </article>
      `,
    )
    .join("");
};

const renderGalleryItems = (galleryItems) => {
  const galleryGrid = document.getElementById("galleryGrid");
  if (!galleryGrid) {
    return;
  }

  if (galleryItems.length === 0) {
    galleryGrid.innerHTML = "";
    setDynamicState("galleryState", "Gallery content is not available yet.");
    return;
  }

  setDynamicState("galleryState");
  galleryGrid.innerHTML = galleryItems
    .map((item) => {
      if (item.type === "video") {
        return `
          <button class="gallery-item gallery-item-video" data-type="video" data-caption="${escapeHtml(item.caption)}" data-video-url="${escapeHtml(item.videoUrl)}">
            <img src="${escapeHtml(item.src)}" alt="${escapeHtml(item.alt)}" loading="lazy" decoding="async" />
            <span class="video-chip">${escapeHtml(item.chipLabel)}</span>
          </button>
        `;
      }

      return `
        <button class="gallery-item" data-caption="${escapeHtml(item.caption)}">
          <img src="${escapeHtml(item.src)}" alt="${escapeHtml(item.alt)}" loading="lazy" decoding="async" />
        </button>
      `;
    })
    .join("");
};

const renderPricingCards = (pricingCards) => {
  const priceGrid = document.getElementById("priceGrid");
  if (!priceGrid || !Array.isArray(pricingCards) || pricingCards.length === 0) {
    return;
  }

  priceGrid.innerHTML = pricingCards
    .filter(
      (card) =>
        card &&
        typeof card.title === "string" &&
        typeof card.priceRange === "string" &&
        typeof card.description === "string",
    )
    .map(
      (card) => `
        <article class="price-card">
          <h3>${escapeHtml(card.title)}</h3>
          <p class="price-value">${escapeHtml(card.priceRange)}</p>
          <p>${escapeHtml(card.description)}</p>
        </article>
      `,
    )
    .join("");
};

const buildLitterDetailsMap = (litters) => {
  const mapped = {};
  litters.forEach((litter) => {
    const detailEntries = Array.isArray(litter.details) ? litter.details : [];
    mapped[litter.id] = {
      title: litter.name,
      contactName: litter.contactName || litter.name,
      image: litter.image,
      imageAlt: litter.imageAlt,
      details: detailEntries.map((entry) => [entry.label, entry.value]),
    };
  });
  return mapped;
};

const getLitterImagePreviewModalElements = () => {
  let imagePreviewModal = document.getElementById("litterImagePreviewModal");
  if (!imagePreviewModal) {
    imagePreviewModal = document.createElement("dialog");
    imagePreviewModal.id = "litterImagePreviewModal";
    imagePreviewModal.className = "litter-image-preview-modal";
    imagePreviewModal.innerHTML = `
      <div class="litter-image-preview-modal-media">
        <button
          class="close-litter-image-preview-modal"
          type="button"
          aria-label="Close litter image preview"
        >&times;</button>
        <img class="litter-image-preview-modal-image" alt="" />
      </div>
    `;
    document.body.appendChild(imagePreviewModal);
  }

  if (!(imagePreviewModal instanceof HTMLDialogElement)) {
    return null;
  }

  const previewImage = imagePreviewModal.querySelector(
    ".litter-image-preview-modal-image",
  );
  const closeButton = imagePreviewModal.querySelector(
    ".close-litter-image-preview-modal",
  );

  if (
    !(previewImage instanceof HTMLImageElement) ||
    !(closeButton instanceof HTMLButtonElement)
  ) {
    return null;
  }

  return {
    imagePreviewModal,
    previewImage,
    closeButton,
  };
};

const initializeLitterImagePreviewModal = () => {
  const hasLitterGrid =
    document.getElementById("currentLittersGrid") ||
    document.getElementById("featuredLittersGrid");
  if (!hasLitterGrid) {
    return;
  }

  const previewModalElements = getLitterImagePreviewModalElements();
  if (!previewModalElements) {
    return;
  }

  const { imagePreviewModal, previewImage, closeButton } = previewModalElements;

  document.addEventListener("click", (event) => {
    const target = event.target;
    if (
      !(target instanceof HTMLImageElement) ||
      !target.classList.contains("litter-card-image")
    ) {
      return;
    }

    const isLitterGridImage = target.closest("#currentLittersGrid, #featuredLittersGrid");
    if (!isLitterGridImage) {
      return;
    }

    previewImage.src = target.currentSrc || target.src;
    previewImage.alt = target.alt;
    imagePreviewModal.showModal();
  });

  closeButton.addEventListener("click", () => {
    imagePreviewModal.close();
  });

  imagePreviewModal.addEventListener("click", (event) => {
    const rect = imagePreviewModal.getBoundingClientRect();
    if (
      event.clientX < rect.left ||
      event.clientX > rect.right ||
      event.clientY < rect.top ||
      event.clientY > rect.bottom
    ) {
      imagePreviewModal.close();
    }
  });
};

const initializeLitterModal = () => {
  if (
    !litterModal ||
    !litterModalTitle ||
    !litterModalImage ||
    !litterModalList ||
    !litterModalContactLink
  ) {
    return;
  }

  document.addEventListener("click", (event) => {
    const target = event.target;
    if (
      !(target instanceof Element) ||
      !target.matches(".litter-details-btn")
    ) {
      return;
    }

    const litterKey = target.getAttribute("data-litter");
    const selectedLitter = litterKey ? litterDetailsById[litterKey] : null;
    if (!selectedLitter) {
      return;
    }

    litterModalTitle.textContent = selectedLitter.title;
    litterModalImage.src = selectedLitter.image;
    litterModalImage.alt = selectedLitter.imageAlt;
    litterModalList.innerHTML = "";
    selectedLitter.details.forEach(([label, value]) => {
      const row = document.createElement("li");
      row.innerHTML = `<strong>${escapeHtml(label)}:</strong> ${escapeHtml(value)}`;
      litterModalList.appendChild(row);
    });
    litterModalContactLink.href = `contact.html?litter=${encodeURIComponent(selectedLitter.contactName)}`;
    litterModal.showModal();
  });

  document
    .querySelector(".close-litter-modal")
    ?.addEventListener("click", () => {
      litterModal.close();
    });

  litterModal.addEventListener("click", (event) => {
    const rect = litterModal.getBoundingClientRect();
    if (
      event.clientX < rect.left ||
      event.clientX > rect.right ||
      event.clientY < rect.top ||
      event.clientY > rect.bottom
    ) {
      litterModal.close();
    }
  });
};

const initializeInterestButtons = () => {
  document.addEventListener("click", (event) => {
    const target = event.target;
    if (!(target instanceof Element) || !target.matches(".card-btn")) {
      return;
    }

    const litter = target.getAttribute("data-litter");
    if (formStatus) {
      formStatus.textContent = `Great choice - tell us more about your interest in ${litter}.`;
      document
        .getElementById("contact")
        ?.scrollIntoView({ behavior: "smooth" });
      return;
    }
    window.location.href = `contact.html?litter=${encodeURIComponent(litter || "")}`;
  });
};

const initializeContactForm = () => {
  if (!contactForm || !formStatus) {
    return;
  }

  const params = new URLSearchParams(window.location.search);
  const litterInterest = params.get("litter");
  if (litterInterest) {
    formStatus.textContent = `Thanks for your interest in ${litterInterest}. Please complete the form below.`;
    const defaultMessage = `Hi, I am interested in ${litterInterest}. Please share more details.`;
    if (contactForm.message && !contactForm.message.value.trim()) {
      contactForm.message.value = defaultMessage;
    }
  }

  contactForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const formData = {
      name: contactForm.name.value,
      email: contactForm.email.value,
      message: contactForm.message.value,
    };

    try {
      formStatus.textContent = "Preparing your message...";

      const response = await fetch("/api/contact/whatsapp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });

      if (!response.ok) {
        const error = await response.json();
        formStatus.textContent = `Error: ${error.error || "Failed to prepare message"}`;
        return;
      }

      const data = await response.json();

      // Open WhatsApp with the pre-filled message
      if (data.whatsappUrl) {
        window.open(data.whatsappUrl, "_blank");
        formStatus.textContent = "WhatsApp opened! Send the prepared message.";
        contactForm.reset();

        // Reset message after a few seconds
        setTimeout(() => {
          formStatus.textContent = "";
        }, 5000);
      }
    } catch (err) {
      formStatus.textContent =
        "Error: Could not send message. Please try again.";
      console.error("Contact form error:", err);
    }
  });
};

const initializeLightbox = () => {
  if (!lightbox || !lightboxImage || !lightboxCaption) {
    return;
  }

  const galleryItems = Array.from(document.querySelectorAll(".gallery-item"));
  const previousButton = document.querySelector(".lightbox-prev");
  const nextButton = document.querySelector(".lightbox-next");
  let activeIndex = 0;

  const updateLightboxView = (index) => {
    const totalItems = galleryItems.length;
    if (!totalItems) {
      return;
    }

    activeIndex = (index + totalItems) % totalItems;
    const activeItem = galleryItems[activeIndex];
    const activeImage = activeItem.querySelector("img");
    if (!activeImage) {
      return;
    }

    lightboxImage.src = activeImage.src;
    lightboxImage.alt = activeImage.alt;
    lightboxCaption.textContent = activeItem.getAttribute("data-caption") || "";

    const isVideo = activeItem.getAttribute("data-type") === "video";
    const videoUrl = activeItem.getAttribute("data-video-url");
    if (lightboxAction) {
      if (isVideo && videoUrl) {
        lightboxAction.href = videoUrl;
        lightboxAction.style.display = "inline-flex";
      } else {
        lightboxAction.style.display = "none";
      }
    }
  };

  galleryItems.forEach((item, index) => {
    item.addEventListener("click", () => {
      activeIndex = index;
      updateLightboxView(activeIndex);
      lightbox.showModal();
    });
  });

  previousButton?.addEventListener("click", () =>
    updateLightboxView(activeIndex - 1),
  );
  nextButton?.addEventListener("click", () =>
    updateLightboxView(activeIndex + 1),
  );
  document
    .querySelector(".close-lightbox")
    ?.addEventListener("click", () => lightbox.close());

  lightbox.addEventListener("click", (event) => {
    const rect = lightbox.getBoundingClientRect();
    if (
      event.clientX < rect.left ||
      event.clientX > rect.right ||
      event.clientY < rect.top ||
      event.clientY > rect.bottom
    ) {
      lightbox.close();
    }
  });

  document.addEventListener("keydown", (event) => {
    if (!lightbox.open) {
      return;
    }

    if (event.key === "ArrowLeft") {
      updateLightboxView(activeIndex - 1);
    }
    if (event.key === "ArrowRight") {
      updateLightboxView(activeIndex + 1);
    }
  });

  if (lightboxAction) {
    lightboxAction.style.display = "none";
  }
};

const initializePricingCards = async () => {
  const priceGrid = document.getElementById("priceGrid");
  if (!priceGrid) {
    return;
  }

  try {
    const response = await fetch("/api/pricing", { cache: "no-store" });
    if (!response.ok) {
      throw new Error(`Pricing request failed with status ${response.status}`);
    }

    const pricingCards = await response.json();
    renderPricingCards(pricingCards);
  } catch (error) {
    console.warn(
      "Pricing API unavailable. Keeping static pricing cards.",
      error,
    );
  }
};

if (year) {
  year.textContent = "2020";
}

if (menuToggle && siteNav) {
  menuToggle.addEventListener("click", () => {
    const isOpen = siteNav.classList.toggle("open");
    menuToggle.setAttribute("aria-expanded", String(isOpen));
  });

  siteNav.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", () => {
      siteNav.classList.remove("open");
      menuToggle.setAttribute("aria-expanded", "false");
    });
  });
}

const initializeSite = async () => {
  setDynamicState("featuredLittersState", "Loading latest litter updates...");
  setDynamicState(
    "currentLittersState",
    "Loading current litter availability...",
  );
  setDynamicState("galleryState", "Loading gallery...");

  const contentModel = await loadContentModel();
  const normalizedLitters = contentModel.currentLitters.length
    ? contentModel.currentLitters
    : DEFAULT_CONTENT_MODEL.currentLitters;
  const normalizedGallery = contentModel.galleryItems.length
    ? contentModel.galleryItems
    : DEFAULT_CONTENT_MODEL.galleryItems;
  const normalizedSettings =
    contentModel.siteSettings || DEFAULT_CONTENT_MODEL.siteSettings;

  litterDetailsById = buildLitterDetailsMap(normalizedLitters);
  applySiteSettings(normalizedSettings);
  renderFeaturedLitters(
    normalizedLitters.filter((litter) => litter.featuredHome),
  );
  renderCurrentLitters(normalizedLitters);
  renderGalleryItems(normalizedGallery);
  await initializePricingCards();

  initializeLitterModal();
  initializeLitterImagePreviewModal();
  initializeInterestButtons();
  initializeContactForm();
  initializeLightbox();
};

initializeSite();
