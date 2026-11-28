/*
  Veyrani product row (sections/vr-product-rail.liquid).
  Swipeable row with arrow buttons. Rows marked data-recent are filled from the
  "Recently viewed" list that product pages save in this browser (localStorage "vr-recent").
*/
if (!customElements.get('vr-rail')) {
  customElements.define(
    'vr-rail',
    class extends HTMLElement {
      connectedCallback() {
        this.track = this.querySelector('[data-rail-track]');
        this.prev = this.querySelector('[data-rail-prev]');
        this.next = this.querySelector('[data-rail-next]');
        const page = (dir) => this.track.scrollBy({ left: dir * this.track.clientWidth * 0.9, behavior: 'smooth' });
        this.prev.addEventListener('click', () => page(-1));
        this.next.addEventListener('click', () => page(1));
        this.track.addEventListener('scroll', () => this.updateArrows(), { passive: true });
        if (this.hasAttribute('data-recent')) this.loadRecent();
        else this.updateArrows();
      }

      updateArrows() {
        const max = this.track.scrollWidth - this.track.clientWidth - 2;
        this.prev.disabled = this.track.scrollLeft <= 2;
        this.next.disabled = this.track.scrollLeft >= max;
        this.classList.toggle('vr-rail--static', max <= 0);
      }

      async loadRecent() {
        const KEY = 'vr-recent';
        let handles = [];
        try {
          handles = JSON.parse(localStorage.getItem(KEY)) || [];
        } catch (e) {}
        // On a product page, don't list the product the shopper is looking at.
        const current = this.dataset.exclude;
        if (current) handles = handles.filter((h) => h !== current);
        handles = handles.slice(0, Number(this.dataset.limit) || 8);
        if (!handles.length) return this.updateArrows();

        const root = (window.Shopify && Shopify.routes && Shopify.routes.root) || '/';
        const cards = await Promise.all(
          handles.map((h) =>
            fetch(`${root}products/${encodeURIComponent(h)}?section_id=recent-card`)
              .then((res) => (res.ok ? res.text() : null))
              .then((html) =>
                html ? new DOMParser().parseFromString(html, 'text/html').querySelector('[data-recent-item]') : null
              )
              .catch(() => null)
          )
        );

        // Forget products that were deleted or unpublished.
        const missing = handles.filter((h, i) => !cards[i]);
        if (missing.length) {
          try {
            const all = JSON.parse(localStorage.getItem(KEY)) || [];
            localStorage.setItem(KEY, JSON.stringify(all.filter((h) => !missing.includes(h))));
          } catch (e) {}
        }

        const found = cards.filter(Boolean);
        if (!found.length) return this.updateArrows();
        found.forEach((li) => li.classList.add('vr-rail__item'));
        this.track.replaceChildren(...found);
        // Theme editor: real history replaces the preview outline cards and label.
        this.classList.remove('vr-rail--editor-preview');
        const notice = this.querySelector('[data-rail-editor-notice]');
        if (notice) notice.remove();
        this.hidden = false;
        requestAnimationFrame(() => this.updateArrows());
      }
    }
  );
}
