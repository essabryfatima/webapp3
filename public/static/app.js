// ============================================================
// SHOPWAVE - Frontend Application
// Architecture: Vanilla JS SPA avec modules
// ============================================================

// ─── STATE MANAGEMENT ─────────────────────────────────────────
const Store = {
  state: {
    user: null,
    accessToken: null,
    refreshToken: null,
    cart: { items: [], subtotal: 0, itemCount: 0 },
    wishlist: [],
    categories: [],
    currentRoute: 'home',
    coupon: null,
  },
  
  init() {
    const saved = localStorage.getItem('shopwave_state');
    if (saved) {
      const parsed = JSON.parse(saved);
      this.state.user = parsed.user || null;
      this.state.accessToken = parsed.accessToken || null;
      this.state.refreshToken = parsed.refreshToken || null;
    }
  },
  
  save() {
    localStorage.setItem('shopwave_state', JSON.stringify({
      user: this.state.user,
      accessToken: this.state.accessToken,
      refreshToken: this.state.refreshToken,
    }));
  },
  
  setAuth(user, accessToken, refreshToken) {
    this.state.user = user;
    this.state.accessToken = accessToken;
    this.state.refreshToken = refreshToken;
    this.save();
    updateAuthUI();
  },
  
  clearAuth() {
    this.state.user = null;
    this.state.accessToken = null;
    this.state.refreshToken = null;
    this.state.cart = { items: [], subtotal: 0, itemCount: 0 };
    this.state.wishlist = [];
    localStorage.removeItem('shopwave_state');
    updateAuthUI();
    updateCartUI();
  },
  
  isAuthenticated() { return !!this.state.accessToken; },
  isAdmin() { return this.state.user?.role === 'admin'; },
};

// ─── API CLIENT ───────────────────────────────────────────────
const API = {
  base: '/api',
  
  async request(method, endpoint, data = null, auth = false) {
    const headers = { 'Content-Type': 'application/json' };
    if (auth && Store.state.accessToken) {
      headers['Authorization'] = `Bearer ${Store.state.accessToken}`;
    }
    
    const options = { method, headers };
    if (data && method !== 'GET') options.body = JSON.stringify(data);
    
    try {
      const res = await fetch(this.base + endpoint, options);
      
      // Auto-refresh token si 401
      if (res.status === 401 && Store.state.refreshToken && endpoint !== '/auth/refresh') {
        const refreshed = await this.refreshToken();
        if (refreshed) {
          headers['Authorization'] = `Bearer ${Store.state.accessToken}`;
          const retryRes = await fetch(this.base + endpoint, { ...options, headers });
          return retryRes.json();
        } else {
          Store.clearAuth();
          navigate('login');
          return { success: false, error: 'Session expirée' };
        }
      }
      
      return res.json();
    } catch (e) {
      return { success: false, error: 'Erreur réseau. Vérifiez votre connexion.' };
    }
  },
  
  async refreshToken() {
    try {
      const res = await fetch('/api/auth/refresh', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken: Store.state.refreshToken }),
      });
      const data = await res.json();
      if (data.success) {
        Store.state.accessToken = data.data.accessToken;
        Store.state.refreshToken = data.data.refreshToken;
        Store.save();
        return true;
      }
      return false;
    } catch { return false; }
  },
  
  get: (endpoint, auth = false) => API.request('GET', endpoint, null, auth),
  post: (endpoint, data, auth = false) => API.request('POST', endpoint, data, auth),
  put: (endpoint, data, auth = false) => API.request('PUT', endpoint, data, auth),
  patch: (endpoint, data, auth = false) => API.request('PATCH', endpoint, data, auth),
  delete: (endpoint, auth = false) => API.request('DELETE', endpoint, null, auth),
};

// ─── ROUTER ───────────────────────────────────────────────────
const routes = {
  home: renderHome,
  products: renderProducts,
  product: renderProductDetail,
  cart: () => { toggleCart(); renderHome(); },
  checkout: renderCheckout,
  orders: renderOrders,
  order: renderOrderDetail,
  login: renderLogin,
  register: renderRegister,
  profile: renderProfile,
  wishlist: renderWishlist,
  admin: renderAdmin,
};

let currentRoute = '';
let routeParams = {};

async function navigate(route, params = {}) {
  closeAllDropdowns();
  closeMobileMenu();
  currentRoute = route;
  routeParams = params;
  
  // Protéger les routes privées
  const privateRoutes = ['checkout', 'orders', 'order', 'profile', 'wishlist'];
  const adminRoutes = ['admin'];
  
  if (privateRoutes.includes(route) && !Store.isAuthenticated()) {
    showToast('Connectez-vous pour accéder à cette page', 'info');
    navigate('login');
    return;
  }
  
  if (adminRoutes.includes(route) && !Store.isAdmin()) {
    showToast('Accès réservé aux administrateurs', 'error');
    navigate('home');
    return;
  }
  
  window.scrollTo({ top: 0, behavior: 'smooth' });
  
  const app = document.getElementById('app');
  app.innerHTML = `<div class="flex items-center justify-center min-h-64 py-20">
    <div class="text-center">
      <div class="inline-block w-10 h-10 border-4 border-indigo-600 border-t-transparent rounded-full" style="animation: spin 1s linear infinite;"></div>
      <p class="mt-3 text-gray-500 text-sm">Chargement...</p>
    </div>
  </div>`;
  
  if (routes[route]) {
    await routes[route](params);
  } else {
    render404();
  }
}

// ─── TOAST NOTIFICATIONS ──────────────────────────────────────
function showToast(message, type = 'info', duration = 4000) {
  const container = document.getElementById('toastContainer');
  const icons = { success: 'fa-check-circle', error: 'fa-times-circle', warning: 'fa-exclamation-triangle', info: 'fa-info-circle' };
  
  const toast = document.createElement('div');
  toast.className = `toast-item toast-${type} pointer-events-auto`;
  toast.innerHTML = `
    <i class="fas ${icons[type]} text-lg flex-shrink-0"></i>
    <span class="text-sm font-medium flex-1">${message}</span>
    <button onclick="this.parentElement.remove()" class="opacity-75 hover:opacity-100 ml-2"><i class="fas fa-times text-xs"></i></button>
  `;
  container.appendChild(toast);
  
  setTimeout(() => {
    toast.style.animation = 'fadeOut 0.3s ease forwards';
    setTimeout(() => toast.remove(), 300);
  }, duration);
}

// ─── AUTH UI ──────────────────────────────────────────────────
function updateAuthUI() {
  const user = Store.state.user;
  const guestItems = document.getElementById('guestMenuItems');
  const authItems = document.getElementById('authMenuItems');
  const adminItem = document.getElementById('adminMenuItem');
  const userMenuText = document.getElementById('userMenuText');
  const userAvatar = document.getElementById('userAvatar');
  const wishlistBtn = document.getElementById('wishlistBtn');
  
  if (user) {
    guestItems?.classList.add('hidden');
    authItems?.classList.remove('hidden');
    adminItem?.classList.toggle('hidden', user.role !== 'admin');
    if (userMenuText) userMenuText.textContent = user.firstName;
    if (userAvatar) {
      userAvatar.innerHTML = user.avatar ? 
        `<img src="${user.avatar}" class="w-full h-full object-cover">` :
        `<span class="text-xs font-bold text-white" style="background: linear-gradient(135deg, #6366f1, #8b5cf6);">${user.firstName[0]}${user.lastName[0]}</span>`;
    }
    wishlistBtn?.classList.remove('hidden');
    loadCart();
    loadWishlist();
  } else {
    guestItems?.classList.remove('hidden');
    authItems?.classList.add('hidden');
    if (userMenuText) userMenuText.textContent = 'Connexion';
    if (userAvatar) userAvatar.innerHTML = '<i class="fas fa-user text-gray-400 text-xs"></i>';
    wishlistBtn?.classList.add('hidden');
  }
}

// ─── CART ─────────────────────────────────────────────────────
async function loadCart() {
  if (!Store.isAuthenticated()) return;
  const res = await API.get('/cart', true);
  if (res.success) {
    Store.state.cart = res.data;
    updateCartUI();
  }
}

function updateCartUI() {
  const cart = Store.state.cart;
  const count = cart.itemCount || 0;
  const cartCount = document.getElementById('cartCount');
  const cartItemCountText = document.getElementById('cartItemCountText');
  
  if (cartCount) {
    cartCount.textContent = count;
    cartCount.classList.toggle('hidden', count === 0);
    if (count > 0) {
      cartCount.classList.add('cart-badge-animate');
      setTimeout(() => cartCount.classList.remove('cart-badge-animate'), 400);
    }
  }
  if (cartItemCountText) cartItemCountText.textContent = `${count} article${count !== 1 ? 's' : ''}`;
  
  renderCartItems();
}

function renderCartItems() {
  const cartItemsEl = document.getElementById('cartItems');
  const cartFooter = document.getElementById('cartFooter');
  const emptyCart = document.getElementById('emptyCart');
  const items = Store.state.cart.items || [];
  
  if (!cartItemsEl) return;
  
  if (items.length === 0) {
    cartFooter?.classList.add('hidden');
    emptyCart?.classList.remove('hidden');
    cartItemsEl.innerHTML = '';
    return;
  }
  
  emptyCart?.classList.add('hidden');
  cartFooter?.classList.remove('hidden');
  
  const shipping = Store.state.cart.subtotal >= 50 ? 0 : 5.99;
  const coupon = Store.state.coupon;
  const discount = coupon ? (coupon.type === 'percentage' ? Store.state.cart.subtotal * coupon.value / 100 : coupon.type === 'free_shipping' ? shipping : Math.min(coupon.value, Store.state.cart.subtotal)) : 0;
  const total = Store.state.cart.subtotal + shipping - discount;
  
  cartItemsEl.innerHTML = items.map(item => `
    <div class="flex gap-3 bg-white rounded-xl p-3 shadow-sm border border-gray-100" id="cart-item-${item.id}">
      <div class="w-20 h-20 rounded-lg overflow-hidden flex-shrink-0 bg-gray-100">
        <img src="${item.product?.image || 'https://via.placeholder.com/80'}" class="w-full h-full object-cover" alt="${item.product?.name}">
      </div>
      <div class="flex-1 min-w-0">
        <h4 class="text-sm font-semibold text-gray-900 truncate">${item.product?.name}</h4>
        <p class="text-indigo-600 font-bold mt-0.5">${formatPrice(item.priceAtTime)}</p>
        <div class="flex items-center justify-between mt-2">
          <div class="flex items-center gap-1">
            <button class="qty-btn" onclick="updateCartItem('${item.id}', ${item.quantity - 1})">
              <i class="fas fa-minus text-xs text-gray-500"></i>
            </button>
            <span class="w-8 text-center text-sm font-semibold text-gray-800">${item.quantity}</span>
            <button class="qty-btn" onclick="updateCartItem('${item.id}', ${item.quantity + 1})">
              <i class="fas fa-plus text-xs text-gray-500"></i>
            </button>
          </div>
          <button onclick="removeCartItem('${item.id}')" class="text-red-400 hover:text-red-600 p-1.5 hover:bg-red-50 rounded-lg transition-colors">
            <i class="fas fa-trash-alt text-sm"></i>
          </button>
        </div>
      </div>
    </div>
  `).join('');
  
  // Update totals
  const subtotalEl = document.getElementById('cartSubtotal');
  const shippingEl = document.getElementById('cartShipping');
  const totalEl = document.getElementById('cartTotal');
  const couponRow = document.getElementById('cartCouponRow');
  
  if (subtotalEl) subtotalEl.textContent = formatPrice(Store.state.cart.subtotal);
  if (shippingEl) shippingEl.textContent = shipping === 0 ? 'Gratuite 🎉' : formatPrice(shipping);
  if (totalEl) totalEl.textContent = formatPrice(total);
  
  if (couponRow && coupon) {
    couponRow.classList.remove('hidden');
    document.getElementById('cartCouponLabel').textContent = `Promo: ${coupon.code}`;
    document.getElementById('cartCouponAmount').textContent = `-${formatPrice(discount)}`;
  } else {
    couponRow?.classList.add('hidden');
  }
}

async function addToCart(productId, quantity = 1) {
  if (!Store.isAuthenticated()) {
    showToast('Connectez-vous pour ajouter au panier', 'info');
    navigate('login');
    return;
  }
  
  const res = await API.post('/cart/items', { productId, quantity }, true);
  if (res.success) {
    Store.state.cart = res.data;
    updateCartUI();
    showToast(res.message, 'success');
    // Ouvrir le panier brièvement
    toggleCart(true);
  } else {
    showToast(res.error || 'Erreur lors de l\'ajout', 'error');
  }
}

async function updateCartItem(itemId, quantity) {
  if (quantity === 0) {
    removeCartItem(itemId);
    return;
  }
  const res = await API.put(`/cart/items/${itemId}`, { quantity }, true);
  if (res.success) {
    Store.state.cart = res.data;
    updateCartUI();
  } else {
    showToast(res.error || 'Erreur', 'error');
  }
}

async function removeCartItem(itemId) {
  const res = await API.delete(`/cart/items/${itemId}`, true);
  if (res.success) {
    Store.state.cart = res.data;
    updateCartUI();
    showToast('Article retiré du panier', 'info');
  }
}

async function applyCoupon() {
  const code = document.getElementById('couponInput')?.value?.trim();
  if (!code) return;
  
  const res = await API.post('/cart/apply-coupon', { code }, true);
  if (res.success) {
    Store.state.coupon = res.data.coupon;
    renderCartItems();
    showToast(res.message, 'success');
    if (document.getElementById('couponInput')) document.getElementById('couponInput').value = '';
  } else {
    showToast(res.error, 'error');
  }
}

let cartOpen = false;
function toggleCart(forceOpen = false) {
  const sidebar = document.getElementById('cartSidebar');
  if (forceOpen) {
    cartOpen = false;
  }
  cartOpen = !cartOpen;
  sidebar?.classList.toggle('hidden', !cartOpen);
  if (cartOpen) document.body.style.overflow = 'hidden';
  else document.body.style.overflow = '';
}

// ─── WISHLIST ─────────────────────────────────────────────────
async function loadWishlist() {
  if (!Store.isAuthenticated()) return;
  const res = await API.get('/wishlist', true);
  if (res.success) {
    Store.state.wishlist = res.data;
    updateWishlistUI();
  }
}

function updateWishlistUI() {
  const countEl = document.getElementById('wishlistCount');
  const count = Store.state.wishlist.length;
  if (countEl) {
    countEl.textContent = count;
    countEl.classList.toggle('hidden', count === 0);
  }
}

async function toggleWishlist(productId, btn) {
  if (!Store.isAuthenticated()) {
    showToast('Connectez-vous pour utiliser la wishlist', 'info');
    navigate('login');
    return;
  }
  
  const isInWishlist = Store.state.wishlist.some(w => w.productId === productId);
  
  if (isInWishlist) {
    const res = await API.delete(`/wishlist/${productId}`, true);
    if (res.success) {
      Store.state.wishlist = Store.state.wishlist.filter(w => w.productId !== productId);
      updateWishlistUI();
      if (btn) btn.classList.remove('text-red-500');
      showToast('Retiré de la wishlist', 'info');
    }
  } else {
    const res = await API.post(`/wishlist/${productId}`, {}, true);
    if (res.success) {
      Store.state.wishlist.push(res.data);
      updateWishlistUI();
      if (btn) btn.classList.add('text-red-500');
      showToast(res.message, 'success');
    }
  }
}

