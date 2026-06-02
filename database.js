// ================================================================
//  database.js  –  Data layer using LokiJS  (v2.0)
//  Added: password reset tokens, paymentIntentId lookup,
//         updateUserPassword, getOrderByPaymentIntent
// ================================================================

const Loki   = require('lokijs');
const bcrypt = require('bcryptjs');

const db = new Loki('db.json', { autosave: true, autosaveInterval: 2000 });

let users, products, orders, resetTokens;

function initDB() {
  users       = db.getCollection('users')       || db.addCollection('users',       { indices: ['email'] });
  products    = db.getCollection('products')    || db.addCollection('products',    { indices: ['id'] });
  orders      = db.getCollection('orders')      || db.addCollection('orders',      { indices: ['userId', 'paymentIntentId'] });
  resetTokens = db.getCollection('resetTokens') || db.addCollection('resetTokens', { indices: ['token'] });

  if (!users.findOne({ email: 'admin@pharmacare.com' })) {
    users.insert({
      id: 1, name: 'Admin', email: 'admin@pharmacare.com',
      password: bcrypt.hashSync('admin123', 10),
      role: 'admin', createdAt: new Date().toISOString(),
    });
    console.log('✅ Admin user created');
  }

  if (products.count() === 0) {
    products.insert([
      { id: 1, name: 'Vitamin C 1000mg',            category: 'Vitamins',    price: 12.99, image: 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=400&h=400&fit=crop',   description: 'High potency Vitamin C for immune support. 100 tablets.',             featured: true  },
      { id: 2, name: 'Ibuprofen 400mg',             category: 'Pain Relief', price:  8.49, image: 'https://images.unsplash.com/photo-1550572017-edd951b55104?w=400&h=400&fit=crop',   description: 'Fast-acting pain relief for headaches and muscle aches. 50 capsules.', featured: true  },
      { id: 3, name: 'Omega-3 Fish Oil',            category: 'Supplements', price: 19.99, image: 'https://images.unsplash.com/photo-1616671276441-2f2c277b8bf6?w=400&h=400&fit=crop', description: 'Heart, brain, and joint health. 120 softgels.',                        featured: true  },
      { id: 4, name: 'Allergy Relief (Loratadine)', category: 'Allergy',     price: 14.50, image: 'https://images.unsplash.com/photo-1587854692152-cbe660dbde88?w=400&h=400&fit=crop', description: '24-hour non-drowsy allergy relief. 30 tablets.',                       featured: false },
      { id: 5, name: 'First Aid Kit',               category: 'First Aid',   price: 24.99, image: 'https://images.unsplash.com/photo-1603398938378-e54eab446dde?w=400&h=400&fit=crop', description: 'Comprehensive kit for home, car, and travel. 100 items.',              featured: true  },
      { id: 6, name: 'Cough Syrup',                 category: 'Cold & Flu',  price:  9.99, image: 'https://images.unsplash.com/photo-1700078798985-98694cf02f4c?w=400&h=400&fit=crop', description: 'Soothing honey and lemon cough relief. 200ml.',                        featured: false },
      { id: 7, name: 'Digital Thermometer',         category: 'Devices',     price: 15.99, image: 'https://images.unsplash.com/photo-1588776814546-ec7e2b3b8986?w=400&h=400&fit=crop', description: 'Fast and accurate with fever alarm.',                                  featured: false },
      { id: 8, name: 'Daily Multivitamin',          category: 'Vitamins',    price: 17.50, image: 'https://images.unsplash.com/photo-1549470286-8d6e4c6b50c1?w=400&h=400&fit=crop',   description: 'Complete daily multivitamin. 60 gummies.',                             featured: true  },
    ]);
    console.log('✅ Products seeded');
  }
}

db.loadDatabase({}, initDB);

function maxId(col) { const all = col.find(); return all.length ? Math.max(...all.map(r => r.id)) : 0; }
const nextUserId    = () => maxId(users)    + 1;
const nextProductId = () => maxId(products) + 1;
const nextOrderId   = () => Math.max(maxId(orders), 999) + 1;

// ── USER FUNCTIONS ──────────────────────────────────────────────
module.exports.getUserByEmail = (email) => users.findOne({ email });
module.exports.getUserById    = (id)    => users.findOne({ id });
module.exports.getAllUsers     = ()     => users.find();

module.exports.createUser = (data) => {
  const user = { ...data, id: nextUserId(), createdAt: new Date().toISOString() };
  users.insert(user);
  return user;
};

module.exports.updateUserPassword = (userId, hashedPassword) => {
  const user = users.findOne({ id: userId });
  if (!user) return false;
  user.password = hashedPassword;
  users.update(user);
  return true;
};

module.exports.deleteUser = (id) => {
  const user = users.findOne({ id });
  if (!user) return false;
  users.remove(user);
  return true;
};

// ── PASSWORD RESET FUNCTIONS ─────────────────────────────────────
module.exports.savePasswordResetToken = (userId, token, expires) => {
  // Remove any existing tokens for this user
  const existing = resetTokens.find({ userId });
  existing.forEach(r => resetTokens.remove(r));
  resetTokens.insert({ userId, token, expires });
};

module.exports.getPasswordResetToken = (token) => {
  return resetTokens.findOne({ token });
};

module.exports.deletePasswordResetToken = (token) => {
  const r = resetTokens.findOne({ token });
  if (r) resetTokens.remove(r);
};

// ── PRODUCT FUNCTIONS ────────────────────────────────────────────
module.exports.getAllProducts  = ()   => products.find();
module.exports.getProductById  = (id) => products.findOne({ id });

module.exports.createProduct = (data) => {
  const product = { ...data, id: nextProductId(), createdAt: new Date().toISOString() };
  products.insert(product);
  return product;
};

module.exports.updateProduct = (id, data) => {
  const p = products.findOne({ id });
  if (!p) return null;
  Object.assign(p, data, { id });
  products.update(p);
  return p;
};

module.exports.deleteProduct = (id) => {
  const p = products.findOne({ id });
  if (!p) return false;
  products.remove(p);
  return true;
};

// ── ORDER FUNCTIONS ──────────────────────────────────────────────
module.exports.getAllOrders    = ()                   => orders.find();
module.exports.getOrderById   = (id)                 => orders.findOne({ id });
module.exports.getOrdersByUser = (uid)               => orders.find({ userId: uid });
module.exports.getOrderByPaymentIntent = (paymentIntentId) => orders.findOne({ paymentIntentId });

module.exports.createOrder = (data) => {
  const order = { ...data, id: nextOrderId(), createdAt: new Date().toISOString() };
  orders.insert(order);
  return order;
};

module.exports.updateOrderStatus = (id, status) => {
  const o = orders.findOne({ id });
  if (!o) return null;
  o.status = status;
  o.updatedAt = new Date().toISOString();
  orders.update(o);
  return o;
};
