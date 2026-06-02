// ── Auth helpers ─────────────────────────────────────────────────
function getToken()   { return localStorage.getItem('pharma_token'); }
function getUser()    { const u = localStorage.getItem('pharma_user'); return u ? JSON.parse(u) : null; }
function isLoggedIn() { return !!getToken(); }
function isAdmin()    { const u = getUser(); return u && u.role === 'admin'; }

function authHeaders() {
  return { 'Content-Type': 'application/json', 'Authorization': `Bearer ${getToken()}` };
}

function logout() {
  localStorage.removeItem('pharma_token');
  localStorage.removeItem('pharma_user');
  window.location.href = 'index.html';
}

// ── Update nav with login/logout ──────────────────────────────────
function updateNav() {
  const user = getUser();
  const navLinks = document.querySelector('.nav-links');
  if (!navLinks) return;

  // Remove old auth links
  navLinks.querySelectorAll('.auth-nav').forEach(el => el.remove());

  if (user) {
    navLinks.insertAdjacentHTML('beforeend', `
      <li class="auth-nav"><a href="orders.html">My Orders</a></li>
      ${user.role === 'admin' ? '<li class="auth-nav"><a href="admin/">Admin</a></li>' : ''}
      <li class="auth-nav"><a href="#" onclick="logout()" style="color:var(--accent);">Logout (${user.name.split(' ')[0]})</a></li>
    `);
  } else {
    navLinks.insertAdjacentHTML('beforeend', `
      <li class="auth-nav"><a href="login.html">Login</a></li>
      <li class="auth-nav"><a href="register.html">Register</a></li>
    `);
  }
}

// ── Cart ──────────────────────────────────────────────────────────
let cart = JSON.parse(localStorage.getItem('pharmacyCart')) || [];

document.addEventListener('DOMContentLoaded', () => {
  updateCartCount();
  updateNav();
});

function saveCart() {
  localStorage.setItem('pharmacyCart', JSON.stringify(cart));
  updateCartCount();
}

function addToCart(productId) {
  const product = products.find(p => p.id === productId);
  if (!product) return;
  const existing = cart.find(i => i.id === productId);
  if (existing) { existing.quantity += 1; }
  else { cart.push({ ...product, quantity: 1 }); }
  saveCart();
  alert(`${product.name} has been added to your cart.`);
}

function updateCartCount() {
  const el = document.getElementById('cart-count');
  if (el) {
    const total = cart.reduce((s, i) => s + i.quantity, 0);
    el.textContent = total;
    el.style.display = total > 0 ? 'flex' : 'none';
  }
}

function createProductCard(product) {
  return `
    <article class="product-card">
      <a href="product-detail.html?id=${product.id}">
        <img src="${product.image}" alt="${product.name}" class="product-image" loading="lazy">
      </a>
      <div class="product-info">
        <span class="product-category">${product.category}</span>
        <h3 class="product-title">
          <a href="product-detail.html?id=${product.id}">${product.name}</a>
        </h3>
        <p class="product-price">$${product.price.toFixed(2)}</p>
        <button class="btn btn-primary btn-add-cart" onclick="addToCart(${product.id})" aria-label="Add ${product.name} to cart">
          <i class="fa-solid fa-cart-plus"></i> Add to Cart
        </button>
      </div>
    </article>`;
}

// ── Checkout  ─────────────────────────────────────────────────────
async function submitOrderToServer() {
  const TAX_RATE = 0.05;
  const SHIPPING = 5.99;
  const subtotal = cart.reduce((s, i) => s + i.price * i.quantity, 0);
  const total    = +(subtotal + subtotal * TAX_RATE + SHIPPING).toFixed(2);

  const payload = {
    shipping: {
      firstName: document.getElementById('firstName')?.value,
      lastName:  document.getElementById('lastName')?.value,
      address:   document.getElementById('address')?.value,
      city:      document.getElementById('city')?.value,
      zip:       document.getElementById('zip')?.value,
    },
    payment: { cardNumber: document.getElementById('cardNumber')?.value },
    items:   cart.map(i => ({ id: i.id, name: i.name, price: i.price, quantity: i.quantity })),
    total,
  };

  const res = await fetch('/api/orders', {
    method:  'POST',
    headers: authHeaders(),
    body:    JSON.stringify(payload),
  });

  return res.json();
}
