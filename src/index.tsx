// ============================================================
// MAIN APP - E-commerce Platform with Hono
// ============================================================

import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { logger } from 'hono/logger';
import { serveStatic } from 'hono/cloudflare-workers';

// Routes
import authRouter from './routes/auth.js';
import productsRouter from './routes/products.js';
import categoriesRouter from './routes/categories.js';
import cartRouter from './routes/cart.js';
import ordersRouter from './routes/orders.js';
import paymentsRouter from './routes/payments.js';
import analyticsRouter from './routes/analytics.js';
import reviewsRouter, { wishlistRouter } from './routes/reviews.js';

const app = new Hono();

// ─── GLOBAL MIDDLEWARE ────────────────────────────────────────
app.use('*', cors({
  origin: '*',
  allowMethods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowHeaders: ['Content-Type', 'Authorization'],
}));

// ─── STATIC FILES ─────────────────────────────────────────────
app.use('/static/*', serveStatic({ root: './public' }));

// ─── API ROUTES ───────────────────────────────────────────────
app.route('/api/auth', authRouter);
app.route('/api/products', productsRouter);
app.route('/api/categories', categoriesRouter);
app.route('/api/cart', cartRouter);
app.route('/api/orders', ordersRouter);
app.route('/api/payments', paymentsRouter);
app.route('/api/analytics', analyticsRouter);
app.route('/api/reviews', reviewsRouter);
app.route('/api/wishlist', wishlistRouter);

// ─── HEALTH CHECK ─────────────────────────────────────────────
app.get('/api/health', (c) => c.json({ 
  status: 'OK', 
  timestamp: new Date().toISOString(),
  version: '1.0.0',
  services: { api: 'running', database: 'in-memory', cache: 'in-memory' }
}));

// ─── API DOCS ─────────────────────────────────────────────────
app.get('/api', (c) => c.json({
  name: 'ShopWave API',
  version: '1.0.0',
  description: 'API E-commerce complète',
  endpoints: {
    auth: { base: '/api/auth', routes: ['POST /register', 'POST /login', 'POST /refresh', 'POST /logout', 'GET /me', 'PATCH /me'] },
    products: { base: '/api/products', routes: ['GET /', 'GET /featured', 'GET /search', 'GET /:id', 'POST / (admin)', 'PUT /:id (admin)', 'DELETE /:id (admin)'] },
    categories: { base: '/api/categories', routes: ['GET /', 'GET /:slug', 'POST / (admin)', 'PUT /:id (admin)', 'DELETE /:id (admin)'] },
    cart: { base: '/api/cart', routes: ['GET /', 'POST /items', 'PUT /items/:id', 'DELETE /items/:id', 'DELETE /', 'POST /apply-coupon'] },
    orders: { base: '/api/orders', routes: ['GET /', 'GET /:id', 'POST /', 'PATCH /:id/status (admin)', 'POST /:id/cancel'] },
    payments: { base: '/api/payments', routes: ['POST /create-intent', 'POST /confirm', 'POST /webhook', 'POST /refund/:id (admin)'] },
    analytics: { base: '/api/analytics', routes: ['GET /dashboard (admin)', 'GET /users (admin)', 'GET /products (admin)'] },
    reviews: { base: '/api/reviews', routes: ['GET /product/:id', 'POST /', 'DELETE /:id'] },
    wishlist: { base: '/api/wishlist', routes: ['GET /', 'POST /:productId', 'DELETE /:productId'] },
  },
  demoAccounts: {
    admin: { email: 'admin@boutique.com', password: 'admin123', role: 'admin' },
    user: { email: 'alice@example.com', password: 'user123', role: 'user' }
  }
}));

// ─── FRONTEND SPA ─────────────────────────────────────────────
// Servir l'application frontend pour toutes les routes non-API
app.get('*', (c) => {
  return c.html(getHTML());
});