// ─── HELPERS ──────────────────────────────────────────────────
function formatPrice(amount) {
  return new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(amount);
}

function formatDate(dateStr) {
  return new Date(dateStr).toLocaleDateString('fr-FR', { day: '2-digit', month: 'long', year: 'numeric' });
}

function formatDateShort(dateStr) {
  return new Date(dateStr).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' });
}

function renderStars(rating, max = 5) {
  let html = '';
  for (let i = 1; i <= max; i++) {
    html += `<span class="star ${i <= Math.round(rating) ? 'filled' : ''}">★</span>`;
  }
  return html;
}

function getStatusBadge(status) {
  const labels = {
    pending: 'En attente', processing: 'En traitement', confirmed: 'Confirmée',
    shipped: 'Expédiée', delivered: 'Livrée', cancelled: 'Annulée', refunded: 'Remboursée'
  };
  return `<span class="badge-${status} px-2.5 py-1 rounded-full text-xs font-semibold">${labels[status] || status}</span>`;
}

function getPaymentBadge(status) {
  const cfg = { pending: ['bg-yellow-100 text-yellow-800', 'En attente'], paid: ['bg-green-100 text-green-800', 'Payé'], failed: ['bg-red-100 text-red-800', 'Échoué'], refunded: ['bg-gray-100 text-gray-800', 'Remboursé'] };
  const [cls, label] = cfg[status] || ['bg-gray-100 text-gray-800', status];
  return `<span class="${cls} px-2.5 py-1 rounded-full text-xs font-semibold">${label}</span>`;
}

function toggleUserMenu() {
  const dropdown = document.getElementById('userDropdown');
  dropdown?.classList.toggle('hidden');
}

function closeAllDropdowns() {
  document.getElementById('userDropdown')?.classList.add('hidden');
  document.getElementById('searchDropdown')?.classList.add('hidden');
}

function toggleMobileMenu() {
  document.getElementById('mobileMenu')?.classList.toggle('hidden');
}

function closeMobileMenu() {
  document.getElementById('mobileMenu')?.classList.add('hidden');
}

document.addEventListener('click', (e) => {
  if (!document.getElementById('userMenuContainer')?.contains(e.target)) {
    document.getElementById('userDropdown')?.classList.add('hidden');
  }
  const searchEl = document.getElementById('searchInput');
  const dropdownEl = document.getElementById('searchDropdown');
  if (searchEl && !searchEl.contains(e.target) && !dropdownEl?.contains(e.target)) {
    dropdownEl?.classList.add('hidden');
  }
});

// ─── SEARCH ───────────────────────────────────────────────────
let searchTimeout;
async function handleSearch(query) {
  clearTimeout(searchTimeout);
  const dropdown = document.getElementById('searchDropdown');
  if (query.length < 2) { dropdown?.classList.add('hidden'); return; }
  
  searchTimeout = setTimeout(async () => {
    const res = await API.get(`/products/search?q=${encodeURIComponent(query)}`);
    if (res.success && dropdown) {
      if (res.data.length === 0) {
        dropdown.innerHTML = `<div class="p-4 text-sm text-gray-500 text-center">Aucun résultat pour "${query}"</div>`;
      } else {
        dropdown.innerHTML = res.data.map(p => `
          <button onclick="navigate('product', {id: '${p.slug || p.id}'}); document.getElementById('searchDropdown').classList.add('hidden'); document.getElementById('searchInput').value=''" 
            class="w-full flex items-center gap-3 px-4 py-3 hover:bg-indigo-50 transition-colors">
            <img src="${p.image}" class="w-10 h-10 rounded-lg object-cover">
            <div class="flex-1 text-left">
              <p class="text-sm font-medium text-gray-900">${p.name}</p>
              <p class="text-xs text-indigo-600 font-semibold">${formatPrice(p.price)}</p>
            </div>
          </button>
        `).join('') + `
          <button onclick="navigate('products', {search: '${query}'}); document.getElementById('searchDropdown').classList.add('hidden')" 
            class="w-full px-4 py-3 text-sm text-indigo-600 hover:bg-indigo-50 border-t border-gray-100 text-center font-medium">
            Voir tous les résultats pour "${query}"
          </button>
        `;
      }
      dropdown.classList.remove('hidden');
    }
  }, 300);
}

// ─── ROUTES ───────────────────────────────────────────────────

async function renderHome() {
  const app = document.getElementById('app');
  
  // Load data in parallel
  const [featuredRes, categoriesRes] = await Promise.all([
    API.get('/products/featured'),
    API.get('/categories'),
  ]);
  
  const featured = featuredRes.data || [];
  const cats = categoriesRes.data || [];
  Store.state.categories = cats;
  updateFooterCategories(cats);
  
  app.innerHTML = `
    <!-- Hero Section -->
    <section class="relative bg-gradient-to-br from-indigo-900 via-indigo-800 to-purple-900 text-white overflow-hidden">
      <div class="absolute inset-0 opacity-10">
        <div class="absolute top-0 left-0 w-96 h-96 bg-white rounded-full filter blur-3xl transform -translate-x-1/2 -translate-y-1/2"></div>
        <div class="absolute bottom-0 right-0 w-96 h-96 bg-purple-300 rounded-full filter blur-3xl transform translate-x-1/2 translate-y-1/2"></div>
      </div>
      <div class="relative max-w-7xl mx-auto px-4 py-20 md:py-28">
        <div class="max-w-2xl">
          <span class="inline-flex items-center gap-2 px-4 py-2 bg-white/10 rounded-full text-sm font-medium mb-6 backdrop-blur-sm border border-white/20">
            <span class="w-2 h-2 bg-green-400 rounded-full animate-pulse"></span> Nouvelles arrivées 2024
          </span>
          <h1 class="text-4xl md:text-6xl font-extrabold leading-tight mb-6">
            Découvrez le <span class="text-transparent bg-clip-text bg-gradient-to-r from-yellow-300 to-orange-300">Shopping</span> de demain
          </h1>
          <p class="text-indigo-200 text-lg mb-8 leading-relaxed">Des produits premium sélectionnés avec soin, livrés en 24-48h. Qualité garantie ou remboursé.</p>
          <div class="flex flex-wrap gap-4">
            <button onclick="navigate('products')" class="px-8 py-4 bg-white text-indigo-700 rounded-2xl font-bold hover:bg-indigo-50 transition-all shadow-lg hover:shadow-xl transform hover:-translate-y-0.5 flex items-center gap-2">
              <i class="fas fa-shopping-bag"></i> Explorer le catalogue
            </button>
            <button onclick="navigate('register')" class="px-8 py-4 bg-white/10 text-white rounded-2xl font-bold hover:bg-white/20 transition-all border border-white/20 backdrop-blur-sm flex items-center gap-2">
              <i class="fas fa-user-plus"></i> Créer un compte
            </button>
          </div>
          
          <!-- Stats -->
          <div class="mt-12 flex flex-wrap gap-8">
            <div class="text-center">
              <p class="text-3xl font-extrabold text-white">500+</p>
              <p class="text-indigo-300 text-sm">Produits</p>
            </div>
            <div class="text-center">
              <p class="text-3xl font-extrabold text-white">50k+</p>
              <p class="text-indigo-300 text-sm">Clients</p>
            </div>
            <div class="text-center">
              <p class="text-3xl font-extrabold text-white">4.9★</p>
              <p class="text-indigo-300 text-sm">Note moyenne</p>
            </div>
            <div class="text-center">
              <p class="text-3xl font-extrabold text-white">24h</p>
              <p class="text-indigo-300 text-sm">Livraison</p>
            </div>
          </div>
        </div>
      </div>
      
      <!-- Promotional badges -->
      <div class="hidden md:flex absolute right-8 top-1/2 transform -translate-y-1/2 flex-col gap-4">
        <div class="bg-white/10 backdrop-blur-md rounded-2xl p-4 border border-white/20 text-center min-w-32">
          <i class="fas fa-shipping-fast text-2xl text-yellow-300 mb-2"></i>
          <p class="text-xs font-semibold">Livraison<br>Gratuite</p>
          <p class="text-xs text-indigo-300">dès 50€</p>
        </div>
        <div class="bg-white/10 backdrop-blur-md rounded-2xl p-4 border border-white/20 text-center">
          <i class="fas fa-shield-alt text-2xl text-green-300 mb-2"></i>
          <p class="text-xs font-semibold">Paiement<br>Sécurisé</p>
          <p class="text-xs text-indigo-300">SSL 256-bit</p>
        </div>
        <div class="bg-white/10 backdrop-blur-md rounded-2xl p-4 border border-white/20 text-center">
          <i class="fas fa-undo text-2xl text-blue-300 mb-2"></i>
          <p class="text-xs font-semibold">Retours<br>Gratuits</p>
          <p class="text-xs text-indigo-300">30 jours</p>
        </div>
      </div>
    </section>
    
    <!-- Trust Badges -->
    <section class="bg-white border-b border-gray-100">
      <div class="max-w-7xl mx-auto px-4 py-5">
        <div class="flex flex-wrap justify-center md:justify-between gap-4 text-sm text-gray-600">
          <div class="flex items-center gap-2"><i class="fas fa-shipping-fast text-indigo-500"></i> <span>Livraison gratuite dès 50€</span></div>
          <div class="flex items-center gap-2"><i class="fas fa-lock text-green-500"></i> <span>Paiement 100% sécurisé</span></div>
          <div class="flex items-center gap-2"><i class="fas fa-undo text-blue-500"></i> <span>Retours sous 30 jours</span></div>
          <div class="flex items-center gap-2"><i class="fas fa-headset text-purple-500"></i> <span>Support 7j/7</span></div>
          <div class="flex items-center gap-2"><i class="fas fa-award text-yellow-500"></i> <span>Qualité garantie</span></div>
        </div>
      </div>
    </section>
    
    <!-- Categories -->
    <section class="max-w-7xl mx-auto px-4 py-12">
      <div class="flex items-center justify-between mb-8">
        <div>
          <h2 class="text-2xl font-bold text-gray-900">Nos Catégories</h2>
          <p class="text-gray-500 text-sm mt-1">Explorez notre large sélection</p>
        </div>
        <button onclick="navigate('products')" class="text-indigo-600 hover:text-indigo-700 text-sm font-semibold flex items-center gap-1">
          Tout voir <i class="fas fa-arrow-right text-xs"></i>
        </button>
      </div>
      <div class="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        ${cats.map(cat => `
          <button onclick="navigate('products', {category: '${cat.slug}'})" 
            class="group relative overflow-hidden rounded-2xl aspect-square cursor-pointer shadow-sm hover:shadow-md transition-all hover:-translate-y-1">
            <img src="${cat.imageUrl}" class="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110" alt="${cat.name}" loading="lazy">
            <div class="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent"></div>
            <div class="absolute bottom-0 left-0 right-0 p-3 text-white">
              <p class="font-bold text-sm leading-tight">${cat.name}</p>
              <p class="text-xs text-white/70 mt-0.5">${cat.productCount} produits</p>
            </div>
          </button>
        `).join('')}
      </div>
    </section>
    
    <!-- Featured Products -->
    <section class="max-w-7xl mx-auto px-4 pb-12">
      <div class="flex items-center justify-between mb-8">
        <div>
          <h2 class="text-2xl font-bold text-gray-900">Produits Vedettes</h2>
          <p class="text-gray-500 text-sm mt-1">Nos meilleurs produits sélectionnés pour vous</p>
        </div>
        <button onclick="navigate('products')" class="text-indigo-600 hover:text-indigo-700 text-sm font-semibold flex items-center gap-1">
          Voir tout <i class="fas fa-arrow-right text-xs"></i>
        </button>
      </div>
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        ${featured.map(p => renderProductCard(p)).join('')}
      </div>
    </section>
    
    <!-- Promo Banner -->
    <section class="max-w-7xl mx-auto px-4 pb-12">
      <div class="bg-gradient-to-r from-indigo-600 to-purple-600 rounded-3xl overflow-hidden relative">
        <div class="absolute inset-0 opacity-10">
          <div class="absolute -top-10 -right-10 w-60 h-60 bg-white rounded-full"></div>
          <div class="absolute -bottom-10 -left-10 w-40 h-40 bg-white rounded-full"></div>
        </div>
        <div class="relative p-8 md:p-12 flex flex-col md:flex-row items-center gap-6">
          <div class="text-white flex-1">
            <span class="bg-white/20 text-white text-xs font-bold px-3 py-1 rounded-full mb-4 inline-block">OFFRE LIMITÉE</span>
            <h2 class="text-2xl md:text-3xl font-extrabold mb-3">Bienvenue chez ShopWave!</h2>
            <p class="text-indigo-200 mb-6">Utilisez le code <strong class="text-white bg-white/20 px-2 py-0.5 rounded">BIENVENUE10</strong> pour -10% sur votre première commande</p>
            <button onclick="navigate('products')" class="px-8 py-3.5 bg-white text-indigo-700 rounded-xl font-bold hover:bg-indigo-50 transition-all shadow-lg">
              Profiter de l'offre
            </button>
          </div>
          <div class="text-white text-center">
            <div class="text-6xl font-black">-10%</div>
            <div class="text-indigo-200 text-sm font-medium mt-1">sur votre 1ère commande</div>
          </div>
        </div>
      </div>
    </section>
  `;
}

