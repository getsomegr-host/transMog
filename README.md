# GetsomeAI Website

## Overview

**GetsomeAI** is a static marketing website that promotes a philosophy of building long‑term *digital equity*. The site encourages designers and developers to create AI‑powered digital products (templates, UI kits, etc.) and host them on their own infrastructure rather than relying on third‑party marketplaces.

The website consists of four main pages:
- `index.html` – Landing page that explains the **Three Pillars** of the philosophy.
- `guides.html` – Interactive guide/e‑book for creators.
- `tools.html` – Recommended tools and resources.
- `blog.html` – Blog with articles related to digital equity.

## Technologies

- **HTML** – Core structure of each page.
- **CSS** – Single `css/style.css` file with modern CSS custom properties for theming and responsive design.
- **JavaScript** – `js/main.js` provides interactivity such as:
  - Domain search integration with a GoDaddy reseller account.
  - Multi‑page e‑book reader.
  - Email‑gate modal to unlock premium content.
  - Dynamic construction of GoDaddy reseller URLs.

No build system or framework is required; the site is served as static files.

## Development

Run a simple local web server to preview the site:
```bash
python3 -m http.server 8000  # then open http://localhost:8000
```

All assets are version‑controlled with Git. The repository is initialized and linked to the remote:
```bash
git init
git add .
git commit -m "Initial commit – set up site structure"
git remote add origin https://github.com/getsomegr/transMog.git
```

## Deployment



---

*This README was generated automatically. Feel free to edit it to add more details, screenshots, or contribution guidelines.*
# transMog
