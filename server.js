// ================================================================
//  PharmaCare – Enhanced Backend  (server.js)  v2.0
//  New features:
//    ✅ Stripe Payment Gateway (real card processing)
//    ✅ Password Reset via Email (token-based)
//    ✅ Stripe Webhooks (order status sync)
//    ✅ Improved security & error handling
//
//  Run:  node server.js
//  Open: http://localhost:3000
// ================================================================

require('dotenv').config();

const express      = require('express');
const cors         = require('cors');
const helmet       = require('helmet');
const rateLimit    = require('express-rate-limit');
const bcrypt       = require('bcryptjs');
const jwt          = require('jsonwebtoken');
const { body, validationResult } = require('express-validator');
const path         = require('path');
const crypto       = require('crypto');
const db           = require('./database');

// ── Stripe Setup ─────────────────────────────────────────────────
const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY || 'sk_test_placeholder');

// ── Nodemailer Setup (for password reset emails) ──────────────────
const nodemailer = require('nodemailer');
const emailTransporter = nodemailer.createTransport({
  host:   process.env.EMAIL_HOST  || 'smtp.gmail.com',
  port:   Number(process.env.EMAIL_PORT) || 587,
  secure: false,
  auth: {
    user: process.env.EMAIL_USER || '',
    pass: process.env.EMAIL_PASS || '',
  },
});

const app  = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'pharmacare-super-secret-key-change-in-production';
const APP_URL    = process.env.APP_URL    || 'http://localhost:3000';
const TAX  = 0.05;
const SHIP = 5.99;

// ================================================================
//  MIDDLEWARE
// ================================================================

// Stripe webhooks need the raw body BEFORE json parsing
app.use('/api/stripe/webhook', express.raw({ type: 'application/json' }));

app.use(cors());
app.use(express.json());
app.use(helmet({ contentSecurityPolicy: false }));

const limiter     = rateLimit({ windowMs: 15 * 60 * 1000, max: 200 });
const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 20, message: { error: 'Too many attempts, please wait 15 minutes.' } });

app.use(limiter);
app.use(express.static(path.join(__dirname, 'public')));

// ================================================================
//  HELPERS
// ================================================================

function requireAuth(req, res, next) {
  const header = req.headers.authorization;
  if (!header) return res.status(401).json({ error: 'Not logged in' });
  try {
    req.user = jwt.verify(header.replace('Bearer ', ''), JWT_SECRET);
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired token' });
  }
}

function requireAdmin(req, res, next) {
  requireAuth(req, res, () => {
    if (req.user.role !== 'admin')
      return res.status(403).json({ error: 'Admin access only' });
    next();
  });
}

function checkErrors(req, res) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    res.status(400).json({ error: errors.array()[0].msg });
    return true;
  }
  return false;
}

function calcOrderTotals(items) {
  const subtotal = items.reduce((s, i) => s + i.price * i.quantity, 0);
  const tax      = subtotal * TAX;
  const shipping = subtotal > 50 ? 0 : SHIP;
  const total    = +(subtotal + tax + shipping).toFixed(2);
  return { subtotal: +subtotal.toFixed(2), tax: +tax.toFixed(2), shipping, total };
}

async function sendEmail(to, subject, html) {
  if (!process.env.EMAIL_USER) {
    console.log('[EMAIL SKIPPED - no EMAIL_USER set] To: ' + to + ' Subject: ' + subject);
    return;
  }
  await emailTransporter.sendMail({ from: process.env.EMAIL_FROM, to, subject, html });
}

module.exports.calcOrderTotals = calcOrderTotals;

// ================================================================
//  AUTH ROUTES
// ================================================================

app.post('/api/auth/register', authLimiter, [
  body('name').trim().notEmpty().withMessage('Name is required'),
  body('email').isEmail().normalizeEmail().withMessage('Valid email is required'),
  body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
], (req, res) => {
  if (checkErrors(req, res)) return;
  const { name, email, password } = req.body;
  if (db.getUserByEmail(email)) return res.status(400).json({ error: 'Email already registered' });
  const hashedPassword = bcrypt.hashSync(password, 10);
  const user = db.createUser({ name, email, password: hashedPassword, role: 'user' });
  const token = jwt.sign({ id: user.id, name: user.name, email: user.email, role: user.role }, JWT_SECRET, { expiresIn: '7d' });
  res.status(201).json({ message: 'Account created!', token, user: { id: user.id, name: user.name, email: user.email, role: user.role } });
});

