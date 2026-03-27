# 🛒 ShopWave — Plateforme E-commerce Complète

> Application e-commerce professionnelle full-stack construite avec **Hono**, **TypeScript** et **Tailwind CSS**, déployable sur **Cloudflare Pages**.

---

## 🌐 URLs

| Environnement | URL |
|---|---|
| **Application** | `https://3000-isobd5y67qp6fmeej7ggw-3844e1b6.sandbox.novita.ai` |
| **API Docs** | `/api` |
| **Health Check** | `/api/health` |

---

## 🔐 Comptes de démonstration

| Rôle | Email | Mot de passe | Accès |
|---|---|---|---|
| 👑 **Admin** | `admin@boutique.com` | `admin123` | Dashboard complet + toutes fonctionnalités |
| 👤 **User** | `alice@example.com` | `user123` | Boutique + commandes |

---

## ✅ Fonctionnalités implémentées

### 🛍️ Boutique Client
- [x] **Page d'accueil** avec hero, catégories et produits vedettes
- [x] **Catalogue produits** avec grille responsive (16 produits + pagination)
- [x] **Filtres avancés** — catégorie, prix min/max, en stock, vedette
- [x] **Tri** — nouveautés, prix croissant/décroissant, mieux notés, populaires
- [x] **Recherche temps réel** avec autocomplete dropdown
- [x] **Page produit détaillée** avec galerie, avis, produits similaires
- [x] **Panier** — ajout, modification quantité, suppression, vidage
- [x] **Code promo** — BIENVENUE10 (-10%), LIVRAISON (livraison gratuite), PROMO20 (-20€)
- [x] **Wishlist** — ajouter/retirer, compteur navbar
- [x] **Checkout multi-étapes** avec formulaire d'adresse
- [x] **Simulation paiement Stripe** — carte `xxxx xxxx xxxx 0000` = paiement refusé
- [x] **Confirmation de commande** avec page de succès
- [x] **Historique commandes** avec tracking statut
- [x] **Détail commande** avec timeline de progression
- [x] **Annulation commande** (si statut pending/processing)
- [x] **Système d'avis** avec notes étoiles (1-5), vérification achat
- [x] **Profil utilisateur** — modification, avatar

### 👨‍💼 Dashboard Admin
- [x] **KPI Cards** — revenus, commandes, produits, utilisateurs avec évolution %
- [x] **Graphique ventes** — 7 derniers jours (bar chart)
- [x] **Répartition commandes** par statut avec progression
- [x] **Top 5 produits** par revenus
- [x] **Alertes stock faible** (≤10 unités)
- [x] **Tableau commandes récentes** avec modification statut
- [x] **Gestion produits** — liste, création, activation/désactivation, suppression
- [x] **Gestion commandes** — liste complète, modification statut (pending→delivered)

### 🔐 Authentification & Sécurité
- [x] **Inscription** avec validation email, mot de passe hashé (SHA-256 + salt)
- [x] **Connexion** avec gestion erreurs
- [x] **JWT Access Token** (15 min) + **Refresh Token** (7 jours)
- [x] **Auto-refresh** automatique du token expiré
- [x] **Route Guards** — routes privées, routes admin
- [x] **Déconnexion** avec révocation du refresh token

---

## 🗂️ Architecture du projet

```
webapp/
├── src/
│   ├── index.tsx              # Hono app entry + HTML frontend
│   ├── types/
│   │   └── index.ts           # TypeScript interfaces (User, Product, Order...)
│   ├── data/
│   │   └── store.ts           # In-memory data store (16 produits, 6 catégories)
│   ├── utils/
│   │   └── auth.ts            # JWT, hash password, helpers
│   ├── middleware/
│   │   └── auth.ts            # authMiddleware, adminMiddleware
│   └── routes/
│       ├── auth.ts            # POST /register, /login, /refresh, /logout, GET /me
│       ├── products.ts        # CRUD produits + search + pagination
│       ├── categories.ts      # CRUD catégories
│       ├── cart.ts            # Gestion panier + coupons
│       ├── orders.ts          # Création + gestion commandes
│       ├── payments.ts        # Simulation Stripe
│       ├── analytics.ts       # Dashboard admin stats
│       └── reviews.ts         # Avis + Wishlist
├── public/
│   └── static/
│       └── app.js             # SPA Frontend (Vanilla JS, ~4500 lignes)
├── ecosystem.config.cjs       # PM2 config
├── wrangler.jsonc             # Cloudflare Pages config
├── vite.config.ts             # Build config
└── package.json
```

---

## 🔌 API Endpoints

### Auth
```
POST /api/auth/register          Inscription
POST /api/auth/login             Connexion → { user, accessToken, refreshToken }
POST /api/auth/refresh           Renouveler le token
POST /api/auth/logout [auth]     Déconnexion
GET  /api/auth/me [auth]         Profil utilisateur
PATCH /api/auth/me [auth]        Modifier profil
POST /api/auth/change-password   Changer mot de passe
```

### Products
```
GET  /api/products               Liste (filtres: category, search, minPrice, maxPrice, sort, featured, inStock)
GET  /api/products/featured      Produits vedettes
GET  /api/products/search?q=     Autocomplete recherche
GET  /api/products/:id           Détail produit + reviews + catégorie
GET  /api/products/:id/related   Produits similaires
POST /api/products [admin]       Créer produit
PUT  /api/products/:id [admin]   Modifier produit
DELETE /api/products/:id [admin] Supprimer produit
PATCH /api/products/:id/stock    Mettre à jour stock
```