function renderProductCard(product, showWishlist = true) {
  const inWishlist = Store.state.wishlist.some(w => w.productId === product.id);
  const discount = product.compareAtPrice ? Math.round((1 - product.price / product.compareAtPrice) * 100) : 0;
  
  return `
    <div class="product-card bg-white rounded-2xl overflow-hidden shadow-sm hover:shadow-lg transition-all duration-300 border border-gray-100 group">
      <div class="relative overflow-hidden aspect-square bg-gray-50">
        <img src="${product.images[0]?.url || 'https://via.placeholder.com/400'}" 
          class="w-full h-full object-cover transition-transform duration-500" 
          alt="${product.name}" loading="lazy">
        
        <!-- Badges -->
        <div class="absolute top-2 left-2 flex flex-col gap-1.5">
          ${product.isFeatured ? '<span class="bg-indigo-600 text-white text-xs font-bold px-2.5 py-1 rounded-full">Vedette</span>' : ''}
          ${discount > 0 ? `<span class="bg-red-500 text-white text-xs font-bold px-2.5 py-1 rounded-full">-${discount}%</span>` : ''}
          ${product.stock === 0 ? '<span class="bg-gray-600 text-white text-xs font-bold px-2.5 py-1 rounded-full">Rupture</span>' : ''}
          ${product.stock > 0 && product.stock <= 5 ? `<span class="bg-orange-500 text-white text-xs font-bold px-2.5 py-1 rounded-full">Plus que ${product.stock}!</span>` : ''}
        </div>
        
        <!-- Actions overlay -->
        <div class="product-overlay absolute inset-0 bg-black/20 opacity-0 transition-opacity duration-300 flex items-center justify-center gap-3">
          <button onclick="event.stopPropagation(); addToCart('${product.id}')" 
            ${product.stock === 0 ? 'disabled' : ''}
            class="px-5 py-2.5 bg-white text-indigo-700 rounded-xl text-sm font-bold hover:bg-indigo-600 hover:text-white transition-all shadow-lg ${product.stock === 0 ? 'opacity-50 cursor-not-allowed' : ''}">
            <i class="fas fa-shopping-bag mr-1.5"></i>${product.stock === 0 ? 'Indisponible' : 'Ajouter'}
          </button>
        </div>
        
        <!-- Wishlist button -->
        ${showWishlist ? `
          <button onclick="event.stopPropagation(); toggleWishlist('${product.id}', this)" 
            class="absolute top-2 right-2 w-9 h-9 bg-white/90 backdrop-blur-sm rounded-full flex items-center justify-center shadow-sm hover:scale-110 transition-all ${inWishlist ? 'text-red-500' : 'text-gray-400 hover:text-red-500'}">
            <i class="fas fa-heart text-sm"></i>
          </button>
        ` : ''}
      </div>
      
      <div class="p-4 cursor-pointer" onclick="navigate('product', {id: '${product.slug || product.id}'})">
        <h3 class="font-semibold text-gray-900 text-sm leading-tight mb-1 truncate">${product.name}</h3>
        <div class="flex items-center gap-1 mb-2">
          <div class="flex text-xs">${renderStars(product.rating)}</div>
          <span class="text-xs text-gray-500">(${product.reviewCount})</span>
        </div>
        <div class="flex items-center justify-between">
          <div class="flex items-baseline gap-2">
            <span class="text-indigo-600 font-bold">${formatPrice(product.price)}</span>
            ${product.compareAtPrice ? `<span class="price-discount text-xs">${formatPrice(product.compareAtPrice)}</span>` : ''}
          </div>
          <button onclick="event.stopPropagation(); addToCart('${product.id}')"
            ${product.stock === 0 ? 'disabled' : ''}
            class="w-8 h-8 bg-indigo-600 text-white rounded-lg flex items-center justify-center hover:bg-indigo-700 transition-colors ${product.stock === 0 ? 'opacity-40 cursor-not-allowed' : ''}">
            <i class="fas fa-plus text-xs"></i>
          </button>
        </div>
      </div>
    </div>
  `;
}

async function renderProducts(params = {}) {
  const app = document.getElementById('app');
  
  // Load categories first
  const catsRes = await API.get('/categories');
  const cats = catsRes.data || [];
  Store.state.categories = cats;
  
  // Build query
  const urlParams = new URLSearchParams();
  if (params.category) urlParams.set('category', params.category);
  if (params.search) urlParams.set('search', params.search);
  if (params.minPrice) urlParams.set('minPrice', params.minPrice);
  if (params.maxPrice) urlParams.set('maxPrice', params.maxPrice);
  if (params.sort) urlParams.set('sort', params.sort || 'newest');
  urlParams.set('limit', '16');
  urlParams.set('page', params.page || '1');
  
  const productsRes = await API.get(`/products?${urlParams}`);
  const { data: prods = [], meta = {} } = productsRes;
  
  const currentCat = cats.find(c => c.slug === params.category);
  
  app.innerHTML = `
    <div class="max-w-7xl mx-auto px-4 py-8">
      <!-- Breadcrumb -->
      <nav class="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <button onclick="navigate('home')" class="hover:text-indigo-600 transition-colors">Accueil</button>
        <i class="fas fa-chevron-right text-xs"></i>
        ${currentCat ? `<button onclick="navigate('products')" class="hover:text-indigo-600 transition-colors">Catalogue</button><i class="fas fa-chevron-right text-xs"></i><span class="text-gray-900 font-medium">${currentCat.name}</span>` : '<span class="text-gray-900 font-medium">Catalogue</span>'}
      </nav>
      
      <div class="flex gap-8">
        <!-- Filters Sidebar -->
        <aside class="hidden lg:block w-64 flex-shrink-0">
          <div class="bg-white rounded-2xl shadow-sm border border-gray-100 p-5 sticky top-20">
            <h3 class="font-bold text-gray-900 mb-4 flex items-center gap-2">
              <i class="fas fa-filter text-indigo-500"></i> Filtres
            </h3>
            
            <!-- Categories -->
            <div class="mb-6">
              <h4 class="font-semibold text-sm text-gray-700 mb-3">Catégories</h4>
              <div class="space-y-1">
                <button onclick="navigate('products')" class="w-full text-left px-3 py-2 rounded-lg text-sm transition-colors ${!params.category ? 'bg-indigo-50 text-indigo-700 font-semibold' : 'text-gray-600 hover:bg-gray-50'}">
                  Toutes les catégories
                </button>
                ${cats.map(cat => `
                  <button onclick="navigate('products', {category: '${cat.slug}'})" class="w-full text-left px-3 py-2 rounded-lg text-sm transition-colors flex items-center justify-between ${params.category === cat.slug ? 'bg-indigo-50 text-indigo-700 font-semibold' : 'text-gray-600 hover:bg-gray-50'}">
                    <span>${cat.name}</span>
                    <span class="text-xs text-gray-400">${cat.productCount}</span>
                  </button>
                `).join('')}
              </div>
            </div>
            
            <!-- Price Range -->
            <div class="mb-6">
              <h4 class="font-semibold text-sm text-gray-700 mb-3">Prix</h4>
              <div class="grid grid-cols-2 gap-2">
                <input type="number" id="filterMinPrice" placeholder="Min €" value="${params.minPrice || ''}"
                  class="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:ring-2 focus:ring-indigo-100 focus:border-indigo-300 outline-none">
                <input type="number" id="filterMaxPrice" placeholder="Max €" value="${params.maxPrice || ''}"
                  class="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:ring-2 focus:ring-indigo-100 focus:border-indigo-300 outline-none">
              </div>
              <button onclick="applyPriceFilter()" class="w-full mt-2 py-2 bg-indigo-600 text-white text-sm rounded-lg font-medium hover:bg-indigo-700 transition-colors">
                Appliquer
              </button>
            </div>
            
            <!-- Quick filters -->
            <div>
              <h4 class="font-semibold text-sm text-gray-700 mb-3">Options</h4>
              <div class="space-y-2">
                <button onclick="navigate('products', {...${JSON.stringify(params)}, featured: 'true'})" 
                  class="w-full text-left px-3 py-2 rounded-lg text-sm transition-colors ${params.featured === 'true' ? 'bg-indigo-50 text-indigo-700 font-semibold' : 'text-gray-600 hover:bg-gray-50'}">
                  <i class="fas fa-star text-yellow-400 mr-2"></i>Produits vedettes
                </button>
                <button onclick="navigate('products', {...${JSON.stringify(params)}, inStock: 'true'})"
                  class="w-full text-left px-3 py-2 rounded-lg text-sm transition-colors ${params.inStock === 'true' ? 'bg-indigo-50 text-indigo-700 font-semibold' : 'text-gray-600 hover:bg-gray-50'}">
                  <i class="fas fa-check-circle text-green-500 mr-2"></i>En stock
                </button>
              </div>
            </div>
          </div>
        </aside>
        
        <!-- Products Grid -->
        <div class="flex-1">
          <!-- Header with sort & count -->
          <div class="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6">
            <div>
              <h1 class="text-xl font-bold text-gray-900">${currentCat ? currentCat.name : 'Tous les produits'}</h1>
              <p class="text-sm text-gray-500 mt-0.5">${meta.total || 0} produit${(meta.total || 0) !== 1 ? 's' : ''} trouvé${(meta.total || 0) !== 1 ? 's' : ''}</p>
            </div>
            <div class="flex items-center gap-3">
              <!-- Mobile filter button -->
              <button onclick="toggleMobileFilters()" class="lg:hidden flex items-center gap-2 px-4 py-2 bg-white border border-gray-200 rounded-xl text-sm text-gray-600 hover:border-indigo-300 transition-colors">
                <i class="fas fa-sliders-h text-indigo-500"></i> Filtres
              </button>
              <!-- Sort -->
              <select onchange="navigate('products', {...${JSON.stringify(params)}, sort: this.value})"
                class="px-4 py-2 bg-white border border-gray-200 rounded-xl text-sm text-gray-700 focus:outline-none focus:border-indigo-300 cursor-pointer">
                <option value="newest" ${(params.sort || 'newest') === 'newest' ? 'selected' : ''}>Plus récents</option>
                <option value="price-asc" ${params.sort === 'price-asc' ? 'selected' : ''}>Prix croissant</option>
                <option value="price-desc" ${params.sort === 'price-desc' ? 'selected' : ''}>Prix décroissant</option>
                <option value="rating" ${params.sort === 'rating' ? 'selected' : ''}>Mieux notés</option>
                <option value="popular" ${params.sort === 'popular' ? 'selected' : ''}>Populaires</option>
              </select>
            </div>
          </div>
          
          ${prods.length === 0 ? `
            <div class="text-center py-20 bg-white rounded-2xl border border-gray-100">
              <div class="w-20 h-20 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <i class="fas fa-search text-2xl text-gray-300"></i>
              </div>
              <h3 class="font-bold text-gray-800 text-lg mb-2">Aucun produit trouvé</h3>
              <p class="text-gray-500 text-sm mb-6">Essayez avec d'autres critères de recherche</p>
              <button onclick="navigate('products')" class="px-6 py-2.5 bg-indigo-600 text-white rounded-xl text-sm font-medium">
                Voir tous les produits
              </button>
            </div>
          ` : `
            <div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
              ${prods.map(p => renderProductCard(p)).join('')}
            </div>
          `}
          
          <!-- Pagination -->
          ${meta.totalPages > 1 ? `
            <div class="flex justify-center gap-2 mt-10">
              ${meta.page > 1 ? `<button onclick="navigate('products', {...${JSON.stringify(params)}, page: ${meta.page - 1}})" class="px-4 py-2 bg-white border border-gray-200 rounded-xl text-sm text-gray-700 hover:border-indigo-300 transition-colors"><i class="fas fa-chevron-left mr-1"></i>Précédent</button>` : ''}
              <span class="px-4 py-2 text-sm text-gray-600">Page ${meta.page} / ${meta.totalPages}</span>
              ${meta.page < meta.totalPages ? `<button onclick="navigate('products', {...${JSON.stringify(params)}, page: ${meta.page + 1}})" class="px-4 py-2 bg-indigo-600 text-white rounded-xl text-sm font-medium hover:bg-indigo-700 transition-colors">Suivant<i class="fas fa-chevron-right ml-1"></i></button>` : ''}
            </div>
          ` : ''}
        </div>
      </div>
    </div>
  `;
}

function applyPriceFilter() {
  const min = document.getElementById('filterMinPrice')?.value;
  const max = document.getElementById('filterMaxPrice')?.value;
  navigate('products', { ...routeParams, minPrice: min || undefined, maxPrice: max || undefined });
}