app.post('/api/auth/login', authLimiter, [
  body('email').isEmail().normalizeEmail().withMessage('Valid email required'),
  body('password').notEmpty().withMessage('Password required'),
], (req, res) => {
  if (checkErrors(req, res)) return;
  const { email, password } = req.body;
  const user = db.getUserByEmail(email);
  if (!user || !bcrypt.compareSync(password, user.password))
    return res.status(400).json({ error: 'Invalid email or password' });
  const token = jwt.sign({ id: user.id, name: user.name, email: user.email, role: user.role }, JWT_SECRET, { expiresIn: '7d' });
  res.json({ message: 'Logged in!', token, user: { id: user.id, name: user.name, email: user.email, role: user.role } });
});

app.get('/api/auth/me', requireAuth, (req, res) => {
  const user = db.getUserById(req.user.id);
  if (!user) return res.status(404).json({ error: 'User not found' });
  res.json({ id: user.id, name: user.name, email: user.email, role: user.role });
});

// ================================================================
//  PASSWORD RESET ROUTES
// ================================================================

app.post('/api/auth/forgot-password', authLimiter, [
  body('email').isEmail().normalizeEmail().withMessage('Valid email required'),
], async (req, res) => {
  if (checkErrors(req, res)) return;
  const user = db.getUserByEmail(req.body.email);
  if (!user) return res.json({ message: 'If that email exists, a reset link has been sent.' });

  const token   = crypto.randomBytes(32).toString('hex');
  const expires = Date.now() + 60 * 60 * 1000;
  db.savePasswordResetToken(user.id, token, expires);

  const resetLink = APP_URL + '/reset-password.html?token=' + token;
  const html = '<div style="font-family:Arial,sans-serif"><h2 style="color:#2563eb">PharmaCare Password Reset</h2><p>Hello ' + user.name + ',</p><p>Click below to reset your password. Link expires in 1 hour.</p><a href="' + resetLink + '" style="display:inline-block;background:#2563eb;color:#fff;padding:12px 28px;border-radius:6px;text-decoration:none;font-weight:bold;margin:16px 0">Reset My Password</a><p style="color:#999;font-size:12px">' + resetLink + '</p></div>';

  try { await sendEmail(user.email, 'PharmaCare - Password Reset', html); } catch(e) { console.error('[Reset Email]', e.message); }
  res.json({ message: 'If that email exists, a reset link has been sent.' });
});

app.post('/api/auth/reset-password', authLimiter, [
  body('token').notEmpty().withMessage('Reset token is required'),
  body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
], (req, res) => {
  if (checkErrors(req, res)) return;
  const { token, password } = req.body;
  const record = db.getPasswordResetToken(token);
  if (!record || record.expires < Date.now())
    return res.status(400).json({ error: 'Reset link is invalid or has expired.' });
  db.updateUserPassword(record.userId, bcrypt.hashSync(password, 10));
  db.deletePasswordResetToken(token);
  res.json({ message: 'Password updated successfully. Please log in.' });
});

// ================================================================
//  PRODUCT ROUTES
// ================================================================

app.get('/api/products', (req, res) => {
  let items = db.getAllProducts();
  if (req.query.category) items = items.filter(p => p.category === req.query.category);
  if (req.query.search) { const t = req.query.search.toLowerCase(); items = items.filter(p => p.name.toLowerCase().includes(t) || p.category.toLowerCase().includes(t)); }
  if (req.query.minPrice) items = items.filter(p => p.price >= Number(req.query.minPrice));
  if (req.query.maxPrice) items = items.filter(p => p.price <= Number(req.query.maxPrice));
  res.json(items);
});

app.get('/api/products/featured', (req, res) => { res.json(db.getAllProducts().filter(p => p.featured)); });

app.get('/api/products/:id', (req, res) => {
  const p = db.getProductById(Number(req.params.id));
  if (!p) return res.status(404).json({ error: 'Product not found' });
  res.json(p);
});

app.get('/api/categories', (req, res) => {
  res.json([...new Set(db.getAllProducts().map(p => p.category))]);
});