### Cart & Orders
```
GET/POST/PUT/DELETE /api/cart    Panier (auth)
POST /api/cart/apply-coupon      Appliquer code promo
GET  /api/orders                 Mes commandes (user) ou toutes (admin)
POST /api/orders                 Créer commande depuis panier
GET  /api/orders/:id             Détail commande
PATCH /api/orders/:id/status     Changer statut [admin]
POST /api/orders/:id/cancel      Annuler commande [user]
```

### Payments (Simulation Stripe)
```
POST /api/payments/create-intent   Créer PaymentIntent
POST /api/payments/confirm         Confirmer paiement
POST /api/payments/webhook         Webhook Stripe
POST /api/payments/refund/:id      Rembourser [admin]
```

### Analytics [admin]
```
GET /api/analytics/dashboard    KPIs + charts + top produits + alertes
GET /api/analytics/users        Stats utilisateurs
GET /api/analytics/products     Stats produits
```

### Reviews & Wishlist
```
GET  /api/reviews/product/:id   Avis d'un produit
POST /api/reviews [auth]        Publier un avis
DELETE /api/reviews/:id [auth]  Supprimer un avis
GET/POST/DELETE /api/wishlist   Wishlist (auth)
```

---

## 🗄️ Modèles de données

### User
```typescript
{ id, email, password(hash), firstName, lastName, role('user'|'admin'), isActive, avatar, createdAt }
```

### Product  
```typescript
{ id, name, slug, description, price, compareAtPrice, sku, stock, isActive, isFeatured, categoryId, images[], rating, reviewCount, tags[], createdAt }
```

### Order
```typescript
{ id, userId, orderNumber, status, paymentStatus, subtotal, shippingCost, taxAmount, discountAmount, totalAmount, shippingAddress, billingAddress, paymentMethod, items[], createdAt }
```

### Cart (in-memory per userId)
```typescript
{ id, userId, items[{productId, quantity, priceAtTime}], subtotal, itemCount }
```

---

## 🧪 Tests API rapides

```bash
# Health check
curl https://your-app.pages.dev/api/health

# Login admin
curl -X POST https://your-app.pages.dev/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@boutique.com","password":"admin123"}'

# Liste produits
curl "https://your-app.pages.dev/api/products?limit=5&sort=rating"

# Recherche
curl "https://your-app.pages.dev/api/products/search?q=iphone"
```

---

## 🚀 Démarrage local

### Prérequis
- Node.js 18+
- npm 8+

### Installation
```bash
git clone <repo>
cd webapp
npm install
```

### Développement
```bash
npm run build        # Build Vite
pm2 start ecosystem.config.cjs  # Démarrer avec PM2
# ou
npx wrangler pages dev dist --ip 0.0.0.0 --port 3000
```

### Production (Cloudflare Pages)
```bash
npm run build
npx wrangler pages deploy dist --project-name shopwave
```

---

## 💳 Simulation Paiement

En mode démo, le paiement est simulé:
- **Toute carte valide** → paiement accepté ✅
- **Carte se terminant par `0000`** → paiement refusé ❌

Codes promo disponibles:
| Code | Réduction | Min. commande |
|---|---|---|
| `BIENVENUE10` | -10% | 50€ |
| `LIVRAISON` | Livraison gratuite | 30€ |
| `PROMO20` | -20€ fixe | 100€ |

---

## 🔧 Stack Technique

| Couche | Technologie |
|---|---|
| **Framework** | [Hono](https://hono.dev/) v4 + TypeScript |
| **Build** | Vite + @hono/vite-build |
| **Runtime** | Cloudflare Pages/Workers |
| **Frontend** | Vanilla JS SPA + Tailwind CSS (CDN) |
| **Auth** | JWT (jose) — Access 15min + Refresh 7j |
| **Storage** | In-memory store (compatible D1 migration) |
| **Icons** | FontAwesome 6 (CDN) |
| **Process** | PM2 (développement) |

---

## 📈 Prochaines étapes (Production)

- [ ] Migrer vers **Cloudflare D1** (SQLite) pour persistance
- [ ] **Cloudflare KV** pour sessions et cache
- [ ] **Cloudflare R2** pour stockage images
- [ ] Intégrer **Stripe SDK** réel (remplacer la simulation)
- [ ] **Email** avec Resend ou SendGrid (confirmation commande)
- [ ] **Cloudflare Images** pour optimisation
- [ ] **Analytics** avec Cloudflare Analytics Engine
- [ ] **Rate Limiting** avec Cloudflare Workers
- [ ] Tests E2E avec Playwright
- [ ] PWA (Service Worker + manifest)

---

## 📝 Notes développeur

L'application utilise un **in-memory store** pour les données. Cela signifie que les données sont réinitialisées à chaque redémarrage. Pour la production, les interfaces TypeScript sont déjà définies pour migrer facilement vers D1.

**Architecture Clean:** Chaque route est dans son propre fichier, les middlewares sont séparés, les types sont centralisés dans `src/types/index.ts`.

---

*ShopWave — Construit avec ❤️ sur Cloudflare Workers + Hono*
