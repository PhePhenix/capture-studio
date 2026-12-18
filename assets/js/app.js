const data = window.CAPTURE_DATA;
const categoryName = (id) => data.categories.find((category) => category.id === id)?.name || id;

async function applySiteConfig() {
  try {
    const response = await fetch(`site-config.json?v=${Date.now()}`);
    if (!response.ok) return;
    const config = await response.json();

    document.title = `${config.siteName || "Capture Studio"} — Photographe`;
    document.querySelectorAll(".nav__brand").forEach((brand) => {
      const label = brand.querySelector("span:last-child");
      if (label) label.textContent = config.siteName || "Capture Studio";
    });
    const eyebrow = document.querySelector(".hero .eyebrow");
    if (eyebrow) eyebrow.textContent = config.heroEyebrow || eyebrow.textContent;
    const tagline = document.querySelector(".hero__tagline");
    if (tagline) tagline.textContent = config.heroTagline || tagline.textContent;

    const about = document.querySelector(".about__content");
    if (about && config.aboutTitle) about.querySelector("h2").textContent = config.aboutTitle;
    if (about && config.aboutText) about.querySelectorAll("p")[1].textContent = config.aboutText;
    if (about && config.aboutTextSecond) about.querySelectorAll("p")[2].textContent = config.aboutTextSecond;

    const contact = document.querySelector(".contact__grid > div");
    if (contact && config.contactTitle) contact.querySelector("h2").textContent = config.contactTitle;
    if (contact && config.contactText) contact.querySelector("p:not(.eyebrow)").textContent = config.contactText;

    const instagram = document.querySelector("#instagram-link");
    if (instagram) {
      if (config.instagram) {
        instagram.href = config.instagram;
        instagram.target = "_blank";
        instagram.rel = "noopener noreferrer";
        instagram.classList.remove("hidden");
      } else {
        instagram.href = "#";
        instagram.classList.add("hidden");
      }
    }
    let socialContainer = document.querySelector(".contact__socials");
    if (socialContainer) {
      let tiktok = document.querySelector("#tiktok-link");
      if (!tiktok) {
        tiktok = document.createElement("a");
        tiktok.id = "tiktok-link";
        tiktok.textContent = "TikTok ↗";
        socialContainer.appendChild(tiktok);
      }
      tiktok.href = config.tiktok || "#";
      tiktok.classList.toggle("hidden", !config.tiktok);

      const discord = document.querySelector("#discord-link");
      if (discord) {
        if (config.discord) {
          discord.href = config.discord;
          discord.target = "_blank";
          discord.rel = "noopener noreferrer";
          discord.classList.remove("hidden");
        } else {
          discord.href = "#";
          discord.classList.add("hidden");
        }
      }
    }

    const email = config.email || "";
    if (email) {
      contactForm.dataset.email = email;
    }
  } catch (error) {
    console.warn("Configuration du site indisponible", error);
  }
}

const contactForm = document.querySelector("#contact-form");
applySiteConfig();

const specialtiesGrid = document.querySelector("#specialties-grid");
if (specialtiesGrid) {
  specialtiesGrid.innerHTML = data.categories.map((category) => `
    <article class="specialty">
      <img src="${category.image}" alt="${category.name}" loading="lazy">
      <div class="specialty__text"><h3>${category.name}</h3><p>${category.description}</p></div>
    </article>`).join("");
}

const gallery = document.querySelector("#gallery");
const filters = document.querySelector("#filters");
let visiblePhotos = [...data.photos];
let activeIndex = 0;

if (filters) {
  filters.innerHTML = [`<button class="filter active" data-filter="all">Toutes</button>`,
    ...data.categories.map((category) => `<button class="filter" data-filter="${category.id}">${category.name}</button>`)
  ].join("");
  filters.addEventListener("click", (event) => {
    const button = event.target.closest(".filter");
    if (!button) return;
    document.querySelectorAll(".filter").forEach((item) => item.classList.remove("active"));
    button.classList.add("active");
    const filter = button.dataset.filter;
    visiblePhotos = filter === "all" ? [...data.photos] : data.photos.filter((photo) => photo.category === filter);
    renderGallery();
  });
}

function renderGallery() {
  if (!gallery) return;
  if (visiblePhotos.length === 0) {
    gallery.innerHTML = '<p class="gallery-empty">Pas de photos pour le moment</p>';
    return;
  }
  gallery.innerHTML = visiblePhotos.map((photo, index) => `
    <button class="photo-card" type="button" data-index="${index}" aria-label="Afficher ${photo.title}">
      <img src="${photo.src}" alt="${photo.title}" loading="lazy">
      <span class="photo-card__caption"><span>${categoryName(photo.category)} · ${photo.series}</span><strong>${photo.title}</strong></span>
    </button>`).join("");
}
renderGallery();

const lightbox = document.querySelector("#lightbox");
if (lightbox) {
  const image = document.querySelector("#lightbox-image");
  const caption = document.querySelector("#lightbox-caption");
  const showPhoto = (index) => {
    activeIndex = (index + visiblePhotos.length) % visiblePhotos.length;
    const photo = visiblePhotos[activeIndex];
    image.src = photo.src;
    image.alt = photo.title;
    caption.textContent = `${photo.title} — ${categoryName(photo.category)}`;
  };
  gallery?.addEventListener("click", (event) => {
    const card = event.target.closest(".photo-card");
    if (!card) return;
    showPhoto(Number(card.dataset.index));
    lightbox.showModal();
  });
  document.querySelector(".lightbox__close")?.addEventListener("click", () => lightbox.close());
  document.querySelector(".lightbox__nav--prev")?.addEventListener("click", () => showPhoto(activeIndex - 1));
  document.querySelector(".lightbox__nav--next")?.addEventListener("click", () => showPhoto(activeIndex + 1));
  lightbox.addEventListener("click", (event) => { if (event.target === lightbox) lightbox.close(); });
  document.addEventListener("keydown", (event) => {
    if (!lightbox.open) return;
    if (event.key === "ArrowLeft") showPhoto(activeIndex - 1);
    if (event.key === "ArrowRight") showPhoto(activeIndex + 1);
  });
}

const toggle = document.querySelector(".nav__toggle");
const navLinks = document.querySelector("#nav-links");
toggle?.addEventListener("click", () => {
  const open = navLinks.classList.toggle("open");
  toggle.setAttribute("aria-expanded", String(open));
});
navLinks?.querySelectorAll("a").forEach((link) => link.addEventListener("click", () => {
  navLinks.classList.remove("open");
  toggle?.setAttribute("aria-expanded", "false");
}));

contactForm?.addEventListener("submit", (event) => {
  event.preventDefault();
  const form = new FormData(contactForm);
  const subject = encodeURIComponent(`Demande — ${form.get("type")}`);
  const body = encodeURIComponent(`Nom : ${form.get("name")}\nE-mail : ${form.get("email")}\nPrestation : ${form.get("type")}\nDate : ${form.get("date") || "Non précisée"}\n\n${form.get("message")}`);
  const email = contactForm.dataset.email || "";
  document.querySelector("#form-status").textContent = email ? "Votre demande est prête à être envoyée." : "Veuillez renseigner une adresse e-mail dans l’administration.";
  if (email) window.location.href = `mailto:${email}?subject=${subject}&body=${body}`;
});
document.querySelector("#year").textContent = new Date().getFullYear();
