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
        this.prev.addEventListener('click', () => this.slide(-1));
        this.next.addEventListener('click', () => this.slide(1));

        // Thin progress bar under the row: shows there is more and where the shopper is.
        this.progress = this.querySelector('.vr-rail__progress');
        if (!this.progress) {
          this.progress = document.createElement('div');
          this.progress.className = 'vr-rail__progress';
          this.progress.setAttribute('aria-hidden', 'true');
          this.progress.innerHTML = '<span class="vr-rail__progress-bar"></span>';
          this.track.after(this.progress);
        }
        this.progressBar = this.progress.firstElementChild;
        if ('ResizeObserver' in window) new ResizeObserver(() => this.updateArrows()).observe(this.track);
        // Check the arrows at most once per frame while scrolling (keeps swiping smooth).
        this.track.addEventListener(
          'scroll',
          () => {
            if (this.arrowFrame) return;
            this.arrowFrame = requestAnimationFrame(() => {
              this.arrowFrame = null;
              this.updateArrows();
              if (this.preloading) this.preloadAhead();
            });
          },
          { passive: true }
        );
        // The shopper takes over (swipe, wheel): stop the arrow animation.
        const stop = () => this.stopSlide();
        this.track.addEventListener('pointerdown', stop, { passive: true });
        this.track.addEventListener('wheel', stop, { passive: true });
        this.preloadWhenNear();
        if (this.hasAttribute('data-recent')) this.loadRecent();
        else this.updateArrows();
      }

      /*
        Arrow buttons: slide one page of cards with our own eased animation.
        The browser's smooth scrolling is skipped on devices set to reduce motion
        (e.g. Windows with animations off), which made the cards jump.
      */
      slide(dir) {
        const track = this.track;
        const first = track.firstElementChild;
        if (!first) return;
        const gap = parseFloat(getComputedStyle(track).columnGap) || 0;
        const step = first.getBoundingClientRect().width + gap;
        if (!step) return;
        const perPage = Math.max(1, Math.floor((track.clientWidth + gap) / step));
        const max = track.scrollWidth - track.clientWidth;
        const current = Math.round(track.scrollLeft / step);
        const target = Math.max(0, Math.min(max, (current + dir * perPage) * step));
        this.animateTo(target);
      }

      animateTo(target) {
        const track = this.track;
        this.stopSlide();
        const start = track.scrollLeft;
        const distance = target - start;
        if (Math.abs(distance) < 1) return;
        const duration = Math.min(700, 380 + Math.abs(distance) * 0.2);
        const ease = (x) => 1 - Math.pow(1 - x, 3);
        const began = performance.now();
        // Snapping would fight the animation, so pause it until the slide ends.
        track.style.scrollSnapType = 'none';
        const tick = (now) => {
          const progress = Math.min(1, (now - began) / duration);
          track.scrollLeft = start + distance * ease(progress);
          if (progress < 1) {
            this.frame = requestAnimationFrame(tick);
          } else {
            this.frame = null;
            track.style.scrollSnapType = '';
            this.updateArrows();
          }
        };
        this.frame = requestAnimationFrame(tick);
      }

      /*
        Photos further along the row are lazy and only started downloading as they were
        swiped into view, so they popped in mid-swipe. Keep the next 2 cards beyond the
        visible ones loaded, but only once the page itself has finished loading (so the first
        screen always comes first) and the row is close to the screen. As the shopper swipes,
        the next 2 keep loading ahead. Photos nobody gets near are never downloaded.
      */
      preloadWhenNear() {
        if (!('IntersectionObserver' in window)) return;
        const start = () => {
          const observer = new IntersectionObserver(
            (entries) => {
              if (!entries.some((entry) => entry.isIntersecting)) return;
              observer.disconnect();
              this.preloading = true;
              this.preloadAhead();
            },
            { rootMargin: '300px 0px' }
          );
          observer.observe(this);
        };
        const afterLoad = () =>
          'requestIdleCallback' in window ? requestIdleCallback(start, { timeout: 2000 }) : setTimeout(start, 300);
        if (document.readyState === 'complete') afterLoad();
        else window.addEventListener('load', afterLoad, { once: true });
      }

      preloadAhead(extra = 2) {
        const track = this.track;
        const items = [...track.children];
        if (!items.length) return;
        const first = items[0];
        const gap = parseFloat(getComputedStyle(track).columnGap) || 0;
        const step = first.getBoundingClientRect().width + gap;
        if (!step) return;
        const lastVisible = Math.ceil((track.scrollLeft + track.clientWidth) / step) - 1;
        items.slice(0, lastVisible + 1 + extra).forEach((item) => {
          const img = item.querySelector('img[loading="lazy"]');
          if (img) img.loading = 'eager';
        });
      }

      stopSlide() {
        if (!this.frame) return;
        cancelAnimationFrame(this.frame);
        this.frame = null;
        this.track.style.scrollSnapType = '';
      }

      updateArrows() {
        const max = this.track.scrollWidth - this.track.clientWidth - 2;
        this.prev.disabled = this.track.scrollLeft <= 2;
        this.next.disabled = this.track.scrollLeft >= max;
        this.classList.toggle('vr-rail--static', max <= 0);

        // Progress bar: its length is the share of the row on screen, and it slides along with the row.
        if (this.progressBar && this.track.scrollWidth > 0) {
          const shown = Math.min(1, this.track.clientWidth / this.track.scrollWidth);
          const scrolled = max > 0 ? Math.min(1, this.track.scrollLeft / (this.track.scrollWidth - this.track.clientWidth)) : 0;
          this.progressBar.style.width = `${shown * 100}%`;
          this.progressBar.style.transform = `translateX(${scrolled * (1 / shown - 1) * 100}%)`;
        }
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