app.post('/api/admin/products', requireAdmin, [
  body('name').trim().notEmpty().withMessage('Name required'),
  body('price').isFloat({ gt: 0 }).withMessage('Valid price required'),
  body('category').trim().notEmpty().withMessage('Category required'),
], (req, res) => {
  if (checkErrors(req, res)) return;
  res.status(201).json(db.createProduct(req.body));
});

app.put('/api/admin/products/:id', requireAdmin, (req, res) => {
  const updated = db.updateProduct(Number(req.params.id), req.body);
  if (!updated) return res.status(404).json({ error: 'Product not found' });
  res.json(updated);
});

app.delete('/api/admin/products/:id', requireAdmin, (req, res) => {
  if (!db.deleteProduct(Number(req.params.id))) return res.status(404).json({ error: 'Product not found' });
  res.json({ message: 'Product deleted' });
});

// ================================================================
//  STRIPE PAYMENT ROUTES
// ================================================================

// Step 1 – create a PaymentIntent and return clientSecret to the frontend
app.post('/api/stripe/create-payment-intent', requireAuth, [
  body('items').isArray({ min: 1 }).withMessage('Cart cannot be empty'),
], async (req, res) => {
  if (checkErrors(req, res)) return;
  try {
    const { items } = req.body;
    const { total } = calcOrderTotals(items);
    const paymentIntent = await stripe.paymentIntents.create({
      amount:   Math.round(total * 100),
      currency: 'usd',
      metadata: { userId: String(req.user.id), userEmail: req.user.email },
    });
    res.json({
      clientSecret:    paymentIntent.client_secret,
      paymentIntentId: paymentIntent.id,
      amount:          total,
      publishableKey:  process.env.STRIPE_PUBLISHABLE_KEY || 'pk_test_placeholder',
    });
  } catch (err) {
    console.error('[Stripe] PaymentIntent error:', err.message);
    res.status(500).json({ error: 'Payment setup failed. Please try again.' });
  }
});

// Step 2 – after Stripe confirms, save the order
app.post('/api/orders', requireAuth, [
  body('items').isArray({ min: 1 }).withMessage('Cart cannot be empty'),
  body('shipping.firstName').trim().notEmpty().withMessage('First name required'),
  body('shipping.address').trim().notEmpty().withMessage('Address required'),
  body('paymentIntentId').notEmpty().withMessage('Payment reference required'),
], async (req, res) => {
  if (checkErrors(req, res)) return;
  const { shipping, items, paymentIntentId } = req.body;
  try {
    const paymentIntent = await stripe.paymentIntents.retrieve(paymentIntentId);
    if (paymentIntent.status !== 'succeeded')
      return res.status(400).json({ error: 'Payment not completed. Status: ' + paymentIntent.status });

    const existingOrder = db.getOrderByPaymentIntent(paymentIntentId);
    if (existingOrder)
      return res.json({ message: 'Order already placed!', orderId: existingOrder.id, status: existingOrder.status });

    const { subtotal, tax, shipping: shippingCost, total } = calcOrderTotals(items);
    const order = db.createOrder({
      userId: req.user.id, shipping, items,
      subtotal, tax, shippingCost, total,
      status: 'confirmed', paymentMethod: 'stripe', paymentIntentId,
      stripeStatus: paymentIntent.status,
      cardLast4: (paymentIntent.payment_method_details && paymentIntent.payment_method_details.card) ? paymentIntent.payment_method_details.card.last4 : '****',
    });

    console.log('Order #' + order.id + ' by ' + req.user.email + ' - $' + total);
    sendEmail(req.user.email, 'PharmaCare - Order #' + order.id + ' Confirmed', '<p>Your order has been placed! Total: $' + total + '</p>').catch(console.error);
    res.status(201).json({ message: 'Order placed!', orderId: order.id, status: order.status, total, cardLast4: order.cardLast4 });
  } catch (err) {
    console.error('[Order]', err.message);
    if (err.type === 'StripeInvalidRequestError') return res.status(400).json({ error: 'Invalid payment reference.' });
    res.status(500).json({ error: 'Order could not be placed. Please contact support.' });
  }
});

// ================================================================
//  STRIPE WEBHOOK
// ================================================================