async function renderProductDetail(params = {}) {
  const app = document.getElementById('app');
  const productId = params.id || params.slug;
  
  const [res, relatedRes] = await Promise.all([
    API.get(`/products/${productId}`),
    API.get(`/products/${productId}/related`),
  ]);
  
  if (!res.success) {
    app.innerHTML = `<div class="max-w-7xl mx-auto px-4 py-20 text-center">
      <i class="fas fa-exclamation-triangle text-4xl text-yellow-400 mb-4"></i>
      <h2 class="text-xl font-bold text-gray-800 mb-2">Produit introuvable</h2>
      <p class="text-gray-500 mb-6">Ce produit n'existe pas ou a été supprimé.</p>
      <button onclick="navigate('products')" class="px-6 py-3 bg-indigo-600 text-white rounded-xl font-medium">Retour au catalogue</button>
    </div>`;
    return;
  }
  
  const product = res.data;
  const related = relatedRes.data || [];
  const inWishlist = Store.state.wishlist.some(w => w.productId === product.id);
  const discount = product.compareAtPrice ? Math.round((1 - product.price / product.compareAtPrice) * 100) : 0;
  
  app.innerHTML = `
    <div class="max-w-7xl mx-auto px-4 py-8">
      <!-- Breadcrumb -->
      <nav class="flex items-center gap-2 text-sm text-gray-500 mb-8">
        <button onclick="navigate('home')" class="hover:text-indigo-600">Accueil</button>
        <i class="fas fa-chevron-right text-xs"></i>
        <button onclick="navigate('products')" class="hover:text-indigo-600">Catalogue</button>
        <i class="fas fa-chevron-right text-xs"></i>
        ${product.category ? `<button onclick="navigate('products', {category: '${product.category.slug}'})" class="hover:text-indigo-600">${product.category.name}</button><i class="fas fa-chevron-right text-xs"></i>` : ''}
        <span class="text-gray-900 font-medium truncate max-w-xs">${product.name}</span>
      </nav>
      
      <!-- Product Main -->
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-12 mb-16">
        <!-- Images -->
        <div>
          <div class="bg-white rounded-3xl overflow-hidden shadow-sm border border-gray-100 aspect-square mb-4 relative">
            <img src="${product.images[0]?.url || 'https://via.placeholder.com/600'}" 
              class="w-full h-full object-cover" alt="${product.name}" id="mainProductImg">
            ${discount > 0 ? `<span class="absolute top-4 left-4 bg-red-500 text-white text-sm font-bold px-3 py-1.5 rounded-full">-${discount}%</span>` : ''}
          </div>
          ${product.images.length > 1 ? `
            <div class="flex gap-3 overflow-x-auto pb-2">
              ${product.images.map((img, i) => `
                <button onclick="document.getElementById('mainProductImg').src='${img.url}'" 
                  class="w-20 h-20 flex-shrink-0 rounded-xl overflow-hidden border-2 ${i === 0 ? 'border-indigo-500' : 'border-transparent'} hover:border-indigo-400 transition-all">
                  <img src="${img.url}" class="w-full h-full object-cover" alt="${img.altText}">
                </button>
              `).join('')}
            </div>
          ` : ''}
        </div>
        
        <!-- Product Info -->
        <div>
          ${product.category ? `<span class="text-xs font-semibold text-indigo-600 uppercase tracking-wider bg-indigo-50 px-3 py-1 rounded-full">${product.category.name}</span>` : ''}
          <h1 class="text-2xl md:text-3xl font-extrabold text-gray-900 mt-3 mb-3">${product.name}</h1>
          
          <!-- Rating -->
          <div class="flex items-center gap-3 mb-4">
            <div class="flex items-center gap-1">
              ${renderStars(product.rating)}
              <span class="font-bold text-gray-900 ml-1">${product.rating}</span>
            </div>
            <span class="text-sm text-gray-500">${product.reviewCount} avis</span>
            ${product.reviewCount > 0 ? '<span class="text-xs bg-green-100 text-green-700 px-2 py-0.5 rounded-full">Vérifié</span>' : ''}
          </div>
          
          <!-- Price -->
          <div class="flex items-baseline gap-3 mb-6">
            <span class="text-3xl font-extrabold text-indigo-600">${formatPrice(product.price)}</span>
            ${product.compareAtPrice ? `
              <span class="price-discount text-xl">${formatPrice(product.compareAtPrice)}</span>
              <span class="bg-red-100 text-red-700 text-sm font-bold px-2.5 py-1 rounded-full">-${discount}%</span>
            ` : ''}
          </div>
          
          <!-- Description -->
          <p class="text-gray-600 leading-relaxed mb-6">${product.description}</p>
          
          <!-- SKU & Stock -->
          <div class="bg-gray-50 rounded-xl p-4 mb-6 space-y-2">
            <div class="flex justify-between text-sm">
              <span class="text-gray-500">SKU:</span>
              <span class="font-mono font-medium text-gray-900">${product.sku}</span>
            </div>
            <div class="flex justify-between text-sm">
              <span class="text-gray-500">Disponibilité:</span>
              ${product.stock > 10 ? '<span class="text-green-600 font-semibold"><i class="fas fa-check-circle mr-1"></i>En stock</span>' :
                product.stock > 0 ? `<span class="text-orange-600 font-semibold"><i class="fas fa-exclamation-triangle mr-1"></i>Plus que ${product.stock} en stock!</span>` :
                '<span class="text-red-600 font-semibold"><i class="fas fa-times-circle mr-1"></i>Rupture de stock</span>'}
            </div>
            ${product.tags?.length > 0 ? `
              <div class="flex justify-between text-sm">
                <span class="text-gray-500">Tags:</span>
                <div class="flex flex-wrap gap-1 justify-end max-w-48">
                  ${product.tags.slice(0, 4).map(tag => `<span class="bg-gray-200 text-gray-700 text-xs px-2 py-0.5 rounded-full">${tag}</span>`).join('')}
                </div>
              </div>
            ` : ''}
          </div>
          
          <!-- Quantity & Actions -->
          <div class="flex flex-col sm:flex-row gap-3 mb-6">
            <div class="flex items-center gap-2 bg-gray-100 rounded-xl p-1 w-fit">
              <button onclick="changeQty(-1)" class="w-9 h-9 flex items-center justify-center bg-white rounded-lg shadow-sm hover:bg-gray-50 transition-colors font-bold text-gray-600"><i class="fas fa-minus text-xs"></i></button>
              <span id="productQty" class="w-10 text-center font-bold text-gray-900">1</span>
              <button onclick="changeQty(1)" class="w-9 h-9 flex items-center justify-center bg-white rounded-lg shadow-sm hover:bg-gray-50 transition-colors font-bold text-gray-600"><i class="fas fa-plus text-xs"></i></button>
            </div>
            <button onclick="addToCart('${product.id}', parseInt(document.getElementById('productQty').textContent))" 
              ${product.stock === 0 ? 'disabled' : ''}
              class="flex-1 py-3.5 bg-gradient-to-r from-indigo-600 to-purple-600 text-white rounded-xl font-bold hover:from-indigo-700 hover:to-purple-700 transition-all shadow-lg shadow-indigo-200 flex items-center justify-center gap-2 ${product.stock === 0 ? 'opacity-50 cursor-not-allowed' : 'hover:-translate-y-0.5'}">
              <i class="fas fa-shopping-bag"></i>
              ${product.stock === 0 ? 'Produit indisponible' : 'Ajouter au panier'}
            </button>
            <button onclick="toggleWishlist('${product.id}', this)" 
              class="p-3.5 bg-white border-2 ${inWishlist ? 'border-red-300 text-red-500' : 'border-gray-200 text-gray-400 hover:border-red-300 hover:text-red-400'} rounded-xl transition-all">
              <i class="fas fa-heart text-lg"></i>
            </button>
          </div>
          
          <!-- Trust badges -->
          <div class="grid grid-cols-3 gap-3">
            <div class="text-center p-3 bg-green-50 rounded-xl">
              <i class="fas fa-shield-alt text-green-500 mb-1"></i>
              <p class="text-xs text-green-700 font-medium">Paiement sécurisé</p>
            </div>
            <div class="text-center p-3 bg-blue-50 rounded-xl">
              <i class="fas fa-shipping-fast text-blue-500 mb-1"></i>
              <p class="text-xs text-blue-700 font-medium">Livraison rapide</p>
            </div>
            <div class="text-center p-3 bg-purple-50 rounded-xl">
              <i class="fas fa-undo text-purple-500 mb-1"></i>
              <p class="text-xs text-purple-700 font-medium">Retour 30j</p>
            </div>
          </div>
        </div>
      </div>
      
      <!-- Reviews Section -->
      ${product.reviews?.length > 0 ? `
        <div class="bg-white rounded-3xl shadow-sm border border-gray-100 p-8 mb-10">
          <h2 class="text-xl font-bold text-gray-900 mb-6 flex items-center gap-2">
            <i class="fas fa-star text-yellow-400"></i> Avis clients (${product.reviews.length})
          </h2>
          <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
            ${product.reviews.map(r => `
              <div class="bg-gray-50 rounded-2xl p-5">
                <div class="flex items-center justify-between mb-3">
                  <div class="flex items-center gap-3">
                    ${r.userAvatar ? `<img src="${r.userAvatar}" class="w-10 h-10 rounded-full object-cover">` : `<div class="w-10 h-10 bg-indigo-100 rounded-full flex items-center justify-center"><i class="fas fa-user text-indigo-400"></i></div>`}
                    <div>
                      <p class="font-semibold text-gray-900 text-sm">${r.userName}</p>
                      <p class="text-xs text-gray-500">${formatDate(r.createdAt)}</p>
                    </div>
                  </div>
                  <div class="flex items-center gap-1">
                    ${renderStars(r.rating)}
                    ${r.isVerifiedPurchase ? '<span class="ml-2 text-xs bg-green-100 text-green-700 px-2 py-0.5 rounded-full">Achat vérifié</span>' : ''}
                  </div>
                </div>
                ${r.title ? `<h4 class="font-semibold text-gray-800 text-sm mb-2">${r.title}</h4>` : ''}
                <p class="text-gray-600 text-sm leading-relaxed">${r.comment}</p>
              </div>
            `).join('')}
          </div>
          
          <!-- Add Review Form (if logged in) -->
          ${Store.isAuthenticated() ? `
            <div class="mt-6 border-t border-gray-100 pt-6">
              <h3 class="font-bold text-gray-900 mb-4">Laisser un avis</h3>
              <div id="reviewForm">
                <div class="flex gap-2 mb-3">
                  ${[1,2,3,4,5].map(n => `<button onclick="setReviewRating(${n})" id="star-btn-${n}" class="text-2xl text-gray-300 hover:text-yellow-400 transition-colors">★</button>`).join('')}
                </div>
                <input id="reviewTitle" placeholder="Titre de votre avis" class="w-full px-4 py-3 border border-gray-200 rounded-xl mb-3 text-sm focus:ring-2 focus:ring-indigo-100 focus:border-indigo-300 outline-none">
                <textarea id="reviewComment" placeholder="Votre commentaire..." rows="3" class="w-full px-4 py-3 border border-gray-200 rounded-xl mb-3 text-sm focus:ring-2 focus:ring-indigo-100 focus:border-indigo-300 outline-none resize-none"></textarea>
                <button onclick="submitReview('${product.id}')" class="px-6 py-2.5 bg-indigo-600 text-white rounded-xl text-sm font-semibold hover:bg-indigo-700 transition-colors">
                  Publier l'avis
                </button>
              </div>
            </div>
          ` : '<p class="mt-6 text-sm text-gray-500 text-center"><button onclick="navigate(\'login\')" class="text-indigo-600 hover:underline">Connectez-vous</button> pour laisser un avis</p>'}
        </div>
      ` : ''}
      
      <!-- Related Products -->
      ${related.length > 0 ? `
        <div>
          <h2 class="text-xl font-bold text-gray-900 mb-6">Produits similaires</h2>
          <div class="grid grid-cols-2 md:grid-cols-4 gap-5">
            ${related.map(p => renderProductCard(p)).join('')}
          </div>
        </div>
      ` : ''}
    </div>
  `;
}

let selectedRating = 0;
function setReviewRating(rating) {
  selectedRating = rating;
  for (let i = 1; i <= 5; i++) {
    const btn = document.getElementById(`star-btn-${i}`);
    if (btn) btn.className = `text-2xl transition-colors ${i <= rating ? 'text-yellow-400' : 'text-gray-300 hover:text-yellow-400'}`;
  }
}

async function submitReview(productId) {
  if (!selectedRating) { showToast('Choisissez une note', 'warning'); return; }
  const comment = document.getElementById('reviewComment')?.value?.trim();
  if (!comment) { showToast('Rédigez votre commentaire', 'warning'); return; }
  const title = document.getElementById('reviewTitle')?.value?.trim() || '';
  
  const res = await API.post('/reviews', { productId, rating: selectedRating, title, comment }, true);
  if (res.success) {
    showToast(res.message, 'success');
    navigate('product', routeParams);
  } else {
    showToast(res.error, 'error');
  }
}

function changeQty(delta) {
  const el = document.getElementById('productQty');
  if (!el) return;
  const current = parseInt(el.textContent) || 1;
  const newVal = Math.max(1, Math.min(99, current + delta));
  el.textContent = newVal;
}

async function renderCheckout() {
  if (!Store.isAuthenticated()) { navigate('login'); return; }
  
  await loadCart();
  const cart = Store.state.cart;
  
  if (!cart.items || cart.items.length === 0) {
    navigate('products');
    showToast('Votre panier est vide', 'info');
    return;
  }
  
  const shipping = cart.subtotal >= 50 ? 0 : 5.99;
  const coupon = Store.state.coupon;
  const discount = coupon ? (coupon.type === 'percentage' ? cart.subtotal * coupon.value / 100 : coupon.type === 'fixed' ? Math.min(coupon.value, cart.subtotal) : shipping) : 0;
  const tax = cart.subtotal * 0.20;
  const total = cart.subtotal + shipping + tax - discount;
  const user = Store.state.user;
  
  const app = document.getElementById('app');
  app.innerHTML = `
    <div class="max-w-6xl mx-auto px-4 py-8">
      <div class="flex items-center gap-3 mb-8">
        <button onclick="navigate('products')" class="p-2 text-gray-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors">
          <i class="fas fa-arrow-left"></i>
        </button>
        <h1 class="text-2xl font-bold text-gray-900">Finaliser la commande</h1>
      </div>
      
      <!-- Progress Steps -->
      <div class="flex items-center justify-center gap-4 mb-10">
        <div class="flex items-center gap-2 text-indigo-600 font-semibold">
          <div class="w-8 h-8 bg-indigo-600 text-white rounded-full flex items-center justify-center text-sm font-bold">1</div>
          <span class="hidden sm:block text-sm">Livraison</span>
        </div>
        <div class="w-16 h-0.5 bg-indigo-200"></div>
        <div class="flex items-center gap-2 text-gray-400">
          <div class="w-8 h-8 bg-gray-200 text-gray-500 rounded-full flex items-center justify-center text-sm font-bold">2</div>
          <span class="hidden sm:block text-sm">Paiement</span>
        </div>
        <div class="w-16 h-0.5 bg-gray-200"></div>
        <div class="flex items-center gap-2 text-gray-400">
          <div class="w-8 h-8 bg-gray-200 text-gray-500 rounded-full flex items-center justify-center text-sm font-bold">3</div>
          <span class="hidden sm:block text-sm">Confirmation</span>
        </div>
      </div>
      
      <div class="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <!-- Form -->
        <div class="lg:col-span-2 space-y-6">
          <!-- Shipping Address -->
          <div class="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
            <h2 class="font-bold text-gray-900 mb-5 flex items-center gap-2">
              <div class="w-7 h-7 bg-indigo-100 rounded-lg flex items-center justify-center"><i class="fas fa-map-marker-alt text-indigo-600 text-xs"></i></div>
              Adresse de livraison
            </h2>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <input id="ship_firstName" type="text" placeholder="Prénom *" value="${user?.firstName || ''}" class="px-4 py-3 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-100 focus:border-indigo-300 outline-none">
              <input id="ship_lastName" type="text" placeholder="Nom *" value="${user?.lastName || ''}" class="px-4 py-3 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-100 focus:border-indigo-300 outline-none">
              <input id="ship_street" type="text" placeholder="Adresse *" class="sm:col-span-2 px-4 py-3 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-100 focus:border-indigo-300 outline-none">
              <input id="ship_city" type="text" placeholder="Ville *" class="px-4 py-3 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-100 focus:border-indigo-300 outline-none">
              <input id="ship_zipCode" type="text" placeholder="Code postal *" class="px-4 py-3 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-100 focus:border-indigo-300 outline-none">
              <input id="ship_state" type="text" placeholder="Région" class="px-4 py-3 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-100 focus:border-indigo-300 outline-none">
              <input id="ship_country" type="text" placeholder="Pays *" value="France" class="px-4 py-3 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-100 focus:border-indigo-300 outline-none">
              <input id="ship_phone" type="tel" placeholder="Téléphone" class="px-4 py-3 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-100 focus:border-indigo-300 outline-none">
            </div>
          </div>
          
          <!-- Payment -->
          <div class="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
            <h2 class="font-bold text-gray-900 mb-5 flex items-center gap-2">
              <div class="w-7 h-7 bg-indigo-100 rounded-lg flex items-center justify-center"><i class="fas fa-credit-card text-indigo-600 text-xs"></i></div>
              Paiement sécurisé
            </h2>
            
            <!-- Payment Method -->
            <div class="grid grid-cols-3 gap-3 mb-5">
              <label class="flex flex-col items-center p-3 border-2 rounded-xl cursor-pointer transition-all has-[:checked]:border-indigo-500 has-[:checked]:bg-indigo-50 border-gray-200 hover:border-indigo-300">
                <input type="radio" name="payment" value="card" class="hidden" checked>
                <i class="fas fa-credit-card text-xl mb-1 text-indigo-500"></i>
                <span class="text-xs font-medium">Carte</span>
              </label>
              <label class="flex flex-col items-center p-3 border-2 rounded-xl cursor-pointer transition-all has-[:checked]:border-blue-500 has-[:checked]:bg-blue-50 border-gray-200 hover:border-blue-300">
                <input type="radio" name="payment" value="paypal" class="hidden">
                <i class="fab fa-paypal text-xl mb-1 text-blue-500"></i>
                <span class="text-xs font-medium">PayPal</span>
              </label>
              <label class="flex flex-col items-center p-3 border-2 rounded-xl cursor-pointer transition-all has-[:checked]:border-purple-500 has-[:checked]:bg-purple-50 border-gray-200 hover:border-purple-300">
                <input type="radio" name="payment" value="stripe" class="hidden">
                <i class="fab fa-stripe text-xl mb-1 text-purple-500"></i>
                <span class="text-xs font-medium">Stripe</span>
              </label>
            </div>
            
            <!-- Card Fields (Demo) -->
            <div class="space-y-3">
              <div class="bg-indigo-50 border border-indigo-200 rounded-xl p-3 flex items-center gap-2 text-xs text-indigo-700">
                <i class="fas fa-info-circle"></i>
                <span><strong>Mode démo:</strong> Utilisez n'importe quelle carte. Carte se terminant par <strong>0000</strong> = paiement refusé.</span>
              </div>
              <input id="cardName" type="text" placeholder="Titulaire de la carte *" class="w-full px-4 py-3 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-100 focus:border-indigo-300 outline-none">
              <div class="relative">
                <input id="cardNumber" type="text" placeholder="Numéro de carte (4242 4242 4242 4242)" maxlength="19"
                  class="w-full px-4 py-3 pr-24 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-100 focus:border-indigo-300 outline-none"
                  oninput="formatCardNumber(this)">
                <div class="absolute right-3 top-3 flex gap-1">
                  <i class="fab fa-cc-visa text-blue-800 text-lg"></i>
                  <i class="fab fa-cc-mastercard text-red-600 text-lg"></i>
                </div>
              </div>
              <div class="grid grid-cols-2 gap-3">
                <input id="cardExpiry" type="text" placeholder="MM/AA" maxlength="5"
                  class="px-4 py-3 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-100 focus:border-indigo-300 outline-none"
                  oninput="formatExpiry(this)">
                <input id="cardCvv" type="text" placeholder="CVV" maxlength="3"
                  class="px-4 py-3 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-100 focus:border-indigo-300 outline-none">
              </div>
            </div>
          </div>
        </div>
        
        <!-- Order Summary -->
        <div class="lg:col-span-1">
          <div class="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 sticky top-20">
            <h2 class="font-bold text-gray-900 mb-5">Résumé de la commande</h2>
            
            <div class="space-y-3 mb-5 max-h-60 overflow-y-auto">
              ${cart.items.map(item => `
                <div class="flex gap-3">
                  <div class="w-14 h-14 rounded-xl overflow-hidden flex-shrink-0 bg-gray-100">
                    <img src="${item.product?.image || ''}" class="w-full h-full object-cover" alt="${item.product?.name}">
                  </div>
                  <div class="flex-1 min-w-0">
                    <p class="text-sm font-medium text-gray-900 truncate">${item.product?.name}</p>
                    <p class="text-xs text-gray-500">Qté: ${item.quantity}</p>
                    <p class="text-sm text-indigo-600 font-semibold">${formatPrice(item.priceAtTime * item.quantity)}</p>
                  </div>
                </div>
              `).join('')}
            </div>
            
            <div class="border-t border-gray-100 pt-4 space-y-2.5 text-sm">
              <div class="flex justify-between text-gray-600">
                <span>Sous-total (${cart.itemCount} articles)</span>
                <span class="font-medium">${formatPrice(cart.subtotal)}</span>
              </div>
              <div class="flex justify-between text-gray-600">
                <span>Livraison</span>
                <span class="${shipping === 0 ? 'text-green-600 font-semibold' : ''}">${shipping === 0 ? 'Gratuite 🎉' : formatPrice(shipping)}</span>
              </div>
              <div class="flex justify-between text-gray-600">
                <span>TVA (20%)</span>
                <span>${formatPrice(tax)}</span>
              </div>
              ${coupon ? `
                <div class="flex justify-between text-green-600">
                  <span>Réduction (${coupon.code})</span>
                  <span class="font-semibold">-${formatPrice(discount)}</span>
                </div>
              ` : ''}
              <div class="border-t border-gray-100 pt-2.5 flex justify-between font-bold text-gray-900 text-base">
                <span>Total</span>
                <span class="text-indigo-600">${formatPrice(total)}</span>
              </div>
            </div>
            
            <!-- Notes -->
            <textarea id="orderNotes" placeholder="Notes (optionnel)" rows="2" class="w-full mt-4 px-3 py-2 text-sm border border-gray-200 rounded-xl focus:ring-2 focus:ring-indigo-100 focus:border-indigo-300 outline-none resize-none"></textarea>
            
            <button onclick="placeOrder()" id="placeOrderBtn"
              class="w-full mt-4 py-4 bg-gradient-to-r from-indigo-600 to-purple-600 text-white rounded-xl font-bold hover:from-indigo-700 hover:to-purple-700 transition-all shadow-lg shadow-indigo-200 flex items-center justify-center gap-2">
              <i class="fas fa-lock"></i> Confirmer et payer ${formatPrice(total)}
            </button>
            
            <div class="mt-4 flex items-center justify-center gap-2 text-xs text-gray-500">
              <i class="fas fa-lock text-green-500"></i>
              <span>Paiement crypté 256-bit SSL</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  `;
}

