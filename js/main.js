/**
 * Anti-Quick-Rich Niche Funnel Site - Core Scripts
 */

// Reseller configuration - GoDaddy Reseller store
const CONFIG = {
  resellerStoreUrl: 'https://www.secureserver.net/?plid=600330', // GoDaddy Reseller storefront
  cpanelHostingPath: 'products/cpanel',
  wordpressHostingPath: 'products/wordpress',
  domainSearchPath: 'products/domain-registration'
};

document.addEventListener('DOMContentLoaded', () => {
  initDomainSearch();
  initEbookReader();
  initEmailGate();
  initMobileMenu();
  initScrollReveal();
  updateDynamicLinks();
});

/**
 * Helper to construct GoDaddy Reseller links with the correct plid
 */
function getStoreUrl(path) {
  const base = CONFIG.resellerStoreUrl;
  const plidMatch = base.match(/plid=(\d+)/);
  const plid = plidMatch ? plidMatch[1] : '';
  
  if (base.includes('secureserver.net') && plid) {
    return `https://www.secureserver.net/${path}?plid=${plid}`;
  }
  return `${base}/${path}`;
}

/**
 * Helper to build custom storefront redirects with query params
 */
function buildDestinationUrl(path, queryParams = {}) {
  let url = getStoreUrl(path);
  const queryString = Object.keys(queryParams)
    .map(key => `${encodeURIComponent(key)}=${encodeURIComponent(queryParams[key])}`)
    .join('&');
    
  if (queryString) {
    url += (url.includes('?') ? '&' : '?') + queryString;
  }
  return url;
}

/**
 * Configure GoDaddy Reseller storefront redirects for page buttons
 */
function updateDynamicLinks() {
  const cpanelBtn = document.getElementById('cpanel-cta');
  const wpBtn = document.getElementById('wp-cta');
  
  if (cpanelBtn) {
    cpanelBtn.href = getStoreUrl(CONFIG.cpanelHostingPath);
  }
  if (wpBtn) {
    wpBtn.href = getStoreUrl(CONFIG.wordpressHostingPath);
  }
}

/**
 * Handle Domain Search submissions
 */
function initDomainSearch() {
  const searchForms = document.querySelectorAll('#domain-search-form');

  searchForms.forEach(searchForm => {
    const searchInput = searchForm.querySelector('#domain-search-input');
    if (!searchInput) return;

    searchForm.addEventListener('submit', (e) => {
      e.preventDefault();
      
      let query = searchInput.value.trim();
      if (!query) return;

      // Clean up domain queries (remove spaces, strip http/https)
      query = query.replace(/\s+/g, '');
      query = query.replace(/^(https?:\/\/)?(www\.)?/, '');

      // Redirect directly to GoDaddy Reseller domain search results page
      const destinationUrl = buildDestinationUrl(CONFIG.domainSearchPath, { domainToCheck: query });
      
      const submitBtn = searchForm.querySelector('button[type="submit"]');
      if (submitBtn) {
        submitBtn.innerHTML = 'Searching...';
        submitBtn.disabled = true;
      }
      
      window.location.href = destinationUrl;
    });
  });
}

/**
 * Handle Interactive E-Book reading navigation & preview gating
 */
function initEbookReader() {
  const pages = document.querySelectorAll('.book-page');
  const prevBtn = document.getElementById('book-prev');
  const nextBtn = document.getElementById('book-next');
  const progressText = document.getElementById('book-progress');
  
  if (!pages.length || !prevBtn || !nextBtn || !progressText) return;

  let currentPageIndex = 0;

  function updateReader() {
    pages.forEach((page, idx) => {
      if (idx === currentPageIndex) {
        page.classList.add('active');
      } else {
        page.classList.remove('active');
      }
    });

    prevBtn.disabled = currentPageIndex === 0;
    nextBtn.disabled = currentPageIndex === pages.length - 1;
    progressText.textContent = `Page ${currentPageIndex + 1} of ${pages.length}`;
  }

  prevBtn.addEventListener('click', () => {
    if (currentPageIndex > 0) {
      currentPageIndex--;
      updateReader();
    }
  });

  nextBtn.addEventListener('click', () => {
    // Lead Capture Gate on landing page: allow reading first 2 pages, gate the rest
    const isUnlocked = localStorage.getItem('guides_unlocked') === 'true';
    
    // Check if this is the homepage reader (4 pages total)
    const isHomepageReader = pages.length === 4;
    
    if (isHomepageReader && currentPageIndex === 1 && !isUnlocked) {
      // Trigger modal overlay instead of proceeding
      openModal();
      return;
    }

    if (currentPageIndex < pages.length - 1) {
      currentPageIndex++;
      updateReader();
    }
  });

  // Initialize display
  updateReader();
}

