/*
  Veyrani wishlist — saves product handles in this browser (localStorage).
  No app needed. Any element with [data-wishlist-handle] toggles that product;
  any element with [data-wishlist-count] shows how many are saved.
  Other code can listen for the "wishlist:change" event on document.
*/
(() => {
  if (window.VRWishlist) return;

  const KEY = 'vr-wishlist';
  const MAX = 100;

  const read = () => {
    try {
      const list = JSON.parse(localStorage.getItem(KEY));
      return Array.isArray(list) ? list : [];
    } catch (e) {
      return [];
    }
  };

  const sync = () => {
    const list = read();
    document.querySelectorAll('[data-wishlist-handle]').forEach((button) => {
      const active = list.includes(button.dataset.wishlistHandle);
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-pressed', active ? 'true' : 'false');
      const label = active ? button.dataset.labelRemove : button.dataset.labelAdd;
      if (label) button.setAttribute('aria-label', label);
    });
    document.querySelectorAll('[data-wishlist-count]').forEach((badge) => {
      badge.textContent = list.length;
      if (badge.dataset.last === undefined) badge.dataset.last = list.length;
      badge.hidden = list.length === 0;
    });
  };

  const write = (list) => {
    try {
      localStorage.setItem(KEY, JSON.stringify(list.slice(0, MAX)));
    } catch (e) {
      /* storage blocked (private mode) — the hearts still toggle for this page view */
    }
    sync();
    document.dispatchEvent(new CustomEvent('wishlist:change', { detail: { items: read() } }));
  };

  // Small message at the bottom of the screen ("Saved to your wishlist").
  let toastEl;
  let toastTimer;
  const toast = (message) => {
    if (!toastEl) {
      toastEl = document.createElement("div");
      toastEl.className = "vr-toast";
      toastEl.setAttribute("role", "status");
      toastEl.setAttribute("aria-live", "polite");
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = message;
    toastEl.classList.add("is-visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove("is-visible"), 2400);
  };

  const text = (key, fallback) => (window.VRText && window.VRText[key]) || fallback;

  const toggle = (handle) => {
    const list = read();
    const saved = list.includes(handle);
    write(saved ? list.filter((h) => h !== handle) : [handle, ...list]);
    toast(saved ? text("removed", "Removed from your wishlist") : text("saved", "Saved to your wishlist"));
  };

  const remove = (handle) => {
    write(read().filter((h) => h !== handle));
    toast(text("removed", "Removed from your wishlist"));
  };

  document.addEventListener('click', (event) => {
    const button = event.target.closest('[data-wishlist-handle]');
    if (!button) return;
    event.preventDefault();
    event.stopPropagation();
    toggle(button.dataset.wishlistHandle);
  });

  // Keep tabs in sync, and re-mark hearts when sections are re-rendered (filters, pagination, theme editor).
  window.addEventListener('storage', (event) => {
    if (event.key === KEY) sync();
  });

  let queued = false;
  new MutationObserver(() => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      sync();
    });
  }).observe(document.documentElement, { childList: true, subtree: true });

  window.VRWishlist = { read, write, toggle, remove, sync, toast };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', sync);
  } else {
    sync();
  }
})();