function formatCardNumber(input) {
  let val = input.value.replace(/\s/g, '').replace(/[^0-9]/g, '');
  let formatted = val.match(/.{1,4}/g)?.join(' ') || val;
  input.value = formatted.substring(0, 19);
}

function formatExpiry(input) {
  let val = input.value.replace(/[^0-9]/g, '');
  if (val.length >= 2) val = val.substring(0, 2) + '/' + val.substring(2);
  input.value = val.substring(0, 5);
}

async function placeOrder() {
  const btn = document.getElementById('placeOrderBtn');
  
  // Validate form
  const firstName = document.getElementById('ship_firstName')?.value?.trim();
  const lastName = document.getElementById('ship_lastName')?.value?.trim();
  const street = document.getElementById('ship_street')?.value?.trim();
  const city = document.getElementById('ship_city')?.value?.trim();
  const zipCode = document.getElementById('ship_zipCode')?.value?.trim();
  const country = document.getElementById('ship_country')?.value?.trim();
  const cardNumber = document.getElementById('cardNumber')?.value?.replace(/\s/g, '');
  
  if (!firstName || !lastName || !street || !city || !zipCode || !country) {
    showToast('Veuillez remplir tous les champs d\'adresse requis', 'error');
    return;
  }
  if (!cardNumber || cardNumber.length < 16) {
    showToast('Numéro de carte invalide', 'error');
    return;
  }
  
  const paymentMethod = document.querySelector('input[name="payment"]:checked')?.value || 'card';
  const notes = document.getElementById('orderNotes')?.value?.trim();
  const coupon = Store.state.coupon;
  
  const address = { firstName, lastName, street, city, state: document.getElementById('ship_state')?.value || '', zipCode, country: country || 'FR', phone: document.getElementById('ship_phone')?.value || '' };
  
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = '<div class="w-5 h-5 border-2 border-white border-t-transparent rounded-full" style="animation: spin 1s linear infinite;"></div> Traitement en cours...';
  }
  
  // Create order
  const orderRes = await API.post('/orders', {
    shippingAddress: address,
    billingAddress: address,
    paymentMethod,
    notes,
    couponCode: coupon?.code,
  }, true);
  
  if (!orderRes.success) {
    showToast(orderRes.error || 'Erreur lors de la commande', 'error');
    if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fas fa-lock"></i> Confirmer et payer'; }
    return;
  }
  
  const order = orderRes.data;
  
  // Simulate payment
  const paymentRes = await API.post('/payments/confirm', {
    orderId: order.id,
    paymentIntentId: `pi_demo_${Date.now()}`,
    cardNumber,
  }, true);
  
  if (btn) { btn.disabled = false; }
  
  if (paymentRes.success) {
    Store.state.coupon = null;
    Store.state.cart = { items: [], subtotal: 0, itemCount: 0 };
    updateCartUI();
    
    // Show success page
    const app = document.getElementById('app');
    app.innerHTML = `
      <div class="max-w-lg mx-auto px-4 py-16 text-center">
        <div class="w-24 h-24 bg-gradient-to-br from-green-400 to-emerald-600 rounded-full flex items-center justify-center mx-auto mb-6 shadow-lg shadow-green-200" style="animation: bounceIn 0.6s ease">
          <i class="fas fa-check text-4xl text-white"></i>
        </div>
        <h1 class="text-3xl font-extrabold text-gray-900 mb-3">Commande confirmée! 🎉</h1>
        <p class="text-gray-600 mb-2">Merci pour votre achat</p>
        <p class="text-lg font-bold text-indigo-600 mb-2">${order.orderNumber}</p>
        <p class="text-gray-500 text-sm mb-8">Un email de confirmation vous a été envoyé</p>
        
        <div class="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 mb-8 text-left">
          <div class="space-y-3 text-sm">
            <div class="flex justify-between"><span class="text-gray-500">Total payé</span><span class="font-bold text-green-600">${formatPrice(order.totalAmount)}</span></div>
            <div class="flex justify-between"><span class="text-gray-500">Livraison</span><span class="font-medium">${order.shippingAddress.street}, ${order.shippingAddress.city}</span></div>
            <div class="flex justify-between"><span class="text-gray-500">Délai estimé</span><span class="font-medium">2-3 jours ouvrés</span></div>
          </div>
        </div>
        
        <div class="flex flex-col sm:flex-row gap-3 justify-center">
          <button onclick="navigate('orders')" class="px-6 py-3 bg-indigo-600 text-white rounded-xl font-semibold hover:bg-indigo-700 transition-colors">
            <i class="fas fa-shopping-bag mr-2"></i>Mes commandes
          </button>
          <button onclick="navigate('products')" class="px-6 py-3 bg-white border-2 border-gray-200 text-gray-700 rounded-xl font-semibold hover:border-indigo-300 transition-colors">
            Continuer mes achats
          </button>
        </div>
      </div>
    `;
  } else {
    showToast(paymentRes.error || 'Paiement refusé', 'error');
    if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fas fa-lock"></i> Réessayer le paiement'; }
  }
}

async function renderOrders() {
  if (!Store.isAuthenticated()) { navigate('login'); return; }
  
  const res = await API.get('/orders', true);
  const { data: orderList = [], meta = {} } = res;
  
  const app = document.getElementById('app');
  app.innerHTML = `
    <div class="max-w-4xl mx-auto px-4 py-8">
      <div class="flex items-center justify-between mb-8">
        <div>
          <h1 class="text-2xl font-bold text-gray-900">Mes Commandes</h1>
          <p class="text-gray-500 text-sm mt-1">${orderList.length} commande${orderList.length !== 1 ? 's' : ''} au total</p>
        </div>
        <button onclick="navigate('products')" class="px-5 py-2.5 bg-indigo-600 text-white rounded-xl text-sm font-semibold hover:bg-indigo-700 transition-colors flex items-center gap-2">
          <i class="fas fa-shopping-bag text-xs"></i> Continuer mes achats
        </button>
      </div>
      
      ${orderList.length === 0 ? `
        <div class="text-center py-20 bg-white rounded-2xl border border-gray-100">
          <div class="w-20 h-20 bg-indigo-100 rounded-full flex items-center justify-center mx-auto mb-5">
            <i class="fas fa-shopping-bag text-3xl text-indigo-300"></i>
          </div>
          <h3 class="font-bold text-gray-800 text-lg mb-2">Aucune commande</h3>
          <p class="text-gray-500 text-sm mb-6">Vous n'avez pas encore passé de commande</p>
          <button onclick="navigate('products')" class="px-6 py-2.5 bg-indigo-600 text-white rounded-xl text-sm font-semibold">
            Découvrir nos produits
          </button>
        </div>
      ` : `
        <div class="space-y-4">
          ${orderList.map(order => `
            <div class="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden hover:shadow-md transition-shadow">
              <!-- Order Header -->
              <div class="flex flex-col sm:flex-row items-start sm:items-center justify-between p-5 border-b border-gray-100 gap-3">
                <div class="flex items-center gap-4">
                  <div>
                    <p class="font-bold text-gray-900">${order.orderNumber}</p>
                    <p class="text-xs text-gray-500 mt-0.5">${formatDate(order.createdAt)}</p>
                  </div>
                </div>
                <div class="flex items-center gap-3">
                  ${getStatusBadge(order.status)}
                  ${getPaymentBadge(order.paymentStatus)}
                  <span class="font-bold text-gray-900">${formatPrice(order.totalAmount)}</span>
                </div>
              </div>
              
              <!-- Order Items Preview -->
              <div class="px-5 py-4 flex items-center gap-3">
                <div class="flex -space-x-2">
                  ${order.items.slice(0, 3).map(item => `
                    <div class="w-10 h-10 rounded-lg overflow-hidden border-2 border-white shadow-sm">
                      <img src="${item.productImage || 'https://via.placeholder.com/40'}" class="w-full h-full object-cover" alt="${item.productName}">
                    </div>
                  `).join('')}
                  ${order.items.length > 3 ? `<div class="w-10 h-10 rounded-lg bg-gray-100 border-2 border-white shadow-sm flex items-center justify-center text-xs font-semibold text-gray-600">+${order.items.length - 3}</div>` : ''}
                </div>
                <div class="flex-1">
                  <p class="text-sm text-gray-700 font-medium">${order.items[0].productName}${order.items.length > 1 ? ` et ${order.items.length - 1} autre${order.items.length > 2 ? 's' : ''}` : ''}</p>
                  <p class="text-xs text-gray-500">${order.items.reduce((sum, i) => sum + i.quantity, 0)} article${order.items.reduce((sum, i) => sum + i.quantity, 0) > 1 ? 's' : ''}</p>
                </div>
                <button onclick="navigate('order', {id: '${order.id}'})" class="px-4 py-2 text-sm text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors font-medium">
                  Détails <i class="fas fa-chevron-right text-xs ml-1"></i>
                </button>
              </div>
            </div>
          `).join('')}
        </div>
      `}
    </div>
  `;
}

