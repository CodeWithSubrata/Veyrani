# Veyrani

A premium, fast Shopify theme for a saree store. Every part is editable in the theme editor (Customize), and speed comes first: no apps, no extra libraries, and nothing loads until it is needed.

## Features

**Header and navigation**
- Transparent homepage header that turns solid on scroll, and shrinks as you scroll
- Mega menu with image tiles and hover-open dropdowns
- Fading, rotating announcement bar
- Light line icons with hover tooltips
- Phone layout options, a phone bottom bar (Home, Shop, Wishlist, Cart, Account) and a richer phone menu with WhatsApp
- Smooth phone menu and cart drawer, with a soft fade when the shopper prefers reduced motion

**Cart**
- Slide-out cart with a free-shipping progress bar

**Search panel**
- Opens from the header with a smooth fade
- Before typing: quick searches, colour swatches, fabrics, trending sarees and the shopper's recently viewed sarees
- While typing: live results with discount, fabric and a wishlist heart
- No results: suggestions and an optional "Ask us on WhatsApp" button pre-filled with the search

**Wishlist ("Your Trunk")**
- Heart on product cards and product pages, saved in the browser (no app or account needed)
- Wishlist page with list and grid views, a summary panel, "Add all to bag" and WhatsApp sharing
- Recently viewed and "Sarees you might like" rows

**Reusable building blocks**
- Product row section: from a collection or the shopper's recently viewed products
- Shared heading settings: size, alignment and SEO tag (H1 to H6, div, span, p)
- Colors group on each section: colour scheme, or custom Icon, Text, Background, Gradient, Highlight and button colours

**Speed**
- Main product photo shows at once and downloads first
- Hover photos are not downloaded on phones
- Search panel content loads only when it is opened

## Working on the theme

Requires [Shopify CLI](https://shopify.dev/docs/themes/tools/cli).

```bash
shopify theme dev --store your-store.myshopify.com    # local preview with live reload
shopify theme check                                   # lint
shopify theme push --unpublished                      # upload as a new, unpublished theme
```

## Where things are

| Area | Files |
| --- | --- |
| Shared styles | `assets/veyrani-base.css` |
| Header, menu, announcement bar | `sections/header.liquid`, `sections/announcement-bar.liquid` |
| Cart drawer | `assets/component-vr-cart-drawer.css` |
| Search panel | `sections/search-panel*.liquid`, `snippets/search-panel-product.liquid`, `assets/search-panel.js`, `assets/component-search-panel.css` |
| Wishlist | `sections/main-wishlist.liquid`, `sections/wishlist-card.liquid`, `snippets/wishlist-button.liquid`, `assets/wishlist.js`, `assets/section-wishlist.css` |
| Product row | `sections/vr-product-rail.liquid`, `sections/recent-card.liquid`, `assets/product-rail.js`, `assets/section-product-rail.css` |
| Shared snippets | `snippets/vr-heading.liquid`, `snippets/vr-custom-colors.liquid` |

## Credits

Veyrani is built on [Dawn](https://github.com/Shopify/dawn) 16.2.0 by Shopify, used under its licence. See [LICENSE.md](LICENSE.md).