/**
 * Email Gating Logic & Form Handling
 */
function initEmailGate() {
  const modal = document.getElementById('email-gate-modal');
  const closeBtn = document.getElementById('modal-close-btn');
  const form = document.getElementById('email-gate-form');
  const overlayLock = document.getElementById('guides-locked-overlay');
  const overlayForm = document.getElementById('guides-unlock-form');

  // Helper to unlock across the site
  function unlockGuides() {
    localStorage.setItem('guides_unlocked', 'true');
    
    // Hide modal if open
    if (modal) {
      modal.classList.remove('open');
    }
    
    // Hide lock overlay in guides page
    if (overlayLock) {
      overlayLock.style.display = 'none';
    }
    
    // Auto-advance homepage reader if it exists
    const nextBtn = document.getElementById('book-next');
    if (nextBtn && !nextBtn.disabled) {
      nextBtn.click();
    }
  }

  // Handle Home Modal Close
  if (closeBtn && modal) {
    closeBtn.addEventListener('click', () => {
      modal.classList.remove('open');
    });
    
    // Close modal if clicking outside
    modal.addEventListener('click', (e) => {
      if (e.target === modal) {
        modal.classList.remove('open');
      }
    });
  }

  // Handle Home Modal Form Submit
  if (form) {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = document.getElementById('modal-name').value;
      const email = document.getElementById('modal-email').value;
      
      console.log(`Unlocked guide for: ${name} (${email})`);
      unlockGuides();
    });
  }

  // Handle Dedicated Guides Page Lock Check
  if (overlayLock) {
    const isUnlocked = localStorage.getItem('guides_unlocked') === 'true';
    if (!isUnlocked) {
      overlayLock.style.display = 'flex';
    } else {
      overlayLock.style.display = 'none';
    }
  }

  // Handle Dedicated Guides Page Unlock Submit
  if (overlayForm) {
    overlayForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = document.getElementById('guides-name').value;
      const email = document.getElementById('guides-email').value;
      
      console.log(`Unlocked guides page for: ${name} (${email})`);
      unlockGuides();
    });
  }
}

/**
 * Open the modal wrapper
 */
function openModal() {
  const modal = document.getElementById('email-gate-modal');
  if (modal) {
    modal.classList.add('open');
  }
}

/**
 * Simple Hamburg Menu toggler for mobile navigation
 */
function initMobileMenu() {
  const hamburger = document.getElementById('hamburger-btn');
  const navLinks = document.getElementById('nav-links-menu');

  if (!hamburger || !navLinks) return;

  hamburger.addEventListener('click', () => {
    const isVisible = navLinks.style.display === 'flex';
    navLinks.style.display = isVisible ? 'none' : 'flex';
    if (!isVisible) {
      navLinks.style.flexDirection = 'column';
      navLinks.style.position = 'absolute';
      navLinks.style.top = '80px';
      navLinks.style.left = '0';
      navLinks.style.width = '100%';
      navLinks.style.background = 'rgba(8, 9, 12, 0.95)';
      navLinks.style.padding = '20px';
      navLinks.style.borderBottom = '1px solid var(--border-subtle)';
    }
  });

  // Re-adjust displays if window size increases
  window.addEventListener('resize', () => {
    if (window.innerWidth > 768) {
      navLinks.style.display = 'flex';
      navLinks.style.flexDirection = 'row';
      navLinks.style.position = 'static';
      navLinks.style.padding = '0';
      navLinks.style.background = 'none';
      navLinks.style.borderBottom = 'none';
    } else {
      navLinks.style.display = 'none';
    }
  });
}

/**
 * Scroll Animations using Intersection Observer API
 */
function initScrollReveal() {
  const animatedElements = document.querySelectorAll('.card, .hero-title, .hero-subtitle, .hero-ctas, .section-header');
  
  const observerOptions = {
    threshold: 0.1,
    rootMargin: '0px 0px -50px 0px'
  };

  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.style.opacity = '1';
        entry.target.style.transform = 'translateY(0)';
        observer.unobserve(entry.target);
      }
    });
  }, observerOptions);

  animatedElements.forEach(el => {
    // Initial styles set dynamically to support progressive enhancement (no-JS fallback)
    el.style.opacity = '0';
    el.style.transform = 'translateY(20px)';
    el.style.transition = 'opacity 0.6s cubic-bezier(0.16, 1, 0.3, 1), transform 0.6s cubic-bezier(0.16, 1, 0.3, 1)';
    observer.observe(el);
  });
}
