/**
 * HHS Batch 18 home-page memories carousel.
 * Reuses existing local gallery image assets; no Firebase data is changed.
 */
const slider = document.getElementById("memorySlider");
if (slider) {
  const slides = [...slider.querySelectorAll(".memory-slide")];
  const dots = [...document.querySelectorAll(".memory-dot")];
  const previous = document.getElementById("memoryPrev");
  const next = document.getElementById("memoryNext");
  const fallback = document.getElementById("memoryFallback");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let current = 0;
  let timer = null;
  let failedImages = 0;

  const showSlide = (index) => {
    current = (index + slides.length) % slides.length;
    slides.forEach((slide, i) => {
      slide.classList.toggle("is-active", i === current);
      slide.setAttribute("aria-hidden", String(i !== current));
    });
    dots.forEach((dot, i) => {
      dot.classList.toggle("is-active", i === current);
      if (i === current) dot.setAttribute("aria-current", "true");
      else dot.removeAttribute("aria-current");
    });
  };
  const stopAutoplay = () => { if (timer) clearInterval(timer); timer = null; };
  const startAutoplay = () => {
    stopAutoplay();
    if (reducedMotion.matches || document.hidden || slides.length < 2) return;
    timer = setInterval(() => showSlide(current + 1), 5500);
  };

  slides.forEach((slide) => {
    const img = slide.querySelector("img");
    img?.addEventListener("error", () => {
      failedImages++;
      slide.classList.add("image-failed");
      if (failedImages === slides.length && fallback) fallback.hidden = false;
    }, { once: true });
  });
  previous?.addEventListener("click", () => { showSlide(current - 1); startAutoplay(); });
  next?.addEventListener("click", () => { showSlide(current + 1); startAutoplay(); });
  dots.forEach((dot, i) => dot.addEventListener("click", () => { showSlide(i); startAutoplay(); }));
  slider.addEventListener("mouseenter", stopAutoplay);
  slider.addEventListener("mouseleave", startAutoplay);
  slider.addEventListener("focusin", stopAutoplay);
  slider.addEventListener("focusout", startAutoplay);
  document.addEventListener("visibilitychange", startAutoplay);
  reducedMotion.addEventListener?.("change", startAutoplay);
  showSlide(0);
  startAutoplay();
}
