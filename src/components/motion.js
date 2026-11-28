// One visibility policy for CSS loops, the LED display, and the OLED title.
const STORAGE_KEY = "portfolio.motion";

export function isMotionPaused() {
  return document.documentElement?.dataset.motionPaused === "true";
}

export function initMotion() {
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const regions = new Map();
  let userPaused = false;
  try {
    userPaused = localStorage.getItem(STORAGE_KEY) === "paused";
  } catch {
    // Private mode: start running unless OS prefers reduced motion.
  }

  const effectivePaused = () => userPaused || reduced.matches;
  const syncRoot = () => {
    if (userPaused) document.documentElement.dataset.motionPaused = "true";
    else delete document.documentElement.dataset.motionPaused;
  };
  syncRoot();

  const update = (element, state) => {
    const running = state.visible && !document.hidden && !effectivePaused();
    element.dataset.motionRunning = String(running);
    state.onChange?.(running, effectivePaused());
  };
  const observer =
    "IntersectionObserver" in window
      ? new IntersectionObserver(
          (entries) => {
            for (const entry of entries) {
              const state = regions.get(entry.target);
              state.visible = entry.isIntersecting;
              update(entry.target, state);
            }
          },
          { threshold: 0.01 },
        )
      : null;
  const refresh = () => {
    syncRoot();
    regions.forEach((state, element) => update(element, state));
    window.dispatchEvent(new Event("portfolio:motion"));
  };
  document.addEventListener("visibilitychange", refresh);
  reduced.addEventListener("change", refresh);

  const register = (element, onChange) => {
    if (!element) return;
    element.classList.add("motion-region");
    const state = { visible: !observer, onChange };
    regions.set(element, state);
    update(element, state);
    observer?.observe(element);
  };
  const setPaused = (paused) => {
    userPaused = Boolean(paused);
    try {
      localStorage.setItem(STORAGE_KEY, userPaused ? "paused" : "running");
    } catch {
      // Not saved; fine.
    }
    refresh();
    return userPaused;
  };

  document
    .querySelectorAll(
      ".field-art-card, .certificate-art, #panda-mascot, #boot-screen",
    )
    .forEach((element) => register(element));

  return {
    register,
    setPaused,
    isPaused: () => effectivePaused(),
    isUserPaused: () => userPaused,
  };
}
