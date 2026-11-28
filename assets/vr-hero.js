/*
  Veyrani hero slideshow (sections/vr-hero.liquid).
  - Crossfades between slides; the next slide's photo is prepared shortly after
    the current one shows, so slides never appear half-loaded.
  - Auto-advance pauses while the text or bars are hovered or focused, when the tab is hidden, while a
    slide is selected in the theme editor, and with the pause button.
  - Progress bars jump to a slide; swipe on touch screens; arrow keys when focused.
*/
if (!customElements.get('vr-hero')) {
  customElements.define(
    'vr-hero',
    class VrHero extends HTMLElement {
      connectedCallback() {
        this.slides = [...this.querySelectorAll('.vr-hero__slide')];
        this.bars = [...this.querySelectorAll('[data-go]')];
        this.index = 0;
        if (this.slides.length < 2) return this.playVideos();

        const speed = parseFloat(getComputedStyle(this).getPropertyValue('--hero-speed'));
        this.speed = (speed || 6) * 1000;
        this.autoplay = this.hasAttribute('data-autoplay');
        this.reasons = new Set();
        this.running = false;

        this.bars.forEach((bar) => bar.addEventListener('click', () => this.go(Number(bar.dataset.go))));

        this.pauseButton = this.querySelector('[data-pause]');
        if (this.pauseButton) this.pauseButton.addEventListener('click', () => this.toggleUserPause());

        // The hero fills the screen, so only hovering the text, buttons or bars pauses it.
        if (window.matchMedia('(hover: hover)').matches) {
          this.querySelectorAll('.vr-hero__content, .vr-hero__nav').forEach((area) => {
            area.addEventListener('mouseenter', () => this.pause('hover'));
            area.addEventListener('mouseleave', () => this.resume('hover'));
          });
        }
        this.addEventListener('focusin', () => this.pause('focus'));
        this.addEventListener('focusout', (event) => {
          if (!this.contains(event.relatedTarget)) this.resume('focus');
        });
        this.onVisibility = () => (document.hidden ? this.pause('hidden') : this.resume('hidden'));
        document.addEventListener('visibilitychange', this.onVisibility);

        this.addEventListener('keydown', (event) => {
          if (event.key === 'ArrowRight') this.go(this.index + 1);
          if (event.key === 'ArrowLeft') this.go(this.index - 1);
        });

        // Swipe on touch screens
        this.addEventListener('pointerdown', (event) => {
          if (event.pointerType === 'mouse') return;
          this.startX = event.clientX;
          this.startY = event.clientY;
        });
        this.addEventListener('pointerup', (event) => {
          if (event.pointerType === 'mouse' || this.startX == null) return;
          const dx = event.clientX - this.startX;
          const dy = event.clientY - this.startY;
          this.startX = null;
          if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) this.go(this.index + (dx < 0 ? 1 : -1));
        });

        // Theme editor: show the selected slide and hold it there
        this.onBlockSelect = (event) => {
          if (!this.contains(event.target)) return;
          const slide = event.target.closest('.vr-hero__slide');
          if (!slide) return;
          this.pause('editor');
          this.go(Number(slide.dataset.index));
        };
        this.onBlockDeselect = (event) => {
          if (this.contains(event.target)) this.resume('editor');
        };
        document.addEventListener('shopify:block:select', this.onBlockSelect);
        document.addEventListener('shopify:block:deselect', this.onBlockDeselect);

        this.playVideos();
        this.restartTimer();
        this.prepareSoon();
      }

      disconnectedCallback() {
        clearTimeout(this.timer);
        clearTimeout(this.prepareTimer);
        document.removeEventListener('visibilitychange', this.onVisibility);
        document.removeEventListener('shopify:block:select', this.onBlockSelect);
        document.removeEventListener('shopify:block:deselect', this.onBlockDeselect);
      }

      wrap(i) {
        const n = this.slides.length;
        return ((i % n) + n) % n;
      }

      // Lay out the next slide (invisible) so its photo downloads before it is needed.
      prepareSoon() {
        clearTimeout(this.prepareTimer);
        this.prepareTimer = setTimeout(() => {
          const next = this.slides[this.wrap(this.index + 1)];
          if (!next.classList.contains('is-active')) next.classList.add('is-next');
        }, 1500);
      }

      async go(target) {
        const i = this.wrap(target);
        if (i === this.index || this.busy) return;
        this.busy = true;

        const current = this.slides[this.index];
        const next = this.slides[i];
        next.classList.add('is-next');
        const img = next.querySelector('img');
        if (img) {
          img.loading = 'eager';
          try {
            await Promise.race([img.decode(), new Promise((resolve) => setTimeout(resolve, 2000))]);
          } catch (e) {}
        }
        next.getBoundingClientRect(); // start the fade from the hidden state

        this.slides.forEach((slide) => slide !== next && slide !== current && slide.classList.remove('is-next'));
        current.classList.remove('is-active');
        current.classList.add('is-leaving');
        current.setAttribute('aria-hidden', 'true');
        current.inert = true;
        next.classList.remove('is-next');
        next.classList.add('is-active');
        next.removeAttribute('aria-hidden');
        next.inert = false;
        clearTimeout(this.leaveTimer);
        this.leaveTimer = setTimeout(() => current.classList.remove('is-leaving'), 950);

        this.index = i;
        this.busy = false;
        this.updateBars();
        this.playVideos();
        this.restartTimer();
        this.prepareSoon();
      }

      updateBars() {
        this.bars.forEach((bar, k) => {
          bar.classList.toggle('is-done', k < this.index);
          bar.classList.remove('is-current');
          bar.removeAttribute('aria-current');
        });
        const bar = this.bars[this.index];
        if (!bar) return;
        bar.getBoundingClientRect(); // restart the fill animation
        bar.classList.add('is-current');
        bar.setAttribute('aria-current', 'true');
      }

      playVideos() {
        this.slides.forEach((slide, k) => {
          const video = slide.querySelector('video');
          if (!video) return;
          if (k === this.index) {
            video.preload = 'auto';
            const play = video.play();
            if (play) play.catch(() => {});
          } else {
            video.pause();
          }
        });
      }

      // ---- Timer that can pause and resume where it left off ----
      restartTimer() {
        clearTimeout(this.timer);
        this.running = false;
        this.remaining = this.speed;
        this.runTimer();
      }

      runTimer() {
        if (!this.autoplay || this.reasons.size > 0) return;
        this.running = true;
        this.startedAt = performance.now();
        this.timer = setTimeout(() => {
          this.running = false;
          this.go(this.index + 1);
        }, this.remaining);
      }

      pause(reason) {
        if (!this.reasons) return;
        const wasRunning = this.reasons.size === 0;
        this.reasons.add(reason);
        if (!wasRunning) return;
        this.classList.add('is-paused');
        if (this.running) {
          clearTimeout(this.timer);
          this.running = false;
          this.remaining = Math.max(0, this.remaining - (performance.now() - this.startedAt));
        }
      }

      resume(reason) {
        if (!this.reasons || !this.reasons.delete(reason) || this.reasons.size > 0) return;
        this.classList.remove('is-paused');
        this.runTimer();
      }

      toggleUserPause() {
        const paused = this.classList.toggle('is-user-paused');
        if (paused) this.pause('user');
        else this.resume('user');
        const label = paused ? this.pauseButton.dataset.labelPlay : this.pauseButton.dataset.labelPause;
        this.pauseButton.setAttribute('aria-label', label);
      }
    }
  );
}
