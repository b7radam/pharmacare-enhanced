// ================================================================
//  PharmaCare – Unit & Integration Tests
//  Run:  npm test
//  Uses: Jest + Supertest
// ================================================================

const request = require('supertest');
const app     = require('../server');

// ── Test helpers ─────────────────────────────────────────────────
const uniqueEmail = () => `test_${Date.now()}_${Math.random().toString(36).slice(2)}@test.com`;

let userToken   = '';
let adminToken  = '';
let testUserId  = null;
let testProductId = null;
let testOrderId = null;

// ================================================================
//  1. HEALTH CHECK
// ================================================================
describe('Health Check', () => {
  test('GET /api/health → 200 with status ok', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.version).toBe('2.0.0');
    expect(res.body.timestamp).toBeDefined();
  });
});

// ================================================================
//  2. AUTHENTICATION
// ================================================================
describe('Auth – Register', () => {
  test('Register with valid data → 201 with token', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Test User', email: uniqueEmail(), password: 'password123' });
    expect(res.status).toBe(201);
    expect(res.body.token).toBeDefined();
    expect(res.body.user.role).toBe('user');
    userToken  = res.body.token;
    testUserId = res.body.user.id;
  });

  test('Register with duplicate email → 400', async () => {
    const email = uniqueEmail();
    await request(app).post('/api/auth/register').send({ name: 'A', email, password: 'pass123' });
    const res = await request(app).post('/api/auth/register').send({ name: 'B', email, password: 'pass456' });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/already registered/i);
  });

  test('Register with short password → 400', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'User', email: uniqueEmail(), password: '123' });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/6 characters/i);
  });

  test('Register with invalid email → 400', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'User', email: 'not-an-email', password: 'password123' });
    expect(res.status).toBe(400);
  });

  test('Register with missing name → 400', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ email: uniqueEmail(), password: 'password123' });
    expect(res.status).toBe(400);
  });
});

describe('Auth – Login', () => {
  test('Admin login with correct credentials → 200 with token', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@pharmacare.com', password: 'admin123' });
    expect(res.status).toBe(200);
    expect(res.body.token).toBeDefined();
    expect(res.body.user.role).toBe('admin');
    adminToken = res.body.token;
  });

  test('Login with wrong password → 400', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@pharmacare.com', password: 'wrongpassword' });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/invalid/i);
  });

  test('Login with non-existent email → 400', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'nobody@example.com', password: 'password123' });
    expect(res.status).toBe(400);
  });

  test('Login with missing password → 400', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@pharmacare.com' });
    expect(res.status).toBe(400);
  });
});

describe('Auth – Me', () => {
  test('GET /api/auth/me with valid token → 200 with user data', async () => {
    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', 'Bearer ' + adminToken);
    expect(res.status).toBe(200);
    expect(res.body.email).toBe('admin@pharmacare.com');
    expect(res.body.password).toBeUndefined();
  });

  test('GET /api/auth/me without token → 401', async () => {
    const res = await request(app).get('/api/auth/me');
    expect(res.status).toBe(401);
  });

  test('GET /api/auth/me with bad token → 401', async () => {
    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', 'Bearer this.is.garbage');
    expect(res.status).toBe(401);
  });
});

// ================================================================
//  3. PASSWORD RESET
// ================================================================
describe('Password Reset', () => {
  test('POST /api/auth/forgot-password always returns 200 (prevents enumeration)', async () => {
    const res1 = await request(app)
      .post('/api/auth/forgot-password')
      .send({ email: 'admin@pharmacare.com' });
    expect(res1.status).toBe(200);
    expect(res1.body.message).toMatch(/reset link/i);

    const res2 = await request(app)
      .post('/api/auth/forgot-password')
      .send({ email: 'nonexistent@example.com' });
    expect(res2.status).toBe(200);
    expect(res2.body.message).toMatch(/reset link/i);
  });

  test('POST /api/auth/reset-password with invalid token → 400', async () => {
    const res = await request(app)
      .post('/api/auth/reset-password')
      .send({ token: 'fake-token-123', password: 'newpassword123' });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/invalid or has expired/i);
  });

  test('POST /api/auth/reset-password with short password → 400', async () => {
    const res = await request(app)
      .post('/api/auth/reset-password')
      .send({ token: 'some-token', password: '123' });
    expect(res.status).toBe(400);
  });

  test('POST /api/auth/forgot-password with invalid email → 400', async () => {
    const res = await request(app)
      .post('/api/auth/forgot-password')
      .send({ email: 'not-valid' });
    expect(res.status).toBe(400);
  });
});

