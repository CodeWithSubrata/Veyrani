/*
  Veyrani product cards, "Go to cart" mode (Theme settings > Product cards > After add to cart).
  After a card adds a product, the cart refreshes quietly (product-form.js) and every card for that
  product swaps its button for a "Go to cart" link. Cards already know on page load whether their
  product is in the cart (Liquid); this keeps them right when the cart changes later.
*/
(() => {
  window.vrCardStay = true;

  // Mark the cards of the products in the cart; un-mark the rest.
  const sync = (productIds) => {
    const inCart = new Set(productIds.map(String));
    document.querySelectorAll('[data-vr-pid]').forEach((cta) => {
      cta.toggleAttribute('data-vr-in-cart', inCart.has(cta.dataset.vrPid));
    });
  };

  // Screen readers: say that it worked, since the drawer no longer opens.
  let status;
  const announce = (text) => {
    if (!status) {
      status = document.createElement('p');
      status.className = 'visually-hidden';
      status.setAttribute('role', 'status');
      document.body.appendChild(status);
    }
    status.textContent = '';
    setTimeout(() => (status.textContent = text), 50);
  };

  document.addEventListener('vr:card-added', ({ detail }) => {
    const id = String(detail.productId);
    const ctas = document.querySelectorAll(`[data-vr-pid="${id}"]`);
    const card = detail.card;
    const keepFocus =
      card && (card.contains(document.activeElement) || document.activeElement.closest('quick-add-modal'));
    ctas.forEach((cta) => cta.setAttribute('data-vr-in-cart', ''));
    // The button they pressed is now hidden: move focus to the Go to cart link in its place
    // (after the options window, if any, has closed).
    if (keepFocus) {
      setTimeout(() => {
        const go = card.querySelector('.vr-card__go');
        if (go) go.focus({ preventScroll: true });
      });
    }
    announce(window.vrCardAdded || 'Added to cart');

    // Small bump on the cart counts so the change is noticed.
    document.documentElement.classList.remove('vr-cart-bump');
    void document.documentElement.offsetWidth;
    document.documentElement.classList.add('vr-cart-bump');
    setTimeout(() => document.documentElement.classList.remove('vr-cart-bump'), 900);
  });

  // Go to cart opens the slide-out cart (already up to date) instead of loading the cart page.
  // The link still points to the cart page, as a fallback.
  document.addEventListener('click', (event) => {
    const link = event.target.closest('.vr-card__go');
    if (!link || event.ctrlKey || event.metaKey || event.shiftKey || event.button !== 0) return;
    const drawer = document.querySelector('cart-drawer');
    if (!drawer || typeof drawer.open !== 'function') return;
    event.preventDefault();
    drawer.open(link);
  });

  // Something was removed or changed in the cart drawer.
  const watchCart = () => {
    if (typeof subscribe !== 'function' || typeof PUB_SUB_EVENTS === 'undefined') return;
    subscribe(PUB_SUB_EVENTS.cartUpdate, (event) => {
      if (event.source !== 'cart-items' || !event.cartData || !event.cartData.items) return;
      sync(event.cartData.items.map((item) => item.product_id));
    });
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', watchCart);
  else watchCart();

  // Coming back with the browser's back button can show an old copy of the page.
  window.addEventListener('pageshow', (event) => {
    if (!event.persisted) return;
    fetch(`${(window.routes && window.routes.cart_url) || '/cart'}.js`)
      .then((response) => response.json())
      .then((cart) => sync(cart.items.map((item) => item.product_id)))
      .catch(() => {});
  });
})();