async function renderOrderDetail(params = {}) {
  if (!Store.isAuthenticated()) { navigate('login'); return; }
  
  const res = await API.get(`/orders/${params.id}`, true);
  if (!res.success) {
    showToast(res.error, 'error');
    navigate('orders');
    return;
  }
  
  const order = res.data;
  const app = document.getElementById('app');
  
  app.innerHTML = `
    <div class="max-w-4xl mx-auto px-4 py-8">
      <div class="flex items-center gap-3 mb-8">
        <button onclick="navigate('orders')" class="p-2 text-gray-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors">
          <i class="fas fa-arrow-left"></i>
        </button>
        <div>
          <h1 class="text-2xl font-bold text-gray-900">${order.orderNumber}</h1>
          <p class="text-gray-500 text-sm">${formatDate(order.createdAt)}</p>
        </div>
        <div class="ml-auto flex gap-2">
          ${getStatusBadge(order.status)}
          ${getPaymentBadge(order.paymentStatus)}
        </div>
      </div>
      
      <!-- Progress Tracker -->
      <div class="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 mb-6">
        <div class="flex items-center justify-between relative">
          <div class="absolute left-0 right-0 top-5 h-0.5 bg-gray-200 -z-0"></div>
          ${['pending', 'processing', 'confirmed', 'shipped', 'delivered'].map((s, i) => {
            const statusOrder = ['pending', 'processing', 'confirmed', 'shipped', 'delivered'];
            const currentIdx = statusOrder.indexOf(order.status);
            const isCompleted = statusOrder.indexOf(s) <= currentIdx && !['cancelled', 'refunded'].includes(order.status);
            const isCurrent = s === order.status;
            const labels = ['Commande passée', 'En préparation', 'Confirmée', 'Expédiée', 'Livrée'];
            return `
              <div class="flex flex-col items-center z-10">
                <div class="w-10 h-10 rounded-full flex items-center justify-center border-2 ${isCompleted ? 'bg-indigo-600 border-indigo-600' : 'bg-white border-gray-200'} shadow-sm transition-all">
                  <i class="fas fa-check text-xs ${isCompleted ? 'text-white' : 'text-gray-300'}"></i>
                </div>
                <p class="text-xs font-medium mt-2 ${isCurrent ? 'text-indigo-600' : isCompleted ? 'text-gray-700' : 'text-gray-400'} hidden sm:block text-center max-w-16">${labels[i]}</p>
              </div>
            `;
          }).join('')}
        </div>
      </div>
      
      <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
        <!-- Items -->
        <div class="md:col-span-2 bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
          <div class="p-5 border-b border-gray-100">
            <h2 class="font-bold text-gray-900">Articles (${order.items.length})</h2>
          </div>
          <div class="divide-y divide-gray-50">
            ${order.items.map(item => `
              <div class="flex gap-4 p-5">
                <div class="w-16 h-16 rounded-xl overflow-hidden flex-shrink-0 bg-gray-100">
                  <img src="${item.productImage || 'https://via.placeholder.com/64'}" class="w-full h-full object-cover" alt="${item.productName}">
                </div>
                <div class="flex-1">
                  <p class="font-semibold text-gray-900">${item.productName}</p>
                  <p class="text-xs text-gray-500 font-mono mt-0.5">SKU: ${item.productSku}</p>
                  <p class="text-sm text-gray-600 mt-1">Qté: ${item.quantity} × ${formatPrice(item.unitPrice)}</p>
                </div>
                <div class="text-indigo-600 font-bold">${formatPrice(item.totalPrice)}</div>
              </div>
            `).join('')}
          </div>
        </div>
        
        <!-- Summary -->
        <div class="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
          <h2 class="font-bold text-gray-900 mb-4">Récapitulatif</h2>
          <div class="space-y-3 text-sm">
            <div class="flex justify-between"><span class="text-gray-500">Sous-total</span><span class="font-medium">${formatPrice(order.subtotal)}</span></div>
            <div class="flex justify-between"><span class="text-gray-500">Livraison</span><span class="font-medium">${order.shippingCost === 0 ? 'Gratuite' : formatPrice(order.shippingCost)}</span></div>
            <div class="flex justify-between"><span class="text-gray-500">TVA</span><span class="font-medium">${formatPrice(order.taxAmount)}</span></div>
            ${order.discountAmount > 0 ? `<div class="flex justify-between text-green-600"><span>Réduction</span><span class="font-medium">-${formatPrice(order.discountAmount)}</span></div>` : ''}
            <div class="border-t pt-3 flex justify-between font-bold text-base"><span>Total</span><span class="text-indigo-600">${formatPrice(order.totalAmount)}</span></div>
          </div>
        </div>
        
        <!-- Shipping Address -->
        <div class="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
          <h2 class="font-bold text-gray-900 mb-4">Adresse de livraison</h2>
          <div class="text-sm text-gray-700 space-y-1">
            <p class="font-semibold">${order.shippingAddress.firstName} ${order.shippingAddress.lastName}</p>
            <p>${order.shippingAddress.street}</p>
            <p>${order.shippingAddress.zipCode} ${order.shippingAddress.city}</p>
            <p>${order.shippingAddress.country}</p>
            ${order.shippingAddress.phone ? `<p class="text-gray-500"><i class="fas fa-phone text-xs mr-1"></i>${order.shippingAddress.phone}</p>` : ''}
          </div>
        </div>
      </div>
      
      <!-- Actions -->
      ${['pending', 'processing'].includes(order.status) ? `
        <div class="mt-6 flex gap-4 justify-end">
          <button onclick="cancelOrder('${order.id}')" class="px-6 py-3 border-2 border-red-200 text-red-600 rounded-xl text-sm font-semibold hover:bg-red-50 transition-colors flex items-center gap-2">
            <i class="fas fa-times"></i> Annuler la commande
          </button>
        </div>
      ` : ''}
    </div>
  `;
}

async function cancelOrder(orderId) {
  if (!confirm('Êtes-vous sûr de vouloir annuler cette commande?')) return;
  const res = await API.post(`/orders/${orderId}/cancel`, {}, true);
  if (res.success) {
    showToast('Commande annulée', 'success');
    navigate('order', { id: orderId });
  } else {
    showToast(res.error, 'error');
  }
}

async function renderLogin() {
  if (Store.isAuthenticated()) { navigate('home'); return; }
  
  const app = document.getElementById('app');
  app.innerHTML = `
    <div class="min-h-screen flex items-center justify-center py-16 px-4">
      <div class="w-full max-w-md">
        <div class="bg-white rounded-3xl shadow-xl border border-gray-100 overflow-hidden">
          <div class="bg-gradient-to-br from-indigo-600 to-purple-700 p-8 text-white text-center">
            <div class="w-16 h-16 bg-white/20 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <i class="fas fa-user-circle text-3xl text-white/90"></i>
            </div>
            <h1 class="text-2xl font-extrabold">Bon retour!</h1>
            <p class="text-indigo-200 text-sm mt-1">Connectez-vous à votre compte</p>
          </div>
          
          <div class="p-8">
            <!-- Demo accounts -->
            <div class="bg-indigo-50 rounded-2xl p-4 mb-6 border border-indigo-100">
              <p class="text-xs font-bold text-indigo-700 uppercase tracking-wider mb-3">Comptes de démo</p>
              <div class="space-y-2">
                <button onclick="fillLogin('admin@boutique.com', 'admin123')" class="w-full text-left text-xs bg-white rounded-xl px-3 py-2.5 hover:bg-indigo-50 transition-colors flex items-center gap-2 border border-indigo-100">
                  <i class="fas fa-shield-alt text-purple-500 w-4"></i>
                  <div><strong class="text-gray-800">Admin:</strong> <span class="text-gray-600">admin@boutique.com / admin123</span></div>
                </button>
                <button onclick="fillLogin('alice@example.com', 'user123')" class="w-full text-left text-xs bg-white rounded-xl px-3 py-2.5 hover:bg-indigo-50 transition-colors flex items-center gap-2 border border-indigo-100">
                  <i class="fas fa-user text-indigo-500 w-4"></i>
                  <div><strong class="text-gray-800">User:</strong> <span class="text-gray-600">alice@example.com / user123</span></div>
                </button>
              </div>
            </div>
            
            <form id="loginForm" onsubmit="handleLogin(event)">
              <div class="space-y-4">
                <div>
                  <label class="block text-sm font-semibold text-gray-700 mb-1.5">Email</label>
                  <input id="loginEmail" type="email" placeholder="votre@email.com"
                    class="w-full px-4 py-3 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-100 focus:border-indigo-300 outline-none transition-all" required>
                </div>
                <div>
                  <div class="flex items-center justify-between mb-1.5">
                    <label class="text-sm font-semibold text-gray-700">Mot de passe</label>
                    <button type="button" class="text-xs text-indigo-600 hover:underline">Mot de passe oublié?</button>
                  </div>
                  <input id="loginPassword" type="password" placeholder="••••••••"
                    class="w-full px-4 py-3 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-100 focus:border-indigo-300 outline-none transition-all" required>
                </div>
              </div>
              
              <button type="submit" id="loginBtn"
                class="w-full mt-6 py-3.5 bg-gradient-to-r from-indigo-600 to-purple-600 text-white rounded-xl font-bold hover:from-indigo-700 hover:to-purple-700 transition-all shadow-lg shadow-indigo-200">
                Se connecter
              </button>
            </form>
            
            <p class="text-center mt-5 text-sm text-gray-600">
              Pas de compte? <button onclick="navigate('register')" class="text-indigo-600 font-semibold hover:underline">S'inscrire gratuitement</button>
            </p>
          </div>
        </div>
      </div>
    </div>
  `;
}

function fillLogin(email, password) {
  document.getElementById('loginEmail').value = email;
  document.getElementById('loginPassword').value = password;
}

async function handleLogin(e) {
  e.preventDefault();
  const btn = document.getElementById('loginBtn');
  const email = document.getElementById('loginEmail').value;
  const password = document.getElementById('loginPassword').value;
  
  btn.disabled = true;
  btn.innerHTML = '<div class="inline-block w-5 h-5 border-2 border-white border-t-transparent rounded-full" style="animation: spin 1s linear infinite;"></div>';
  
  const res = await API.post('/auth/login', { email, password });
  
  btn.disabled = false;
  btn.innerHTML = 'Se connecter';
  
  if (res.success) {
    Store.setAuth(res.data.user, res.data.accessToken, res.data.refreshToken);
    showToast(res.message, 'success');
    navigate('home');
  } else {
    showToast(res.error || 'Erreur de connexion', 'error');
  }
}

async function renderRegister() {
  if (Store.isAuthenticated()) { navigate('home'); return; }
  
  const app = document.getElementById('app');
  app.innerHTML = `
    <div class="min-h-screen flex items-center justify-center py-16 px-4">
      <div class="w-full max-w-md">
        <div class="bg-white rounded-3xl shadow-xl border border-gray-100 overflow-hidden">
          <div class="bg-gradient-to-br from-indigo-600 to-purple-700 p-8 text-white text-center">
            <div class="w-16 h-16 bg-white/20 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <i class="fas fa-user-plus text-3xl text-white/90"></i>
            </div>
            <h1 class="text-2xl font-extrabold">Créer un compte</h1>
            <p class="text-indigo-200 text-sm mt-1">Rejoignez notre communauté</p>
          </div>
          
          <div class="p-8">
            <form id="registerForm" onsubmit="handleRegister(event)">
              <div class="grid grid-cols-2 gap-4 mb-4">
                <div>
                  <label class="block text-sm font-semibold text-gray-700 mb-1.5">Prénom *</label>
                  <input id="regFirstName" type="text" placeholder="Jean"
                    class="w-full px-4 py-3 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-100 focus:border-indigo-300 outline-none" required>
                </div>
                <div>
                  <label class="block text-sm font-semibold text-gray-700 mb-1.5">Nom *</label>
                  <input id="regLastName" type="text" placeholder="Dupont"
                    class="w-full px-4 py-3 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-100 focus:border-indigo-300 outline-none" required>
                </div>
              </div>
              
              <div class="mb-4">
                <label class="block text-sm font-semibold text-gray-700 mb-1.5">Email *</label>
                <input id="regEmail" type="email" placeholder="jean.dupont@example.com"
                  class="w-full px-4 py-3 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-100 focus:border-indigo-300 outline-none" required>
              </div>
              
              <div class="mb-4">
                <label class="block text-sm font-semibold text-gray-700 mb-1.5">Mot de passe *</label>
                <input id="regPassword" type="password" placeholder="Minimum 8 caractères"
                  class="w-full px-4 py-3 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-100 focus:border-indigo-300 outline-none" required minlength="8">
                <p class="text-xs text-gray-400 mt-1.5">Au moins 8 caractères, incluant lettres et chiffres</p>
              </div>
              
              <div class="mb-6">
                <label class="flex items-start gap-2 text-sm text-gray-600">
                  <input type="checkbox" required class="mt-0.5 rounded">
                  <span>J'accepte les <a href="#" class="text-indigo-600 hover:underline">conditions générales</a> et la <a href="#" class="text-indigo-600 hover:underline">politique de confidentialité</a></span>
                </label>
              </div>
              
              <button type="submit" id="registerBtn"
                class="w-full py-3.5 bg-gradient-to-r from-indigo-600 to-purple-600 text-white rounded-xl font-bold hover:from-indigo-700 hover:to-purple-700 transition-all shadow-lg shadow-indigo-200">
                Créer mon compte
              </button>
            </form>
            
            <p class="text-center mt-5 text-sm text-gray-600">
              Déjà un compte? <button onclick="navigate('login')" class="text-indigo-600 font-semibold hover:underline">Se connecter</button>
            </p>
          </div>
        </div>
      </div>
    </div>
  `;
}

async function handleRegister(e) {
  e.preventDefault();
  const btn = document.getElementById('registerBtn');
  
  btn.disabled = true;
  btn.innerHTML = '<div class="inline-block w-5 h-5 border-2 border-white border-t-transparent rounded-full" style="animation: spin 1s linear infinite;"></div>';
  
  const res = await API.post('/auth/register', {
    firstName: document.getElementById('regFirstName').value,
    lastName: document.getElementById('regLastName').value,
    email: document.getElementById('regEmail').value,
    password: document.getElementById('regPassword').value,
  });
  
  btn.disabled = false;
  btn.innerHTML = 'Créer mon compte';
  
  if (res.success) {
    Store.setAuth(res.data.user, res.data.accessToken, res.data.refreshToken);
    showToast(res.message, 'success');
    navigate('home');
  } else {
    showToast(res.error || 'Erreur inscription', 'error');
  }
}

async function renderProfile() {
  if (!Store.isAuthenticated()) { navigate('login'); return; }
  
  const res = await API.get('/auth/me', true);
  const user = res.data || Store.state.user;
  const app = document.getElementById('app');
  
  app.innerHTML = `
    <div class="max-w-2xl mx-auto px-4 py-8">
      <h1 class="text-2xl font-bold text-gray-900 mb-8">Mon Profil</h1>
      
      <div class="bg-white rounded-3xl shadow-sm border border-gray-100 overflow-hidden">
        <!-- Profile Header -->
        <div class="bg-gradient-to-br from-indigo-600 to-purple-700 p-8 text-white text-center">
          <div class="w-24 h-24 rounded-full mx-auto mb-4 overflow-hidden bg-white/20 border-4 border-white/30">
            ${user.avatar ? `<img src="${user.avatar}" class="w-full h-full object-cover">` : `<div class="w-full h-full flex items-center justify-center text-3xl font-bold">${user.firstName[0]}${user.lastName[0]}</div>`}
          </div>
          <h2 class="text-2xl font-bold">${user.firstName} ${user.lastName}</h2>
          <p class="text-indigo-200">${user.email}</p>
          <span class="inline-block mt-2 bg-white/20 text-white text-xs font-bold px-3 py-1 rounded-full uppercase">
            ${user.role === 'admin' ? '👑 Administrateur' : '👤 Membre'}
          </span>
        </div>
        
        <div class="p-8">
          <form onsubmit="updateProfile(event)">
            <div class="grid grid-cols-2 gap-4 mb-4">
              <div>
                <label class="block text-sm font-semibold text-gray-700 mb-1.5">Prénom</label>
                <input id="profFirstName" type="text" value="${user.firstName}"
                  class="w-full px-4 py-3 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-100 focus:border-indigo-300 outline-none">
              </div>
              <div>
                <label class="block text-sm font-semibold text-gray-700 mb-1.5">Nom</label>
                <input id="profLastName" type="text" value="${user.lastName}"
                  class="w-full px-4 py-3 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-100 focus:border-indigo-300 outline-none">
              </div>
            </div>
            <div class="mb-4">
              <label class="block text-sm font-semibold text-gray-700 mb-1.5">Email</label>
              <input type="email" value="${user.email}" disabled
                class="w-full px-4 py-3 border border-gray-100 bg-gray-50 rounded-xl text-sm text-gray-500 cursor-not-allowed">
            </div>
            <button type="submit" class="px-6 py-3 bg-indigo-600 text-white rounded-xl font-semibold hover:bg-indigo-700 transition-colors">
              Mettre à jour
            </button>
          </form>
          
          <hr class="my-6 border-gray-100">
          
          <div class="flex flex-wrap gap-4">
            <button onclick="navigate('orders')" class="flex items-center gap-2 px-5 py-3 bg-blue-50 text-blue-700 rounded-xl text-sm font-semibold hover:bg-blue-100 transition-colors">
              <i class="fas fa-shopping-bag"></i> Mes commandes
            </button>
            <button onclick="navigate('wishlist')" class="flex items-center gap-2 px-5 py-3 bg-pink-50 text-pink-700 rounded-xl text-sm font-semibold hover:bg-pink-100 transition-colors">
              <i class="fas fa-heart"></i> Ma wishlist
            </button>
            ${user.role === 'admin' ? `<button onclick="navigate('admin')" class="flex items-center gap-2 px-5 py-3 bg-purple-50 text-purple-700 rounded-xl text-sm font-semibold hover:bg-purple-100 transition-colors">
              <i class="fas fa-shield-alt"></i> Dashboard Admin
            </button>` : ''}
          </div>
          
          <hr class="my-6 border-gray-100">
          <div class="flex items-center justify-between">
            <span class="text-sm text-gray-500">Membre depuis le ${formatDate(user.createdAt)}</span>
            <button onclick="logout()" class="flex items-center gap-2 px-4 py-2 text-sm text-red-600 hover:bg-red-50 rounded-lg transition-colors">
              <i class="fas fa-sign-out-alt"></i> Déconnexion
            </button>
          </div>
        </div>
      </div>
    </div>
  `;
}

