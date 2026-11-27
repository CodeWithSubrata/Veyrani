/*
  Veyrani search panel.
  - Any element with [data-search-panel-open] opens it.
  - Typing fetches live results from Shopify's predictive search, rendered by
    sections/search-panel-results.liquid. Results are cached per query.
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
        this.cache = new Map();
        this.controller = null;
        this.timer = null;

        this.onDocClick = (event) => {
          const trigger = event.target.closest('[data-search-panel-open]');
          if (!trigger) return;
          event.preventDefault();
          this.open(trigger);
        };
        document.addEventListener('click', this.onDocClick);

        this.querySelector('[data-sp-close]').addEventListener('click', () => this.close());

        // Clicking the dimmed backdrop closes the panel.
        this.dialog.addEventListener('click', (event) => {
          if (event.target === this.dialog) this.close();
        });

        // Escape key: let the dialog close itself, then tidy up.
        this.dialog.addEventListener('cancel', () => this.afterClose());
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
        if (!this.dialog.open) this.dialog.showModal();
        document.documentElement.classList.add('vr-sp-open');
        this.input.focus();
        this.input.select();
      }

      close() {
        if (this.dialog.open) this.dialog.close();
        this.afterClose();
      }

      afterClose() {
        if (!document.documentElement.classList.contains('vr-sp-open')) return;
        document.documentElement.classList.remove('vr-sp-open');
        if (this.trigger) this.trigger.focus({ preventScroll: true });
      }

      async search() {
        const query = this.input.value.trim();
        if (!query) {
          this.showIdle();
          return;
        }

        if (this.cache.has(query)) {
          this.showResults(this.cache.get(query));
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
          if (this.input.value.trim() === query) this.showResults(markup);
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

      showResults(markup) {
        if (!markup) return this.showIdle();
        this.results.innerHTML = markup;
        this.results.hidden = false;
        this.idle.hidden = true;
      }
    }
  );
}
