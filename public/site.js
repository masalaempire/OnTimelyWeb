(() => {
  "use strict";

  const menu = document.querySelector(".menu");
  const header = document.querySelector(".site-header");
  const mobile = matchMedia("(max-width: 820px)");
  menu.hidden = false;
  function setMenu(open) {
    menu.setAttribute("aria-expanded", String(open));
  }
  menu.addEventListener("click", () => setMenu(menu.getAttribute("aria-expanded") !== "true"));
  document.addEventListener("click", (event) => {
    if (!menu.contains(event.target)) setMenu(false);
  });
  header.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && menu.getAttribute("aria-expanded") === "true") {
      setMenu(false);
      menu.focus();
    }
  });
  header.addEventListener("focusout", (event) => {
    if (!header.contains(event.relatedTarget)) setMenu(false);
  });
  mobile.addEventListener("change", () => setMenu(false));

  // Expand the instructions before the browser follows the link to the FAQ.
  const install = document.getElementById("install");
  document.querySelector('a[href="#install"]').addEventListener("click", () => {
    install.open = true;
  });
  if (location.hash === "#install") install.open = true;

  const tablist = document.querySelector('[role="tablist"]');
  const tabs = Array.from(tablist.querySelectorAll('[role="tab"]'));
  const screens = document.querySelector(".screens");
  let selected = 0;
  tablist.hidden = false;
  function selectTab(index) {
    selected = (index + tabs.length) % tabs.length;
    tabs.forEach((tab, i) => {
      const active = i === selected;
      tab.setAttribute("aria-selected", String(active));
      tab.tabIndex = active ? 0 : -1;
      document.getElementById(tab.getAttribute("aria-controls")).hidden = !active;
    });
  }
  tabs.forEach((tab, i) => tab.addEventListener("click", () => selectTab(i)));
  tablist.addEventListener("keydown", (event) => {
    const positions = { ArrowLeft: selected - 1, ArrowRight: selected + 1, Home: 0, End: tabs.length - 1 };
    if (!Object.hasOwn(positions, event.key)) return;
    event.preventDefault();
    selectTab(positions[event.key]);
    tabs[selected].focus({ preventScroll: true });
  });

  // Preserve ordinary taps on screenshot links and vertical page scrolling.
  let start;
  screens.addEventListener("touchstart", (event) => {
    start = event.touches.length === 1 ? event.touches[0] : null;
  }, { passive: true });
  screens.addEventListener("touchend", (event) => {
    if (!start) return;
    const end = event.changedTouches[0];
    const dx = end.clientX - start.clientX;
    const dy = end.clientY - start.clientY;
    start = null;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      if (event.cancelable) event.preventDefault();
      selectTab(selected + (dx < 0 ? 1 : -1));
    }
  }, { passive: false });
  screens.addEventListener("touchcancel", () => { start = null; });

  // Match the app's latest safe start calculation for a 6 PM deadline.
  const example = document.querySelector(".example");
  const duration = document.getElementById("duration");
  const buffer = document.getElementById("buffer");
  function updatePlan() {
    const minutes = 6 * 60 - Number(duration.value) - Number(buffer.value);
    const hour = Math.floor(minutes / 60);
    const minute = String(minutes % 60).padStart(2, "0");
    example.querySelector("output").value = `${hour}:${minute} PM`;
    example.querySelector(".hour").style.transform = `rotate(${minutes / 2}deg)`;
    example.querySelector(".minute").style.transform = `rotate(${minutes * 6}deg)`;
  }
  example.addEventListener("input", updatePlan);
  updatePlan();

  if ("IntersectionObserver" in window && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("visible");
          observer.unobserve(entry.target);
        }
      });
    });
    document.querySelectorAll(".feature, .example").forEach((item) => observer.observe(item));
  }

  // The stable release download works even if this optional metadata request fails.
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 6000);
  fetch("https://api.github.com/repos/masalaempire/OnTimely/releases/latest", {
    signal: controller.signal, headers: { Accept: "application/vnd.github+json" }
  }).then((response) => {
    if (!response.ok) throw new Error("Release metadata unavailable");
    return response.json();
  }).then((release) => {
    const asset = Array.isArray(release.assets) && release.assets.find((item) =>
      item.name === "OnTimely.dmg" &&
      typeof item.browser_download_url === "string" &&
      item.browser_download_url.startsWith("https://github.com/masalaempire/OnTimely/releases/download/")
    );
    if (!asset || typeof release.tag_name !== "string" || !/^v?\d[\w.\-+]*$/.test(release.tag_name)) {
      throw new Error("Release metadata incomplete");
    }
    document.querySelectorAll("[data-release]").forEach((label) => {
      label.textContent = "v" + release.tag_name.replace(/^v/, "");
    });
  }).catch(() => {
    document.querySelectorAll("[data-release]").forEach((label) => { label.textContent = "Latest on GitHub"; });
  }).finally(() => clearTimeout(timeout));
})();