// ================================================================
//  4. PRODUCTS
// ================================================================
describe('Products – Public', () => {
  test('GET /api/products → 200 with array', async () => {
    const res = await request(app).get('/api/products');
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.length).toBeGreaterThan(0);
  });

  test('GET /api/products?category=Vitamins → only Vitamins', async () => {
    const res = await request(app).get('/api/products?category=Vitamins');
    expect(res.status).toBe(200);
    res.body.forEach(p => expect(p.category).toBe('Vitamins'));
  });

  test('GET /api/products?search=vitamin → matches found', async () => {
    const res = await request(app).get('/api/products?search=vitamin');
    expect(res.status).toBe(200);
    expect(res.body.length).toBeGreaterThan(0);
  });

  test('GET /api/products?minPrice=10&maxPrice=15 → price range filtering', async () => {
    const res = await request(app).get('/api/products?minPrice=10&maxPrice=15');
    expect(res.status).toBe(200);
    res.body.forEach(p => {
      expect(p.price).toBeGreaterThanOrEqual(10);
      expect(p.price).toBeLessThanOrEqual(15);
    });
  });

  test('GET /api/products/featured → only featured products', async () => {
    const res = await request(app).get('/api/products/featured');
    expect(res.status).toBe(200);
    res.body.forEach(p => expect(p.featured).toBe(true));
  });

  test('GET /api/products/1 → specific product', async () => {
    const res = await request(app).get('/api/products/1');
    expect(res.status).toBe(200);
    expect(res.body.id).toBe(1);
    expect(res.body.name).toBeDefined();
    expect(res.body.price).toBeDefined();
  });

  test('GET /api/products/99999 → 404', async () => {
    const res = await request(app).get('/api/products/99999');
    expect(res.status).toBe(404);
  });

  test('GET /api/categories → array of category strings', async () => {
    const res = await request(app).get('/api/categories');
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body).toContain('Vitamins');
  });
});

describe('Products – Admin CRUD', () => {
  test('POST /api/admin/products (admin) → 201 with new product', async () => {
    const res = await request(app)
      .post('/api/admin/products')
      .set('Authorization', 'Bearer ' + adminToken)
      .send({ name: 'Test Aspirin', price: 5.99, category: 'Pain Relief', description: 'Test product' });
    expect(res.status).toBe(201);
    expect(res.body.id).toBeDefined();
    expect(res.body.name).toBe('Test Aspirin');
    testProductId = res.body.id;
  });

  test('POST /api/admin/products (non-admin) → 403', async () => {
    const res = await request(app)
      .post('/api/admin/products')
      .set('Authorization', 'Bearer ' + userToken)
      .send({ name: 'Hack Product', price: 1, category: 'Test' });
    expect(res.status).toBe(403);
  });

  test('PUT /api/admin/products/:id → update product', async () => {
    const res = await request(app)
      .put('/api/admin/products/' + testProductId)
      .set('Authorization', 'Bearer ' + adminToken)
      .send({ price: 7.99 });
    expect(res.status).toBe(200);
    expect(res.body.price).toBe(7.99);
  });

  test('POST /api/admin/products with invalid price → 400', async () => {
    const res = await request(app)
      .post('/api/admin/products')
      .set('Authorization', 'Bearer ' + adminToken)
      .send({ name: 'Bad Product', price: -5, category: 'Test' });
    expect(res.status).toBe(400);
  });

  test('DELETE /api/admin/products/:id → 200', async () => {
    const res = await request(app)
      .delete('/api/admin/products/' + testProductId)
      .set('Authorization', 'Bearer ' + adminToken);
    expect(res.status).toBe(200);
    expect(res.body.message).toMatch(/deleted/i);
  });

  test('DELETE non-existent product → 404', async () => {
    const res = await request(app)
      .delete('/api/admin/products/99999')
      .set('Authorization', 'Bearer ' + adminToken);
    expect(res.status).toBe(404);
  });
});

// ================================================================
//  5. ORDERS
// ================================================================
describe('Orders', () => {
  test('POST /api/orders without auth → 401', async () => {
    const res = await request(app)
      .post('/api/orders')
      .send({ items: [{ id: 1, price: 12.99, quantity: 1, name: 'Vitamin C' }], shipping: { firstName: 'John', address: '123 Street' }, paymentIntentId: 'pi_test' });
    expect(res.status).toBe(401);
  });

  test('POST /api/orders with empty cart → 400', async () => {
    const res = await request(app)
      .post('/api/orders')
      .set('Authorization', 'Bearer ' + userToken)
      .send({ items: [], shipping: { firstName: 'John', address: '123 Street' }, paymentIntentId: 'pi_test' });
    expect(res.status).toBe(400);
  });

  test('POST /api/orders without shipping address → 400', async () => {
    const res = await request(app)
      .post('/api/orders')
      .set('Authorization', 'Bearer ' + userToken)
      .send({ items: [{ id: 1, price: 12.99, quantity: 1 }], shipping: { firstName: 'John' }, paymentIntentId: 'pi_test' });
    expect(res.status).toBe(400);
  });

  test('GET /api/orders/my with auth → 200 with array', async () => {
    const res = await request(app)
      .get('/api/orders/my')
      .set('Authorization', 'Bearer ' + userToken);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
  });

  test('GET /api/orders/my without auth → 401', async () => {
    const res = await request(app).get('/api/orders/my');
    expect(res.status).toBe(401);
  });
});

