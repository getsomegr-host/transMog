/**
 * GetSomeAI - Membership & Authentication System
 * Client-side demo auth using localStorage (no backend required)
 * Handles: signup, login, logout, profiles, session persistence
 */
const Auth = {
  currentUser: null,

  init() {
    this.loadSession();
    this.updateUI();
    this.bindEvents();
  },

  // --- Storage helpers ---
  getUsers() {
    try {
      return JSON.parse(localStorage.getItem('ae_users') || '{}');
    } catch (e) {
      return {};
    }
  },

  saveUsers(users) {
    localStorage.setItem('ae_users', JSON.stringify(users));
  },

  loadSession() {
    const sessionEmail = localStorage.getItem('ae_session');
    if (sessionEmail) {
      const users = this.getUsers();
      this.currentUser = users[sessionEmail] || null;
      if (!this.currentUser) localStorage.removeItem('ae_session');
    }
  },

  // --- Public API ---
  isLoggedIn() {
    return !!this.currentUser;
  },

  signup(name, email, password) {
    const users = this.getUsers();
    if (users[email]) {
      this.toast('An account with this email already exists.', 'error');
      return false;
    }
    const avatar = (name || 'U').trim().charAt(0).toUpperCase();
    users[email] = {
      name: name.trim(),
      email: email.trim().toLowerCase(),
      password: btoa(password),
      avatar,
      bio: '',
      joined: Date.now(),
      membership: 'free',
      savedPosts: []
    };
    this.saveUsers(users);
    localStorage.setItem('ae_session', email.trim().toLowerCase());
    this.currentUser = users[email];
    this.updateUI();
    this.toast('Welcome to GetSomeAI, ' + name + '!', 'success');
    return true;
  },

  login(email, password) {
    const users = this.getUsers();
    const user = users[email.trim().toLowerCase()];
    if (!user || user.password !== btoa(password)) {
      this.toast('Invalid email or password.', 'error');
      return false;
    }
    localStorage.setItem('ae_session', email.trim().toLowerCase());
    this.currentUser = user;
    this.updateUI();
    this.toast('Welcome back, ' + user.name + '!', 'success');
    return true;
  },

  logout() {
    localStorage.removeItem('ae_session');
    this.currentUser = null;
    this.updateUI();
    this.toast('You have been logged out.', 'info');
  },

  updateProfile(updates) {
    if (!this.currentUser) return false;
    const users = this.getUsers();
    const email = this.currentUser.email;
    Object.assign(users[email], updates);
    this.saveUsers(users);
    this.currentUser = users[email];
    this.updateUI();
    this.toast('Profile updated successfully.', 'success');
    return true;
  },

  toggleSavedPost(postId) {
    if (!this.currentUser) {
      this.toast('Please log in to save posts.', 'error');
      return false;
    }
    const users = this.getUsers();
    const saved = users[this.currentUser.email].savedPosts || [];
    const idx = saved.indexOf(postId);
    if (idx > -1) {
      saved.splice(idx, 1);
    } else {
      saved.push(postId);
    }
    users[this.currentUser.email].savedPosts = saved;
    this.saveUsers(users);
    this.currentUser = users[this.currentUser.email];
    return true;
  },

  isPostSaved(postId) {
    return this.currentUser && (this.currentUser.savedPosts || []).includes(postId);
  },

  // --- UI updates ---
  updateUI() {
    const authArea = document.getElementById('auth-area');
    if (!authArea) return;
    if (this.currentUser) {
      authArea.innerHTML = `
        <div class="auth-user">
          <a href="profile.html" class="auth-avatar" title="${this.currentUser.name}">${this.currentUser.avatar}</a>
          <button class="btn btn-secondary btn-sm" id="logout-btn">Logout</button>
        </div>
      `;
      const logoutBtn = document.getElementById('logout-btn');
      if (logoutBtn) logoutBtn.addEventListener('click', () => this.logout());
    } else {
      authArea.innerHTML = `
        <a href="login.html" class="btn btn-secondary btn-sm">Log In</a>
        <a href="signup.html" class="btn btn-primary btn-sm">Join Free</a>
      `;
    }
    this.renderProfilePage();
  },

  bindEvents() {
    // Login form
    const loginForm = document.getElementById('login-form');
    if (loginForm) {
      loginForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const email = document.getElementById('login-email').value;
        const password = document.getElementById('login-password').value;
        if (this.login(email, password)) {
          setTimeout(() => { window.location.href = 'profile.html'; }, 800);
        }
      });
    }

    // Signup form
    const signupForm = document.getElementById('signup-form');
    if (signupForm) {
      signupForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const name = document.getElementById('signup-name').value;
        const email = document.getElementById('signup-email').value;
        const password = document.getElementById('signup-password').value;
        const confirm = document.getElementById('signup-confirm').value;
        if (password !== confirm) {
          this.toast('Passwords do not match.', 'error');
          return;
        }
        if (password.length < 6) {
          this.toast('Password must be at least 6 characters.', 'error');
          return;
        }
        if (this.signup(name, email, password)) {
          setTimeout(() => { window.location.href = 'profile.html'; }, 800);
        }
      });
    }

    // Profile edit form
    const profileForm = document.getElementById('profile-edit-form');
    if (profileForm) {
      profileForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const name = document.getElementById('profile-name').value;
        const bio = document.getElementById('profile-bio').value;
        this.updateProfile({ name, bio, avatar: name.trim().charAt(0).toUpperCase() });
      });
    }

    // Upgrade membership
    const upgradeBtn = document.getElementById('upgrade-membership');
    if (upgradeBtn) {
      upgradeBtn.addEventListener('click', () => {
        if (!this.currentUser) return;
        this.updateProfile({ membership: 'pro' });
        this.toast('You are now a Pro Member! Enjoy premium perks.', 'success');
      });
    }
  },

  // --- Toast notifications ---
  toast(msg, type = 'info') {
    let container = document.getElementById('toast-container');
    if (!container) {
      container = document.createElement('div');
      container.id = 'toast-container';
      document.body.appendChild(container);
    }
    const t = document.createElement('div');
    t.className = 'toast toast-' + type;
    t.textContent = msg;
    container.appendChild(t);
    setTimeout(() => { t.classList.add('show'); }, 10);
    setTimeout(() => {
      t.classList.remove('show');
      setTimeout(() => { if (t) t.remove(); }, 300);
    }, 3000);
  },

  // --- Profile page rendering ---
  renderProfilePage() {
    if (!this.currentUser) return;
    const nameInput = document.getElementById('profile-name');
    const bioInput = document.getElementById('profile-bio');
    const avatarDisplay = document.getElementById('profile-avatar-display');
    const emailDisplay = document.getElementById('profile-email-display');
    const joinedDisplay = document.getElementById('profile-joined-display');
    const membershipDisplay = document.getElementById('profile-membership-display');
    const savedCount = document.getElementById('profile-saved-count');
    if (nameInput) nameInput.value = this.currentUser.name;
    if (bioInput) bioInput.value = this.currentUser.bio || '';
    if (avatarDisplay) avatarDisplay.textContent = this.currentUser.avatar;
    if (emailDisplay) emailDisplay.textContent = this.currentUser.email;
    if (joinedDisplay) {
      const d = new Date(this.currentUser.joined);
      joinedDisplay.textContent = d.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
    }
    if (membershipDisplay) membershipDisplay.textContent = this.currentUser.membership === 'pro' ? 'Pro Member' : 'Free Member';
    if (savedCount) savedCount.textContent = (this.currentUser.savedPosts || []).length;
  }
};

document.addEventListener('DOMContentLoaded', () => Auth.init());