function getHTML(): string {
  return `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>ShopWave - Boutique E-commerce</title>
  <meta name="description" content="Découvrez notre sélection de produits premium - Électronique, Mode, Maison & plus">
  
  <!-- CSS Frameworks -->
  <script src="https://cdn.tailwindcss.com"></script>
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@fortawesome/fontawesome-free@6.5.0/css/all.min.css">
  
  <script>
    tailwind.config = {
      theme: {
        extend: {
          colors: {
            primary: { 50: '#f0f4ff', 100: '#e0e9ff', 200: '#c4d1ff', 300: '#a1b4ff', 400: '#7c8fff', 500: '#5c6bff', 600: '#4a54e8', 700: '#3b44cc', 800: '#2e37a8', 900: '#1e2570' },
            secondary: { 500: '#f43f5e', 600: '#e11d48' }
          },
          fontFamily: { sans: ['Inter', 'system-ui', 'sans-serif'] },
          animation: {
            'fade-in': 'fadeIn 0.3s ease-out',
            'slide-up': 'slideUp 0.4s ease-out',
            'bounce-in': 'bounceIn 0.5s cubic-bezier(0.34, 1.56, 0.64, 1)',
          }
        }
      }
    }
  </script>
  
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800&display=swap');
    
    @keyframes fadeIn { from { opacity: 0 } to { opacity: 1 } }
    @keyframes slideUp { from { opacity: 0; transform: translateY(20px) } to { opacity: 1; transform: translateY(0) } }
    @keyframes bounceIn { from { opacity: 0; transform: scale(0.8) } to { opacity: 1; transform: scale(1) } }
    @keyframes spin { to { transform: rotate(360deg) } }
    @keyframes shimmer { 0% { background-position: -200% 0 } 100% { background-position: 200% 0 } }
    @keyframes cartBounce { 0%, 100% { transform: scale(1) } 50% { transform: scale(1.3) } }
    
    * { box-sizing: border-box; }
    body { font-family: 'Inter', system-ui, sans-serif; }
    
    .skeleton {
      background: linear-gradient(90deg, #f0f0f0 25%, #e0e0e0 50%, #f0f0f0 75%);
      background-size: 200% 100%;
      animation: shimmer 1.5s infinite;
    }
    
    .cart-badge-animate { animation: cartBounce 0.4s ease; }
    .fade-in { animation: fadeIn 0.3s ease-out; }
    .slide-up { animation: slideUp 0.4s ease-out; }
    
    .product-card:hover .product-overlay { opacity: 1; }
    .product-card:hover img { transform: scale(1.05); }
    
    /* Toast notifications */
    .toast { position: fixed; bottom: 1.5rem; right: 1.5rem; z-index: 9999; max-width: 380px; }
    .toast-item { padding: 0.875rem 1rem; border-radius: 0.75rem; margin-top: 0.5rem; display: flex; align-items: center; gap: 0.75rem; box-shadow: 0 10px 40px rgba(0,0,0,0.15); animation: slideUp 0.3s ease-out; backdrop-filter: blur(10px); }
    .toast-success { background: rgba(16, 185, 129, 0.95); color: white; }
    .toast-error { background: rgba(239, 68, 68, 0.95); color: white; }
    .toast-info { background: rgba(99, 102, 241, 0.95); color: white; }
    .toast-warning { background: rgba(245, 158, 11, 0.95); color: white; }
    
    /* Scrollbar */
    ::-webkit-scrollbar { width: 6px; height: 6px; }
    ::-webkit-scrollbar-track { background: #f1f5f9; }
    ::-webkit-scrollbar-thumb { background: #94a3b8; border-radius: 3px; }
    
    /* Modal backdrop */
    .modal-backdrop { animation: fadeIn 0.2s ease-out; }
    
    /* Star rating */
    .star { color: #e5e7eb; font-size: 1.1rem; }
    .star.filled { color: #f59e0b; }
    
    /* Price display */
    .price-discount { text-decoration: line-through; color: #9ca3af; font-size: 0.85em; }
    
    /* Status badges */
    .badge-pending { background: #fef3c7; color: #92400e; }
    .badge-processing { background: #dbeafe; color: #1e40af; }
    .badge-confirmed { background: #ede9fe; color: #5b21b6; }
    .badge-shipped { background: #e0e7ff; color: #3730a3; }
    .badge-delivered { background: #d1fae5; color: #065f46; }
    .badge-cancelled { background: #fee2e2; color: #991b1b; }
    .badge-refunded { background: #f3f4f6; color: #374151; }
    
    /* Sidebar */
    .sidebar-overlay { animation: fadeIn 0.2s; }
    
    /* Input focus */
    input:focus, textarea:focus, select:focus { outline: none; ring-color: #6366f1; }
    
    /* Quantity button */
    .qty-btn { width: 2rem; height: 2rem; display: flex; align-items: center; justify-content: center; border: 1px solid #e5e7eb; border-radius: 0.375rem; cursor: pointer; background: white; transition: all 0.2s; }
    .qty-btn:hover { background: #f3f4f6; border-color: #9ca3af; }
  </style>
</head>
<body class="bg-gray-50">

<!-- ═══════════════════════════════════════════════════════════
     NAVIGATION
═══════════════════════════════════════════════════════════ -->
<nav class="bg-white shadow-sm border-b border-gray-100 sticky top-0 z-40">
  <div class="max-w-7xl mx-auto px-4">
    <div class="flex items-center justify-between h-16">
      <!-- Logo -->
      <a href="#" onclick="navigate('home')" class="flex items-center gap-2 cursor-pointer">
        <div class="w-9 h-9 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-xl flex items-center justify-center shadow-md">
          <i class="fas fa-bolt text-white text-sm"></i>
        </div>
        <span class="text-xl font-bold bg-gradient-to-r from-indigo-600 to-purple-600 bg-clip-text text-transparent">ShopWave</span>
      </a>
      
      <!-- Search Bar -->
      <div class="hidden md:flex flex-1 max-w-lg mx-8 relative">
        <input type="text" id="searchInput" placeholder="Rechercher des produits..." 
          class="w-full pl-4 pr-10 py-2.5 bg-gray-100 border border-transparent rounded-xl text-sm focus:bg-white focus:border-indigo-300 focus:ring-2 focus:ring-indigo-100 transition-all"
          oninput="handleSearch(this.value)">
        <i class="fas fa-search absolute right-3 top-3 text-gray-400"></i>
        <div id="searchDropdown" class="hidden absolute top-full left-0 right-0 bg-white rounded-xl shadow-xl border border-gray-100 mt-1 z-50 overflow-hidden"></div>
      </div>
      
      <!-- Nav Actions -->
      <div class="flex items-center gap-1">
        <!-- Categories -->
        <button onclick="navigate('products')" class="hidden md:flex items-center gap-1.5 px-3 py-2 text-sm text-gray-600 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-all">
          <i class="fas fa-th-large"></i>
          <span>Catalogue</span>
        </button>
        
        <!-- Wishlist -->
        <button onclick="navigate('wishlist')" id="wishlistBtn" class="hidden md:flex items-center gap-1.5 px-3 py-2 text-sm text-gray-600 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all relative">
          <i class="fas fa-heart"></i>
          <span id="wishlistCount" class="hidden absolute -top-1 -right-1 bg-red-500 text-white text-xs rounded-full w-4 h-4 flex items-center justify-center font-bold">0</span>
        </button>
        
        <!-- Cart -->
        <button onclick="toggleCart()" class="flex items-center gap-1.5 px-3 py-2 text-sm text-gray-600 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-all relative">
          <i class="fas fa-shopping-bag text-lg"></i>
          <span id="cartCount" class="hidden absolute -top-1 -right-1 bg-indigo-600 text-white text-xs rounded-full min-w-[1.1rem] h-[1.1rem] flex items-center justify-center font-bold px-0.5">0</span>
        </button>
        
        <!-- User Menu -->
        <div class="relative" id="userMenuContainer">
          <button onclick="toggleUserMenu()" id="userMenuBtn" class="flex items-center gap-2 px-3 py-2 text-sm text-gray-600 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-all">
            <div id="userAvatar" class="w-7 h-7 bg-gray-200 rounded-full overflow-hidden flex items-center justify-center">
              <i class="fas fa-user text-gray-400 text-xs"></i>
            </div>
            <span id="userMenuText" class="hidden md:block">Connexion</span>
            <i class="fas fa-chevron-down text-xs"></i>
          </button>
          
          <div id="userDropdown" class="hidden absolute right-0 top-full mt-1 bg-white rounded-xl shadow-xl border border-gray-100 w-52 z-50 overflow-hidden py-1">
            <div id="guestMenuItems">
              <button onclick="navigate('login'); closeAllDropdowns()" class="w-full text-left px-4 py-2.5 text-sm text-gray-700 hover:bg-indigo-50 hover:text-indigo-600 flex items-center gap-2.5 transition-colors">
                <i class="fas fa-sign-in-alt w-4 text-indigo-500"></i> Se connecter
              </button>
              <button onclick="navigate('register'); closeAllDropdowns()" class="w-full text-left px-4 py-2.5 text-sm text-gray-700 hover:bg-indigo-50 hover:text-indigo-600 flex items-center gap-2.5 transition-colors">
                <i class="fas fa-user-plus w-4 text-green-500"></i> S'inscrire
              </button>
            </div>
            <div id="authMenuItems" class="hidden">
              <button onclick="navigate('profile'); closeAllDropdowns()" class="w-full text-left px-4 py-2.5 text-sm text-gray-700 hover:bg-indigo-50 hover:text-indigo-600 flex items-center gap-2.5 transition-colors">
                <i class="fas fa-user-circle w-4 text-indigo-500"></i> Mon Profil
              </button>
              <button onclick="navigate('orders'); closeAllDropdowns()" class="w-full text-left px-4 py-2.5 text-sm text-gray-700 hover:bg-indigo-50 hover:text-indigo-600 flex items-center gap-2.5 transition-colors">
                <i class="fas fa-shopping-bag w-4 text-blue-500"></i> Mes Commandes
              </button>
              <button onclick="navigate('wishlist'); closeAllDropdowns()" class="w-full text-left px-4 py-2.5 text-sm text-gray-700 hover:bg-indigo-50 hover:text-indigo-600 flex items-center gap-2.5 transition-colors">
                <i class="fas fa-heart w-4 text-red-500"></i> Ma Wishlist
              </button>
              <div id="adminMenuItem" class="hidden">
                <hr class="my-1 border-gray-100">
                <button onclick="navigate('admin'); closeAllDropdowns()" class="w-full text-left px-4 py-2.5 text-sm text-purple-700 hover:bg-purple-50 flex items-center gap-2.5 transition-colors">
                  <i class="fas fa-shield-alt w-4 text-purple-500"></i> Admin Dashboard
                </button>
              </div>
              <hr class="my-1 border-gray-100">
              <button onclick="logout()" class="w-full text-left px-4 py-2.5 text-sm text-red-600 hover:bg-red-50 flex items-center gap-2.5 transition-colors">
                <i class="fas fa-sign-out-alt w-4"></i> Déconnexion
              </button>
            </div>
          </div>
        </div>
        
        <!-- Mobile Menu Toggle -->
        <button onclick="toggleMobileMenu()" class="md:hidden p-2 text-gray-600 hover:bg-gray-100 rounded-lg">
          <i class="fas fa-bars"></i>
        </button>
      </div>
    </div>
  </div>
  
  <!-- Mobile Menu -->
  <div id="mobileMenu" class="hidden md:hidden bg-white border-t border-gray-100 px-4 py-3">
    <div class="flex items-center gap-2 bg-gray-100 rounded-xl px-4 py-2 mb-3">
      <i class="fas fa-search text-gray-400"></i>
      <input type="text" placeholder="Rechercher..." class="bg-transparent flex-1 text-sm outline-none" oninput="handleSearch(this.value)">
    </div>
    <button onclick="navigate('products'); closeMobileMenu()" class="w-full text-left py-2 text-sm text-gray-700 flex items-center gap-2">
      <i class="fas fa-th-large text-indigo-500 w-5"></i> Catalogue
    </button>
    <button onclick="navigate('orders'); closeMobileMenu()" class="w-full text-left py-2 text-sm text-gray-700 flex items-center gap-2">
      <i class="fas fa-shopping-bag text-blue-500 w-5"></i> Commandes
    </button>
  </div>
</nav>

<!-- ═══════════════════════════════════════════════════════════
     MAIN CONTENT
═══════════════════════════════════════════════════════════ -->
<main id="app" class="min-h-screen"></main>

<!-- ═══════════════════════════════════════════════════════════
     CART SIDEBAR
═══════════════════════════════════════════════════════════ -->
<div id="cartSidebar" class="hidden fixed inset-0 z-50">
  <div class="sidebar-overlay absolute inset-0 bg-black/50 backdrop-blur-sm" onclick="toggleCart()"></div>
  <div class="absolute right-0 top-0 h-full w-full max-w-md bg-white shadow-2xl flex flex-col transform transition-transform">
    
    <!-- Cart Header -->
    <div class="flex items-center justify-between p-5 border-b border-gray-100">
      <div class="flex items-center gap-3">
        <div class="w-9 h-9 bg-indigo-100 rounded-xl flex items-center justify-center">
          <i class="fas fa-shopping-bag text-indigo-600"></i>
        </div>
        <div>
          <h2 class="font-bold text-gray-900">Mon Panier</h2>
          <p class="text-xs text-gray-500" id="cartItemCountText">0 article</p>
        </div>
      </div>
      <button onclick="toggleCart()" class="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-all">
        <i class="fas fa-times text-lg"></i>
      </button>
    </div>
    
    <!-- Cart Items -->
    <div id="cartItems" class="flex-1 overflow-y-auto p-4 space-y-3"></div>
    
    <!-- Cart Footer -->
    <div id="cartFooter" class="hidden border-t border-gray-100 p-5 bg-gray-50/50">
      <div class="space-y-2 mb-4">
        <div class="flex justify-between text-sm text-gray-600">
          <span>Sous-total</span>
          <span id="cartSubtotal" class="font-medium text-gray-900">0,00 €</span>
        </div>
        <div class="flex justify-between text-sm text-gray-600">
          <span>Livraison</span>
          <span id="cartShipping" class="text-green-600 font-medium">Gratuite</span>
        </div>
        <div id="cartCouponRow" class="hidden flex justify-between text-sm text-green-600">
          <span id="cartCouponLabel">Réduction</span>
          <span id="cartCouponAmount">-0,00 €</span>
        </div>
        <hr class="border-gray-200">
        <div class="flex justify-between font-bold text-gray-900">
          <span>Total</span>
          <span id="cartTotal">0,00 €</span>
        </div>
      </div>
      
      <!-- Coupon Code -->
      <div class="mb-4">
        <div class="flex gap-2">
          <input type="text" id="couponInput" placeholder="Code promo" 
            class="flex-1 px-3 py-2 text-sm border border-gray-200 rounded-lg focus:ring-2 focus:ring-indigo-100 focus:border-indigo-300 outline-none">
          <button onclick="applyCoupon()" class="px-4 py-2 bg-gray-100 text-sm font-medium text-gray-700 rounded-lg hover:bg-gray-200 transition-colors">
            Appliquer
          </button>
        </div>
      </div>
      
      <button onclick="navigate('checkout'); toggleCart()" 
        class="w-full py-3.5 bg-gradient-to-r from-indigo-600 to-purple-600 text-white rounded-xl font-semibold hover:from-indigo-700 hover:to-purple-700 transition-all shadow-lg shadow-indigo-200 flex items-center justify-center gap-2">
        <i class="fas fa-lock text-sm"></i> Passer la commande
      </button>
      <button onclick="navigate('products'); toggleCart()" class="w-full mt-2 py-2.5 text-sm text-gray-600 hover:text-indigo-600 transition-colors">
        Continuer mes achats →
      </button>
    </div>
    
    <!-- Empty Cart -->
    <div id="emptyCart" class="flex-1 flex flex-col items-center justify-center p-8 text-center">
      <div class="w-20 h-20 bg-gray-100 rounded-full flex items-center justify-center mb-4">
        <i class="fas fa-shopping-bag text-3xl text-gray-300"></i>
      </div>
      <h3 class="font-semibold text-gray-800 mb-2">Votre panier est vide</h3>
      <p class="text-sm text-gray-500 mb-6">Découvrez nos produits et ajoutez-en à votre panier</p>
      <button onclick="navigate('products'); toggleCart()" class="px-6 py-2.5 bg-indigo-600 text-white rounded-xl text-sm font-medium hover:bg-indigo-700 transition-colors">
        Voir les produits
      </button>
    </div>
  </div>
</div>

<!-- ═══════════════════════════════════════════════════════════
     TOAST NOTIFICATIONS
═══════════════════════════════════════════════════════════ -->
<div id="toastContainer" class="toast pointer-events-none"></div>

<!-- ═══════════════════════════════════════════════════════════
     FOOTER
═══════════════════════════════════════════════════════════ -->
<footer class="bg-gray-900 text-white mt-16">
  <div class="max-w-7xl mx-auto px-4 py-12">
    <div class="grid grid-cols-1 md:grid-cols-4 gap-8 mb-10">
      <div>
        <div class="flex items-center gap-2 mb-4">
          <div class="w-8 h-8 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-lg flex items-center justify-center">
            <i class="fas fa-bolt text-white text-xs"></i>
          </div>
          <span class="font-bold text-lg">ShopWave</span>
        </div>
        <p class="text-gray-400 text-sm leading-relaxed">Votre boutique en ligne premium. Qualité garantie, livraison rapide.</p>
        <div class="flex gap-3 mt-4">
          <a href="#" class="w-8 h-8 bg-gray-800 hover:bg-indigo-600 rounded-lg flex items-center justify-center transition-colors"><i class="fab fa-facebook text-xs"></i></a>
          <a href="#" class="w-8 h-8 bg-gray-800 hover:bg-pink-600 rounded-lg flex items-center justify-center transition-colors"><i class="fab fa-instagram text-xs"></i></a>
          <a href="#" class="w-8 h-8 bg-gray-800 hover:bg-sky-500 rounded-lg flex items-center justify-center transition-colors"><i class="fab fa-twitter text-xs"></i></a>
        </div>
      </div>
      <div>
        <h4 class="font-semibold mb-4 text-sm uppercase tracking-wider text-gray-300">Catalogue</h4>
        <ul class="space-y-2 text-sm text-gray-400" id="footerCategories"></ul>
      </div>
      <div>
        <h4 class="font-semibold mb-4 text-sm uppercase tracking-wider text-gray-300">Aide & Support</h4>
        <ul class="space-y-2 text-sm text-gray-400">
          <li><a href="#" class="hover:text-white transition-colors">FAQ</a></li>
          <li><a href="#" class="hover:text-white transition-colors">Livraison & Retours</a></li>
          <li><a href="#" class="hover:text-white transition-colors">Suivi de commande</a></li>
          <li><a href="#" class="hover:text-white transition-colors">Contact</a></li>
        </ul>
      </div>
      <div>
        <h4 class="font-semibold mb-4 text-sm uppercase tracking-wider text-gray-300">Newsletter</h4>
        <p class="text-sm text-gray-400 mb-3">Recevez nos offres exclusives</p>
        <div class="flex gap-2">
          <input type="email" placeholder="votre@email.com" class="flex-1 px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-sm text-white placeholder-gray-500 focus:outline-none focus:border-indigo-500">
          <button class="px-3 py-2 bg-indigo-600 rounded-lg text-sm hover:bg-indigo-700 transition-colors">
            <i class="fas fa-paper-plane"></i>
          </button>
        </div>
        <div class="mt-4 flex items-center gap-2 text-xs text-gray-500">
          <i class="fas fa-lock text-green-500"></i>
          <span>Paiement 100% sécurisé</span>
        </div>
        <div class="mt-2 flex gap-2 items-center">
          <i class="fab fa-cc-visa text-2xl text-gray-400"></i>
          <i class="fab fa-cc-mastercard text-2xl text-gray-400"></i>
          <i class="fab fa-cc-paypal text-2xl text-gray-400"></i>
          <i class="fab fa-cc-stripe text-2xl text-gray-400"></i>
        </div>
      </div>
    </div>
    <div class="border-t border-gray-800 pt-6 flex flex-col md:flex-row items-center justify-between gap-4 text-sm text-gray-500">
      <span>© 2024 ShopWave. Tous droits réservés.</span>
      <div class="flex gap-4">
        <a href="#" class="hover:text-white transition-colors">CGV</a>
        <a href="#" class="hover:text-white transition-colors">Confidentialité</a>
        <a href="/api" class="hover:text-white transition-colors flex items-center gap-1"><i class="fas fa-code text-xs"></i> API Docs</a>
      </div>
    </div>
  </div>
</footer>

<script src="/static/app.js"></script>
</body>
</html>`;
}

export default app;