async function updateProfile(e) {
  e.preventDefault();
  const res = await API.patch('/auth/me', {
    firstName: document.getElementById('profFirstName').value,
    lastName: document.getElementById('profLastName').value,
  }, true);
  
  if (res.success) {
    Store.state.user = { ...Store.state.user, ...res.data };
    Store.save();
    updateAuthUI();
    showToast('Profil mis à jour!', 'success');
  } else {
    showToast(res.error, 'error');
  }
}

async function renderWishlist() {
  if (!Store.isAuthenticated()) { navigate('login'); return; }
  
  await loadWishlist();
  const wishlist = Store.state.wishlist;
  const app = document.getElementById('app');
  
  app.innerHTML = `
    <div class="max-w-5xl mx-auto px-4 py-8">
      <h1 class="text-2xl font-bold text-gray-900 mb-8 flex items-center gap-3">
        <i class="fas fa-heart text-red-500"></i> Ma Wishlist 
        <span class="text-base font-normal text-gray-500">(${wishlist.length} article${wishlist.length !== 1 ? 's' : ''})</span>
      </h1>
      
      ${wishlist.length === 0 ? `
        <div class="text-center py-20 bg-white rounded-2xl border border-gray-100">
          <i class="fas fa-heart text-4xl text-gray-200 mb-4"></i>
          <h3 class="font-bold text-gray-800 text-lg mb-2">Votre wishlist est vide</h3>
          <p class="text-gray-500 text-sm mb-6">Ajoutez des produits que vous aimez pour les retrouver facilement</p>
          <button onclick="navigate('products')" class="px-6 py-2.5 bg-indigo-600 text-white rounded-xl text-sm font-semibold">Explorer le catalogue</button>
        </div>
      ` : `
        <div class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
          ${wishlist.map(item => item.product ? renderProductCard(item.product, true) : '').join('')}
        </div>
      `}
    </div>
  `;
}