// ================================================================
//  6. ADMIN ROUTES
// ================================================================
describe('Admin Routes', () => {
  test('GET /api/admin/stats (admin) → 200 with stats object', async () => {
    const res = await request(app)
      .get('/api/admin/stats')
      .set('Authorization', 'Bearer ' + adminToken);
    expect(res.status).toBe(200);
    expect(res.body.totalOrders).toBeDefined();
    expect(res.body.totalUsers).toBeDefined();
    expect(res.body.totalProducts).toBeDefined();
    expect(res.body.totalRevenue).toBeDefined();
  });

  test('GET /api/admin/stats (non-admin) → 403', async () => {
    const res = await request(app)
      .get('/api/admin/stats')
      .set('Authorization', 'Bearer ' + userToken);
    expect(res.status).toBe(403);
  });

  test('GET /api/admin/users (admin) → 200 with user list (no passwords)', async () => {
    const res = await request(app)
      .get('/api/admin/users')
      .set('Authorization', 'Bearer ' + adminToken);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    res.body.forEach(u => expect(u.password).toBeUndefined());
  });

  test('GET /api/admin/orders (admin) → 200 with orders', async () => {
    const res = await request(app)
      .get('/api/admin/orders')
      .set('Authorization', 'Bearer ' + adminToken);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
  });

  test('PUT /api/admin/orders/999/status with invalid status → 400', async () => {
    const res = await request(app)
      .put('/api/admin/orders/999/status')
      .set('Authorization', 'Bearer ' + adminToken)
      .send({ status: 'banana' });
    expect(res.status).toBe(400);
  });

  test('DELETE /api/admin/users/:id (admin deleting non-existent) → 404', async () => {
    const res = await request(app)
      .delete('/api/admin/users/99999')
      .set('Authorization', 'Bearer ' + adminToken);
    expect(res.status).toBe(404);
  });
});

// ================================================================
//  7. UTILITY FUNCTION TESTS
// ================================================================
describe('calcOrderTotals utility', () => {
  const { calcOrderTotals } = require('../server');

  test('calculates subtotal, tax, shipping, and total correctly', () => {
    const items = [{ price: 10, quantity: 2 }, { price: 5, quantity: 1 }];
    const result = calcOrderTotals(items);
    expect(result.subtotal).toBe(25);
    expect(result.tax).toBeCloseTo(1.25);
    expect(result.shipping).toBe(5.99);
    expect(result.total).toBeCloseTo(32.24);
  });

  test('free shipping for orders over $50', () => {
    const items = [{ price: 60, quantity: 1 }];
    const result = calcOrderTotals(items);
    expect(result.shipping).toBe(0);
  });

  test('handles empty cart gracefully', () => {
    const result = calcOrderTotals([]);
    expect(result.subtotal).toBe(0);
    expect(result.total).toBe(5.99);
  });

  test('rounds total to 2 decimal places', () => {
    const items = [{ price: 9.99, quantity: 3 }];
    const result = calcOrderTotals(items);
    const decimals = result.total.toString().split('.')[1] || '';
    expect(decimals.length).toBeLessThanOrEqual(2);
  });
});

// ================================================================
//  8. SECURITY TESTS
// ================================================================
describe('Security', () => {
  test('Response headers include security headers (Helmet)', async () => {
    const res = await request(app).get('/api/health');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-frame-options']).toBeDefined();
  });

  test('Accessing admin routes without token → 401', async () => {
    const res = await request(app).get('/api/admin/stats');
    expect(res.status).toBe(401);
  });

  test('User cannot access another user\'s order', async () => {
    // order 1000 likely belongs to admin; regular user should be denied
    const res = await request(app)
      .get('/api/orders/1000')
      .set('Authorization', 'Bearer ' + userToken);
    // Expect either 403 (access denied) or 404 (order not found) – not 200
    expect([403, 404]).toContain(res.status);
  });

  test('Admin cannot delete their own account', async () => {
    const meRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', 'Bearer ' + adminToken);
    const adminId = meRes.body.id;

    const res = await request(app)
      .delete('/api/admin/users/' + adminId)
      .set('Authorization', 'Bearer ' + adminToken);
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/own account/i);
  });
});
