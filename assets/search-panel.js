/*
  Veyrani search panel.
  - Any element with [data-search-panel-open] opens it.
  - Typing fetches live results from Shopify's predictive search, rendered by
    sections/search-panel-results.liquid. Results are cached per query.
  - With no results, the quick searches and WhatsApp button from
    <template data-sp-none-extra> are added under the message.
  - On first open, the "Recently viewed" row is filled from the products this
    browser has viewed (localStorage "vr-recent"), via sections/search-panel-card.liquid.
*/
if (!customElements.get('vr-search-panel')) {
  customElements.define(
    'vr-search-panel',
    class VrSearchPanel extends HTMLElement {
      connectedCallback() {
        this.dialog = this.querySelector('dialog');
        this.input = this.querySelector('[data-sp-input]');
        this.idle = this.querySelector('[data-sp-idle]');
        this.results = this.querySelector('[data-sp-results]');
        this.noneExtra = this.querySelector('[data-sp-none-extra]');
        this.cache = new Map();
        this.controller = null;
        this.timer = null;
        this.recentLoaded = false;

        this.onDocClick = (event) => {
          const trigger = event.target.closest('[data-search-panel-open]');
          if (!trigger) return;
          event.preventDefault();
          this.open(trigger);
        };
        document.addEventListener('click', this.onDocClick);

        this.querySelector('[data-sp-close]').addEventListener('click', () => this.close());

        // "Clear" empties the box and goes back to the starting view.
        const clear = this.querySelector('[data-sp-clear]');
        if (clear) {
          clear.addEventListener('click', () => {
            clearTimeout(this.timer);
            this.input.value = '';
            this.showIdle();
            this.input.focus();
          });
        }

        // Clicking the dimmed backdrop closes the panel.
        this.dialog.addEventListener('click', (event) => {
          if (event.target === this.dialog) this.close();
        });

        // Escape key: close with the fade-out instead of the browser's instant close.
        this.dialog.addEventListener('cancel', (event) => {
          event.preventDefault();
          this.close();
        });
        this.dialog.addEventListener('close', () => this.afterClose());

        this.input.addEventListener('input', () => {
          clearTimeout(this.timer);
          this.timer = setTimeout(() => this.search(), 220);
        });
      }

      disconnectedCallback() {
        document.removeEventListener('click', this.onDocClick);
      }

      open(trigger) {
        this.trigger = trigger;
        // Reopened while the close fade is still running: stop closing.
        if (this.closing) this.finishClose(false);
        if (!this.dialog.open) this.dialog.showModal();
        document.documentElement.classList.add('vr-sp-open');
        this.input.focus();
        this.input.select();
        this.syncHearts();
        if (!this.recentLoaded) this.loadRecent();
      }

      // Plays the fade-out (.is-closing in component-search-panel.css), then closes the dialog.
      close() {
        if (!this.dialog.open) return this.afterClose();
        if (this.closing) return;
        this.closing = true;
        this.dialog.classList.add('is-closing');
        const done = (event) => {
          if (event && event.target !== this.dialog) return;
          this.finishClose(true);
        };
        this.onCloseEnd = done;
        this.dialog.addEventListener('animationend', done);
        // Fallback if no animation runs (e.g. animations switched off).
        this.closeTimer = setTimeout(done, 350);
      }

      finishClose(closeDialog) {
        clearTimeout(this.closeTimer);
        if (this.onCloseEnd) this.dialog.removeEventListener('animationend', this.onCloseEnd);
        this.onCloseEnd = null;
        this.closing = false;
        this.dialog.classList.remove('is-closing');
        if (closeDialog && this.dialog.open) this.dialog.close();
        if (closeDialog) this.afterClose();
      }

      afterClose() {
        if (!document.documentElement.classList.contains('vr-sp-open')) return;
        document.documentElement.classList.remove('vr-sp-open');
        if (this.trigger) this.trigger.focus({ preventScroll: true });
      }

      syncHearts() {
        if (window.VRWishlist) window.VRWishlist.sync();
      }

      async loadRecent() {
        this.recentLoaded = true;
        const group = this.querySelector('[data-sp-recent]');
        const list = this.querySelector('[data-sp-recent-list]');
        if (!group || !list) return;

        let handles = [];
        try {
          handles = JSON.parse(localStorage.getItem('vr-recent')) || [];
        } catch (e) {}
        // On a product page, skip the product the shopper is looking at.
        const current = location.pathname.match(/\/products\/([^/?#]+)/);
        if (current) handles = handles.filter((h) => h !== decodeURIComponent(current[1]));
        handles = handles.slice(0, Number(this.dataset.recentLimit) || 4);
        if (!handles.length) return;

        const root = (window.Shopify && Shopify.routes && Shopify.routes.root) || '/';
        const items = await Promise.all(
          handles.map((h) =>
            fetch(`${root}products/${encodeURIComponent(h)}?section_id=search-panel-card`)
              .then((res) => (res.ok ? res.text() : null))
              .then((html) =>
                html ? new DOMParser().parseFromString(html, 'text/html').querySelector('[data-sp-recent-item] .vr-sp__p') : null
              )
              .catch(() => null)
          )
        );
        const found = items.filter(Boolean);
        if (!found.length) return;
        list.replaceChildren(...found);
        group.hidden = false;
        this.syncHearts();
      }

      async search() {
        const query = this.input.value.trim();
        if (!query) {
          this.showIdle();
          return;
        }

        if (this.cache.has(query)) {
          this.showResults(this.cache.get(query), query);
          return;
        }

        if (this.controller) this.controller.abort();
        this.controller = new AbortController();
        this.setAttribute('loading', '');

        const root = (window.Shopify && Shopify.routes && Shopify.routes.root) || '/';
        const params = new URLSearchParams({
          q: query,
          'resources[type]': 'product,query,collection',
          'resources[limit]': '8',
          'resources[limit_scope]': 'each',
          section_id: 'search-panel-results',
        });

        try {
          const response = await fetch(`${root}search/suggest?${params}`, { signal: this.controller.signal });
          if (!response.ok) throw new Error(response.status);
          const text = await response.text();
          const html = new DOMParser().parseFromString(text, 'text/html').querySelector('.vr-sp__live');
          const markup = html ? html.outerHTML : '';
          this.cache.set(query, markup);
          // Ignore answers that arrive after the shopper changed the query.
          if (this.input.value.trim() === query) this.showResults(markup, query);
        } catch (error) {
          if (error.name !== 'AbortError') this.showIdle();
        } finally {
          this.removeAttribute('loading');
        }
      }

      showIdle() {
        this.results.hidden = true;
        this.results.innerHTML = '';
        this.idle.hidden = false;
      }

      showResults(markup, query) {
        if (!markup) return this.showIdle();
        this.results.innerHTML = markup;

        const none = this.results.querySelector('[data-sp-none]');
        if (none && this.noneExtra) {
          none.append(this.noneExtra.content.cloneNode(true));
          const wa = none.querySelector('[data-sp-wa]');
          if (wa && wa.dataset.message) {
            const text = wa.dataset.message.split('[terms]').join(query);
            wa.href = `${wa.href.split('?')[0]}?text=${encodeURIComponent(text)}`;
          }
        }

        this.results.hidden = false;
        this.idle.hidden = true;
        this.syncHearts();
      }
    }
  );
}