async function renderAdmin() {
  if (!Store.isAdmin()) { navigate('home'); return; }
  
  const [dashRes, usersRes] = await Promise.all([
    API.get('/analytics/dashboard', true),
    API.get('/analytics/users', true),
  ]);
  
  const dash = dashRes.data || {};
  const usersData = usersRes.data || {};
  const app = document.getElementById('app');
  
  app.innerHTML = `
    <div class="max-w-7xl mx-auto px-4 py-8">
      <!-- Admin Header -->
      <div class="flex items-center justify-between mb-8">
        <div>
          <h1 class="text-2xl font-bold text-gray-900 flex items-center gap-3">
            <div class="w-10 h-10 bg-gradient-to-br from-purple-500 to-indigo-600 rounded-xl flex items-center justify-center shadow-md">
              <i class="fas fa-shield-alt text-white text-sm"></i>
            </div>
            Dashboard Admin
          </h1>
          <p class="text-gray-500 text-sm mt-1">Vue d'ensemble de votre boutique</p>
        </div>
        <div class="flex gap-3">
          <button onclick="renderAdminTab('products')" class="px-4 py-2.5 bg-white border border-gray-200 text-sm font-medium text-gray-700 rounded-xl hover:border-indigo-300 hover:text-indigo-600 transition-all flex items-center gap-2">
            <i class="fas fa-box text-indigo-500"></i> Produits
          </button>
          <button onclick="renderAdminTab('orders')" class="px-4 py-2.5 bg-white border border-gray-200 text-sm font-medium text-gray-700 rounded-xl hover:border-indigo-300 hover:text-indigo-600 transition-all flex items-center gap-2">
            <i class="fas fa-shopping-bag text-blue-500"></i> Commandes
          </button>
        </div>
      </div>
      
      <!-- KPI Cards -->
      <div class="grid grid-cols-2 md:grid-cols-4 gap-5 mb-8">
        ${[
          { label: 'Revenus totaux', value: formatPrice(dash.totalRevenue || 0), icon: 'fa-euro-sign', color: 'bg-green-500', bg: 'bg-green-50', text: 'text-green-600', change: dash.revenueChange || 0 },
          { label: 'Commandes', value: dash.totalOrders || 0, icon: 'fa-shopping-bag', color: 'bg-blue-500', bg: 'bg-blue-50', text: 'text-blue-600', change: dash.ordersChange || 0 },
          { label: 'Produits actifs', value: dash.totalProducts || 0, icon: 'fa-box', color: 'bg-purple-500', bg: 'bg-purple-50', text: 'text-purple-600', change: null },
          { label: 'Utilisateurs', value: dash.totalUsers || 0, icon: 'fa-users', color: 'bg-orange-500', bg: 'bg-orange-50', text: 'text-orange-600', change: null },
        ].map(kpi => `
          <div class="bg-white rounded-2xl shadow-sm border border-gray-100 p-5">
            <div class="flex items-center justify-between mb-3">
              <p class="text-sm text-gray-500 font-medium">${kpi.label}</p>
              <div class="w-10 h-10 ${kpi.bg} rounded-xl flex items-center justify-center">
                <i class="fas ${kpi.icon} ${kpi.text}"></i>
              </div>
            </div>
            <p class="text-2xl font-extrabold text-gray-900">${kpi.value}</p>
            ${kpi.change !== null ? `
              <p class="text-xs mt-2 flex items-center gap-1 ${kpi.change >= 0 ? 'text-green-600' : 'text-red-500'}">
                <i class="fas fa-arrow-${kpi.change >= 0 ? 'up' : 'down'} text-xs"></i>
                ${Math.abs(kpi.change).toFixed(1)}% ce mois
              </p>
            ` : ''}
          </div>
        `).join('')}
      </div>
      
      <!-- Charts & Recent Orders -->
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
        <!-- Sales Chart -->
        <div class="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
          <h2 class="font-bold text-gray-900 mb-5 flex items-center gap-2">
            <i class="fas fa-chart-line text-indigo-500"></i> Ventes (7 derniers jours)
          </h2>
          <div class="space-y-3" id="salesChartContainer">
            ${(dash.salesByDay || []).map(day => {
              const maxRev = Math.max(...(dash.salesByDay || []).map(d => d.revenue), 1);
              const pct = Math.round((day.revenue / maxRev) * 100);
              return `
                <div class="flex items-center gap-3">
                  <span class="text-xs text-gray-500 w-20 flex-shrink-0">${day.label || day.date}</span>
                  <div class="flex-1 bg-gray-100 rounded-full h-2.5 overflow-hidden">
                    <div class="h-full rounded-full bg-gradient-to-r from-indigo-500 to-purple-500 transition-all duration-500" style="width: ${pct}%"></div>
                  </div>
                  <span class="text-xs font-semibold text-gray-700 w-24 text-right">${formatPrice(day.revenue)}</span>
                </div>
              `;
            }).join('')}
          </div>
        </div>
        
        <!-- Orders by Status -->
        <div class="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
          <h2 class="font-bold text-gray-900 mb-5 flex items-center gap-2">
            <i class="fas fa-chart-pie text-indigo-500"></i> Statuts des commandes
          </h2>
          <div class="space-y-3">
            ${(dash.ordersByStatus || []).map(s => `
              <div class="flex items-center justify-between">
                <div class="flex items-center gap-3">
                  <div class="w-3 h-3 rounded-full" style="background:${s.color}"></div>
                  <span class="text-sm text-gray-700">${s.label}</span>
                </div>
                <div class="flex items-center gap-3">
                  <div class="w-32 bg-gray-100 rounded-full h-2 overflow-hidden">
                    <div class="h-full rounded-full transition-all" style="width: ${dash.totalOrders ? Math.round(s.count/dash.totalOrders*100) : 0}%; background:${s.color}"></div>
                  </div>
                  <span class="text-sm font-bold text-gray-900 w-6 text-right">${s.count}</span>
                </div>
              </div>
            `).join('')}
          </div>
        </div>
      </div>
      
      <!-- Top Products & Low Stock -->
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
        <!-- Top Products -->
        <div class="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
          <h2 class="font-bold text-gray-900 mb-5 flex items-center gap-2">
            <i class="fas fa-trophy text-yellow-500"></i> Top Produits
          </h2>
          <div class="space-y-4">
            ${(dash.topProducts || []).map((item, i) => `
              <div class="flex items-center gap-3">
                <span class="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold ${i === 0 ? 'bg-yellow-100 text-yellow-700' : i === 1 ? 'bg-gray-100 text-gray-600' : 'bg-orange-50 text-orange-600'}">${i + 1}</span>
                <img src="${item.product.image}" class="w-10 h-10 rounded-xl object-cover">
                <div class="flex-1 min-w-0">
                  <p class="text-sm font-semibold text-gray-900 truncate">${item.product.name}</p>
                  <p class="text-xs text-gray-500">${item.sales} ventes</p>
                </div>
                <span class="text-sm font-bold text-indigo-600">${formatPrice(item.revenue)}</span>
              </div>
            `).join('')}
          </div>
        </div>
        
        <!-- Low Stock Alert -->
        <div class="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
          <h2 class="font-bold text-gray-900 mb-5 flex items-center gap-2">
            <i class="fas fa-exclamation-triangle text-orange-500"></i> Stock faible (≤10)
          </h2>
          ${(dash.lowStockProducts || []).length === 0 ? '<p class="text-sm text-gray-500 text-center py-6">✅ Tous les stocks sont OK</p>' : `
            <div class="space-y-3">
              ${(dash.lowStockProducts || []).map(p => `
                <div class="flex items-center gap-3 p-3 bg-orange-50 rounded-xl border border-orange-100">
                  <img src="${p.image}" class="w-10 h-10 rounded-lg object-cover">
                  <div class="flex-1 min-w-0">
                    <p class="text-sm font-semibold text-gray-900 truncate">${p.name}</p>
                    <p class="text-xs font-mono text-gray-500">${p.sku}</p>
                  </div>
                  <span class="text-sm font-bold ${p.stock === 0 ? 'text-red-600 bg-red-100' : 'text-orange-700 bg-orange-100'} px-2.5 py-1 rounded-full">${p.stock === 0 ? 'Épuisé' : p.stock + ' restant'}</span>
                </div>
              `).join('')}
            </div>
          `}
        </div>
      </div>
      
      <!-- Recent Orders Table -->
      <div class="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden mb-8">
        <div class="flex items-center justify-between p-6 border-b border-gray-100">
          <h2 class="font-bold text-gray-900 flex items-center gap-2">
            <i class="fas fa-clock text-indigo-500"></i> Dernières commandes
          </h2>
          <button onclick="renderAdminTab('orders')" class="text-sm text-indigo-600 hover:underline">Voir tout →</button>
        </div>
        <div class="overflow-x-auto">
          <table class="w-full">
            <thead class="bg-gray-50">
              <tr>
                <th class="px-5 py-3 text-left text-xs font-bold text-gray-500 uppercase tracking-wider">Commande</th>
                <th class="px-5 py-3 text-left text-xs font-bold text-gray-500 uppercase tracking-wider">Client</th>
                <th class="px-5 py-3 text-left text-xs font-bold text-gray-500 uppercase tracking-wider">Total</th>
                <th class="px-5 py-3 text-left text-xs font-bold text-gray-500 uppercase tracking-wider">Statut</th>
                <th class="px-5 py-3 text-left text-xs font-bold text-gray-500 uppercase tracking-wider">Paiement</th>
                <th class="px-5 py-3 text-left text-xs font-bold text-gray-500 uppercase tracking-wider">Date</th>
                <th class="px-5 py-3"></th>
              </tr>
            </thead>
            <tbody class="divide-y divide-gray-50">
              ${(dash.recentOrders || []).map(o => `
                <tr class="hover:bg-gray-50 transition-colors">
                  <td class="px-5 py-4">
                    <span class="font-mono text-xs font-semibold text-gray-900 bg-gray-100 px-2 py-1 rounded">${o.orderNumber}</span>
                  </td>
                  <td class="px-5 py-4">
                    <div class="flex items-center gap-2">
                      ${o.user?.avatar ? `<img src="${o.user.avatar}" class="w-7 h-7 rounded-full object-cover">` : '<div class="w-7 h-7 bg-indigo-100 rounded-full flex items-center justify-center"><i class="fas fa-user text-indigo-400 text-xs"></i></div>'}
                      <span class="text-sm text-gray-700">${o.user ? `${o.user.firstName} ${o.user.lastName}` : 'Anonyme'}</span>
                    </div>
                  </td>
                  <td class="px-5 py-4"><span class="font-bold text-gray-900">${formatPrice(o.totalAmount)}</span></td>
                  <td class="px-5 py-4">${getStatusBadge(o.status)}</td>
                  <td class="px-5 py-4">${getPaymentBadge(o.paymentStatus)}</td>
                  <td class="px-5 py-4"><span class="text-xs text-gray-500">${formatDateShort(o.createdAt)}</span></td>
                  <td class="px-5 py-4">
                    <button onclick="showOrderStatusModal('${o.id}', '${o.status}')" class="text-xs text-indigo-600 hover:bg-indigo-50 px-2.5 py-1.5 rounded-lg transition-colors font-medium">
                      Modifier
                    </button>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    </div>
    
    <!-- Modal for status update -->
    <div id="statusModal" class="hidden fixed inset-0 bg-black/50 z-50 flex items-center justify-center backdrop-blur-sm">
      <div class="bg-white rounded-2xl shadow-2xl p-6 w-80">
        <h3 class="font-bold text-gray-900 mb-4">Modifier le statut</h3>
        <input type="hidden" id="modalOrderId">
        <select id="modalOrderStatus" class="w-full px-4 py-3 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-100 outline-none mb-4">
          <option value="pending">En attente</option>
          <option value="processing">En traitement</option>
          <option value="confirmed">Confirmée</option>
          <option value="shipped">Expédiée</option>
          <option value="delivered">Livrée</option>
          <option value="cancelled">Annulée</option>
        </select>
        <div class="flex gap-3">
          <button onclick="document.getElementById('statusModal').classList.add('hidden')" class="flex-1 py-2.5 border border-gray-200 rounded-xl text-sm font-medium text-gray-700 hover:bg-gray-50">Annuler</button>
          <button onclick="updateOrderStatus()" class="flex-1 py-2.5 bg-indigo-600 text-white rounded-xl text-sm font-semibold hover:bg-indigo-700 transition-colors">Confirmer</button>
        </div>
      </div>
    </div>
  `;
}

function showOrderStatusModal(orderId, currentStatus) {
  document.getElementById('modalOrderId').value = orderId;
  document.getElementById('modalOrderStatus').value = currentStatus;
  document.getElementById('statusModal').classList.remove('hidden');
}

async function updateOrderStatus() {
  const orderId = document.getElementById('modalOrderId').value;
  const status = document.getElementById('modalOrderStatus').value;
  
  const res = await API.patch(`/orders/${orderId}/status`, { status }, true);
  if (res.success) {
    showToast(res.message, 'success');
    document.getElementById('statusModal').classList.add('hidden');
    renderAdmin();
  } else {
    showToast(res.error, 'error');
  }
}

async function renderAdminTab(tab) {
  if (tab === 'products') {
    await renderAdminProducts();
  } else if (tab === 'orders') {
    await renderAdminOrders();
  }
}

async function renderAdminProducts() {
  const res = await API.get('/products?limit=50', true);
  const prods = res.data || [];
  const app = document.getElementById('app');
  
  app.innerHTML = `
    <div class="max-w-7xl mx-auto px-4 py-8">
      <div class="flex items-center justify-between mb-8">
        <div class="flex items-center gap-3">
          <button onclick="renderAdmin()" class="p-2 text-gray-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors"><i class="fas fa-arrow-left"></i></button>
          <h1 class="text-2xl font-bold text-gray-900">Gestion des Produits</h1>
          <span class="bg-indigo-100 text-indigo-700 px-3 py-1 rounded-full text-sm font-semibold">${prods.length} produits</span>
        </div>
        <button onclick="showProductForm()" class="px-5 py-2.5 bg-indigo-600 text-white rounded-xl text-sm font-bold hover:bg-indigo-700 transition-colors flex items-center gap-2">
          <i class="fas fa-plus"></i> Ajouter un produit
        </button>
      </div>
      
      <div id="productFormContainer" class="hidden mb-8"></div>
      
      <div class="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
        <div class="overflow-x-auto">
          <table class="w-full">
            <thead class="bg-gray-50">
              <tr>
                <th class="px-5 py-3.5 text-left text-xs font-bold text-gray-500 uppercase">Produit</th>
                <th class="px-5 py-3.5 text-left text-xs font-bold text-gray-500 uppercase">Prix</th>
                <th class="px-5 py-3.5 text-left text-xs font-bold text-gray-500 uppercase">Stock</th>
                <th class="px-5 py-3.5 text-left text-xs font-bold text-gray-500 uppercase">Statut</th>
                <th class="px-5 py-3.5 text-left text-xs font-bold text-gray-500 uppercase">Note</th>
                <th class="px-5 py-3.5 text-xs font-bold text-gray-500 uppercase">Actions</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-gray-50">
              ${prods.map(p => `
                <tr class="hover:bg-gray-50 transition-colors group">
                  <td class="px-5 py-4">
                    <div class="flex items-center gap-3">
                      <img src="${p.images[0]?.url}" class="w-12 h-12 rounded-xl object-cover">
                      <div>
                        <p class="font-semibold text-gray-900 text-sm">${p.name}</p>
                        <p class="text-xs font-mono text-gray-400">${p.sku}</p>
                      </div>
                    </div>
                  </td>
                  <td class="px-5 py-4">
                    <span class="font-bold text-gray-900">${formatPrice(p.price)}</span>
                    ${p.compareAtPrice ? `<p class="text-xs price-discount">${formatPrice(p.compareAtPrice)}</p>` : ''}
                  </td>
                  <td class="px-5 py-4">
                    <span class="font-semibold ${p.stock === 0 ? 'text-red-600' : p.stock <= 10 ? 'text-orange-600' : 'text-green-600'}">${p.stock}</span>
                  </td>
                  <td class="px-5 py-4">
                    <span class="px-2.5 py-1 text-xs font-semibold rounded-full ${p.isActive ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-600'}">${p.isActive ? 'Actif' : 'Inactif'}</span>
                    ${p.isFeatured ? '<span class="ml-1 px-2.5 py-1 text-xs font-semibold rounded-full bg-indigo-100 text-indigo-700">Vedette</span>' : ''}
                  </td>
                  <td class="px-5 py-4">
                    <div class="flex items-center gap-1">
                      <span class="text-yellow-400">★</span>
                      <span class="text-sm font-semibold">${p.rating}</span>
                      <span class="text-xs text-gray-400">(${p.reviewCount})</span>
                    </div>
                  </td>
                  <td class="px-5 py-4">
                    <div class="flex items-center gap-1">
                      <button onclick="navigate('product', {id: '${p.slug || p.id}'})" class="p-1.5 text-gray-400 hover:text-blue-500 hover:bg-blue-50 rounded-lg transition-colors" title="Voir">
                        <i class="fas fa-eye text-sm"></i>
                      </button>
                      <button onclick="toggleProductStatus('${p.id}', ${!p.isActive})" class="p-1.5 ${p.isActive ? 'text-gray-400 hover:text-orange-500 hover:bg-orange-50' : 'text-gray-400 hover:text-green-500 hover:bg-green-50'} rounded-lg transition-colors" title="${p.isActive ? 'Désactiver' : 'Activer'}">
                        <i class="fas fa-${p.isActive ? 'eye-slash' : 'eye'} text-sm"></i>
                      </button>
                      <button onclick="deleteProduct('${p.id}', '${p.name}')" class="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors" title="Supprimer">
                        <i class="fas fa-trash-alt text-sm"></i>
                      </button>
                    </div>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `;
}

function showProductForm() {
  const container = document.getElementById('productFormContainer');
  if (!container) return;
  
  container.classList.remove('hidden');
  container.innerHTML = `
    <div class="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
      <h3 class="font-bold text-gray-900 mb-5">Nouveau Produit</h3>
      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        <input id="pName" placeholder="Nom du produit *" class="px-4 py-3 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-100 outline-none">
        <input id="pSku" placeholder="SKU (référence) *" class="px-4 py-3 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-100 outline-none">
        <input id="pPrice" type="number" placeholder="Prix (€) *" class="px-4 py-3 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-100 outline-none">
        <input id="pComparePrice" type="number" placeholder="Ancien prix (€)" class="px-4 py-3 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-100 outline-none">
        <input id="pStock" type="number" placeholder="Stock *" class="px-4 py-3 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-100 outline-none">
        <select id="pCategory" class="px-4 py-3 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-100 outline-none">
          <option value="">Choisir une catégorie *</option>
          ${Store.state.categories.map(c => `<option value="${c.id}">${c.name}</option>`).join('')}
        </select>
        <input id="pImage" placeholder="URL de l'image principale" class="md:col-span-2 px-4 py-3 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-100 outline-none">
        <textarea id="pDesc" placeholder="Description du produit" rows="3" class="md:col-span-2 px-4 py-3 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-100 outline-none resize-none"></textarea>
        <input id="pTags" placeholder="Tags (séparés par virgules)" class="md:col-span-2 px-4 py-3 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-100 outline-none">
      </div>
      <div class="flex gap-3 mt-5">
        <button onclick="saveNewProduct()" class="px-6 py-2.5 bg-indigo-600 text-white rounded-xl text-sm font-semibold hover:bg-indigo-700 transition-colors">
          <i class="fas fa-save mr-2"></i>Créer le produit
        </button>
        <button onclick="document.getElementById('productFormContainer').classList.add('hidden')" class="px-6 py-2.5 bg-gray-100 text-gray-700 rounded-xl text-sm font-medium hover:bg-gray-200 transition-colors">Annuler</button>
      </div>
    </div>
  `;
}

async function saveNewProduct() {
  const name = document.getElementById('pName')?.value?.trim();
  const sku = document.getElementById('pSku')?.value?.trim();
  const price = parseFloat(document.getElementById('pPrice')?.value || '0');
  const stock = parseInt(document.getElementById('pStock')?.value || '0');
  const categoryId = document.getElementById('pCategory')?.value;
  const image = document.getElementById('pImage')?.value?.trim();
  
  if (!name || !sku || !price || !categoryId) {
    showToast('Veuillez remplir tous les champs obligatoires', 'error');
    return;
  }
  
  const compareAtPrice = parseFloat(document.getElementById('pComparePrice')?.value || '0') || undefined;
  const description = document.getElementById('pDesc')?.value?.trim() || '';
  const tagsStr = document.getElementById('pTags')?.value?.trim() || '';
  const tags = tagsStr ? tagsStr.split(',').map(t => t.trim()).filter(Boolean) : [];
  
  const res = await API.post('/products', { name, sku, price, compareAtPrice, stock, categoryId, description, tags, images: image ? [image] : [], isActive: true }, true);
  
  if (res.success) {
    showToast('Produit créé avec succès!', 'success');
    renderAdminProducts();
  } else {
    showToast(res.error, 'error');
  }
}

async function toggleProductStatus(productId, isActive) {
  const res = await API.put(`/products/${productId}`, { isActive }, true);
  if (res.success) {
    showToast(isActive ? 'Produit activé' : 'Produit désactivé', 'success');
    renderAdminProducts();
  } else {
    showToast(res.error, 'error');
  }
}

async function deleteProduct(productId, productName) {
  if (!confirm(`Supprimer "${productName}"? Cette action est irréversible.`)) return;
  const res = await API.delete(`/products/${productId}`, true);
  if (res.success) {
    showToast('Produit supprimé', 'success');
    renderAdminProducts();
  } else {
    showToast(res.error, 'error');
  }
}

async function renderAdminOrders() {
  const res = await API.get('/orders?limit=50', true);
  const orderList = res.data || [];
  const app = document.getElementById('app');
  
  app.innerHTML = `
    <div class="max-w-7xl mx-auto px-4 py-8">
      <div class="flex items-center gap-3 mb-8">
        <button onclick="renderAdmin()" class="p-2 text-gray-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg"><i class="fas fa-arrow-left"></i></button>
        <h1 class="text-2xl font-bold text-gray-900">Gestion des Commandes</h1>
        <span class="bg-blue-100 text-blue-700 px-3 py-1 rounded-full text-sm font-semibold">${orderList.length} commandes</span>
      </div>
      
      <div class="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
        <div class="overflow-x-auto">
          <table class="w-full">
            <thead class="bg-gray-50">
              <tr>
                ${['Commande', 'Client', 'Articles', 'Total', 'Statut', 'Paiement', 'Date', 'Actions'].map(h => `<th class="px-4 py-3.5 text-left text-xs font-bold text-gray-500 uppercase">${h}</th>`).join('')}
              </tr>
            </thead>
            <tbody class="divide-y divide-gray-50">
              ${orderList.map(o => `
                <tr class="hover:bg-gray-50 transition-colors">
                  <td class="px-4 py-4"><span class="font-mono text-xs font-bold text-gray-900 bg-gray-100 px-2 py-1 rounded">${o.orderNumber}</span></td>
                  <td class="px-4 py-4">
                    <div class="flex items-center gap-2">
                      ${o.user?.avatar ? `<img src="${o.user.avatar}" class="w-7 h-7 rounded-full object-cover">` : '<div class="w-7 h-7 bg-gray-100 rounded-full flex items-center justify-center"><i class="fas fa-user text-gray-400 text-xs"></i></div>'}
                      <div>
                        <p class="text-xs font-semibold text-gray-900">${o.user ? `${o.user.firstName} ${o.user.lastName}` : 'Inconnu'}</p>
                        <p class="text-xs text-gray-400">${o.user?.email || ''}</p>
                      </div>
                    </div>
                  </td>
                  <td class="px-4 py-4"><span class="text-xs text-gray-600">${o.items.reduce((s, i) => s + i.quantity, 0)} articles</span></td>
                  <td class="px-4 py-4"><span class="font-bold text-sm text-gray-900">${formatPrice(o.totalAmount)}</span></td>
                  <td class="px-4 py-4">${getStatusBadge(o.status)}</td>
                  <td class="px-4 py-4">${getPaymentBadge(o.paymentStatus)}</td>
                  <td class="px-4 py-4"><span class="text-xs text-gray-500">${formatDateShort(o.createdAt)}</span></td>
                  <td class="px-4 py-4">
                    <button onclick="showOrderStatusModal('${o.id}', '${o.status}')" class="px-3 py-1.5 text-xs text-indigo-600 bg-indigo-50 hover:bg-indigo-100 rounded-lg font-semibold transition-colors">
                      Modifier
                    </button>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    </div>
    
    <div id="statusModal" class="hidden fixed inset-0 bg-black/50 z-50 flex items-center justify-center backdrop-blur-sm">
      <div class="bg-white rounded-2xl shadow-2xl p-6 w-80">
        <h3 class="font-bold text-gray-900 mb-4">Modifier le statut</h3>
        <input type="hidden" id="modalOrderId">
        <select id="modalOrderStatus" class="w-full px-4 py-3 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-100 outline-none mb-4">
          <option value="pending">En attente</option>
          <option value="processing">En traitement</option>
          <option value="confirmed">Confirmée</option>
          <option value="shipped">Expédiée</option>
          <option value="delivered">Livrée</option>
          <option value="cancelled">Annulée</option>
        </select>
        <div class="flex gap-3">
          <button onclick="document.getElementById('statusModal').classList.add('hidden')" class="flex-1 py-2.5 border border-gray-200 rounded-xl text-sm text-gray-700">Annuler</button>
          <button onclick="updateOrderStatus()" class="flex-1 py-2.5 bg-indigo-600 text-white rounded-xl text-sm font-semibold">Confirmer</button>
        </div>
      </div>
    </div>
  `;
}

async function logout() {
  await API.post('/auth/logout', {}, true);
  Store.clearAuth();
  showToast('À bientôt! 👋', 'info');
  navigate('home');
}

function render404() {
  const app = document.getElementById('app');
  app.innerHTML = `
    <div class="min-h-screen flex items-center justify-center text-center p-8">
      <div>
        <div class="text-8xl font-black text-gray-200 mb-4">404</div>
        <h2 class="text-2xl font-bold text-gray-800 mb-3">Page introuvable</h2>
        <p class="text-gray-500 mb-8">Cette page n'existe pas ou a été déplacée.</p>
        <button onclick="navigate('home')" class="px-8 py-3 bg-indigo-600 text-white rounded-xl font-semibold hover:bg-indigo-700 transition-colors">
          Retour à l'accueil
        </button>
      </div>
    </div>
  `;
}

function updateFooterCategories(cats) {
  const el = document.getElementById('footerCategories');
  if (el) {
    el.innerHTML = cats.map(cat => `
      <li><button onclick="navigate('products', {category: '${cat.slug}'})" class="hover:text-white transition-colors">${cat.name}</button></li>
    `).join('');
  }
}

// ─── INIT ─────────────────────────────────────────────────────
async function init() {
  Store.init();
  updateAuthUI();
  
  // Load initial route from hash
  const hash = window.location.hash.slice(1) || 'home';
  await navigate(hash);
  
  // Handle browser back/forward
  window.addEventListener('hashchange', async () => {
    const route = window.location.hash.slice(1) || 'home';
    await navigate(route);
  });
  
  // Load footer categories
  const catsRes = await API.get('/categories');
  if (catsRes.data) {
    Store.state.categories = catsRes.data;
    updateFooterCategories(catsRes.data);
  }
}

// Override navigate to update URL hash
const originalNavigate = navigate;
window.navigate = async function(route, params = {}) {
  // Store params in history state for back navigation
  history.pushState({ route, params }, '', `#${route}`);
  currentRoute = route;
  routeParams = params;
  await originalNavigate(route, params);
};

// Start the app
init();
