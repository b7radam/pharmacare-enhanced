// products.js – fetches from backend API
let products = [];

async function loadProducts() {
  try {
    const res = await fetch('/api/products');
    products  = await res.json();
  } catch (err) { console.error('Could not load products:', err); }
}

async function fetchProduct(id) {
  const res = await fetch(`/api/products/${id}`);
  return res.ok ? res.json() : null;
}

async function fetchFeatured() {
  const res = await fetch('/api/products/featured');
  return res.json();
}

async function fetchCategories() {
  const res = await fetch('/api/categories');
  return res.json();
}

async function searchProducts(query = '', category = '') {
  const params = new URLSearchParams();
  if (query)    params.set('search',   query);
  if (category) params.set('category', category);
  const res = await fetch(`/api/products?${params}`);
  return res.json();
}