app.post('/api/stripe/webhook', (req, res) => {
  const sig    = req.headers['stripe-signature'];
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  let event;
  if (secret) {
    try { event = stripe.webhooks.constructEvent(req.body, sig, secret); }
    catch (err) { return res.status(400).json({ error: 'Webhook Error: ' + err.message }); }
  } else {
    event = JSON.parse(req.body.toString());
  }
  console.log('[Webhook] Event: ' + event.type);
  if (event.type === 'payment_intent.succeeded') {
    const order = db.getOrderByPaymentIntent(event.data.object.id);
    if (order) db.updateOrderStatus(order.id, 'confirmed');
  } else if (event.type === 'payment_intent.payment_failed') {
    const order = db.getOrderByPaymentIntent(event.data.object.id);
    if (order) db.updateOrderStatus(order.id, 'payment_failed');
  } else if (event.type === 'charge.refunded') {
    const order = db.getOrderByPaymentIntent(event.data.object.payment_intent);
    if (order) db.updateOrderStatus(order.id, 'refunded');
  }
  res.json({ received: true });
});

// ================================================================
//  ORDER & ADMIN ROUTES
// ================================================================

app.get('/api/orders/my', requireAuth, (req, res) => { res.json(db.getOrdersByUser(req.user.id)); });

app.get('/api/orders/:id', requireAuth, (req, res) => {
  const order = db.getOrderById(Number(req.params.id));
  if (!order) return res.status(404).json({ error: 'Order not found' });
  if (order.userId !== req.user.id && req.user.role !== 'admin') return res.status(403).json({ error: 'Access denied' });
  res.json(order);
});

app.get('/api/admin/stats', requireAdmin, (req, res) => {
  const orders   = db.getAllOrders();
  const users    = db.getAllUsers();
  const products = db.getAllProducts();
  const revenue  = orders.filter(o => o.status !== 'refunded').reduce((s, o) => s + o.total, 0);
  res.json({ totalOrders: orders.length, totalUsers: users.length, totalProducts: products.length, totalRevenue: +revenue.toFixed(2), recentOrders: orders.slice(-5).reverse() });
});

app.get('/api/admin/orders', requireAdmin, (req, res) => { res.json(db.getAllOrders()); });

app.put('/api/admin/orders/:id/status', requireAdmin, (req, res) => {
  const { status } = req.body;
  const validStatuses = ['confirmed','processing','shipped','delivered','cancelled','refunded','payment_failed'];
  if (!validStatuses.includes(status)) return res.status(400).json({ error: 'Invalid status' });
  const updated = db.updateOrderStatus(Number(req.params.id), status);
  if (!updated) return res.status(404).json({ error: 'Order not found' });
  res.json(updated);
});

app.post('/api/admin/orders/:id/refund', requireAdmin, async (req, res) => {
  const order = db.getOrderById(Number(req.params.id));
  if (!order) return res.status(404).json({ error: 'Order not found' });
  if (!order.paymentIntentId) return res.status(400).json({ error: 'No Stripe payment associated' });
  if (order.status === 'refunded') return res.status(400).json({ error: 'Already refunded' });
  try {
    const refund = await stripe.refunds.create({ payment_intent: order.paymentIntentId });
    db.updateOrderStatus(order.id, 'refunded');
    res.json({ message: 'Refund issued', refundId: refund.id });
  } catch (err) {
    res.status(500).json({ error: 'Refund failed: ' + err.message });
  }
});

app.get('/api/admin/users', requireAdmin, (req, res) => {
  res.json(db.getAllUsers().map(u => ({ ...u, password: undefined })));
});

app.delete('/api/admin/users/:id', requireAdmin, (req, res) => {
  if (req.params.id == req.user.id) return res.status(400).json({ error: 'Cannot delete your own account' });
  if (!db.deleteUser(Number(req.params.id))) return res.status(404).json({ error: 'User not found' });
  res.json({ message: 'User deleted' });
});

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString(), version: '2.0.0' });
});

app.get('/{*path}', (req, res) => {
  if (!req.path.startsWith('/api'))
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

if (require.main === module) {
  app.listen(PORT, () => {
    const stripeMode = (process.env.STRIPE_SECRET_KEY || '').startsWith('sk_live') ? 'LIVE' : 'TEST';
    console.log('\nPharmaCare v2.0 running on http://localhost:' + PORT);
    console.log('Stripe mode: ' + stripeMode);
  });
}

module.exports = app;
