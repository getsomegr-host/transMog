# Project: AssetEquity Website

This project is a static marketing website for "AssetEquity".

## Project Overview

The website promotes a business philosophy centered around building long-term "digital equity". It encourages users to design AI-powered digital products (like templates, UI kits, etc.) and host them on their own infrastructure rather than relying on third-party marketplaces.

The site funnels users towards purchasing domain names and hosting plans through a GoDaddy reseller account.

**Key Pages:**
- `index.html`: The main landing page outlining the "Three Pillars" of the philosophy.
- `guides.html`: An interactive guide/e-book.
- `tools.html`: Likely a page for recommended tools.
- `blog.html`: A blog with articles related to the business.

## Technologies Used

- **HTML:** The core content and structure.
- **CSS:** A single `css/style.css` file contains all styling. It uses modern CSS features like custom properties for theming and a responsive design.
- **JavaScript:** A single `js/main.js` file provides interactivity. It is written in plain JavaScript without any external libraries or frameworks.

## Key Functionality (from `js/main.js`)

- **Domain Search:** A form that redirects users to a GoDaddy reseller domain search page.
- **E-Book Reader:** An interactive, multi-page component to read a guide directly on the site.
- **Email Gate:** A modal that appears to capture user emails to "unlock" premium content.
- **Reseller Links:** The JavaScript dynamically constructs GoDaddy reseller URLs using a configuration object at the top of the file.

## Building and Running

This is a static website. There is no build process. To run the project locally, you can use any simple web server.

For example, using Python's built-in server:
```bash
python3 -m http.server
```
Then, open `http://localhost:8000` in your browser.

## Development Conventions

- **Configuration:** Key settings, like the GoDaddy reseller ID and product paths, are stored in the `CONFIG` object in `js/main.js`.
- **Styling:** The visual theme (colors, fonts, etc.) is defined using CSS custom properties (variables) in the `:root` of `css/style.css`.
- **Interactivity:** All client-side logic is contained within `js/main.js`. The script is organized into separate functions for each piece of functionality (`initDomainSearch`, `initEbookReader`, etc.).
- **Deployment:** The presence of the `gcloudcli` directory suggests that the Google Cloud CLI might be used for deploying the website, likely to a service like Google Cloud Storage for static website hosting.
