# PharmaCare v2.0 – Setup & Feature Guide

## What's New in v2.0

| Feature | Details |
|---|---|
| **Stripe Payment Gateway** | Real card processing via Stripe Elements |
| **Password Reset** | Secure token-based reset with email |
| **Stripe Webhooks** | Auto-sync order status from Stripe events |
| **Admin Refunds** | Issue refunds directly from admin panel |
| **Unit Tests** | 40+ tests with Jest + Supertest |
| **Postman Collection** | Full API test suite ready to import |

---

## 1. Installation

```bash
cd pharmacare-enhanced
npm install
```

---

## 2. Configure Environment

```bash
cp .env.example .env
# Edit .env with your actual keys
```

### Required `.env` values:

```
STRIPE_SECRET_KEY=sk_test_...      ← from dashboard.stripe.com/apikeys
STRIPE_PUBLISHABLE_KEY=pk_test_... ← same page
```

### Optional (for password-reset emails):
```
EMAIL_USER=you@gmail.com
EMAIL_PASS=your-app-password       ← myaccount.google.com → Security → App Passwords
```

---

## 3. Run the Server

```bash
npm start
# or for live reload:
npm run dev   # (requires: npm install -g nodemon)
```

Open http://localhost:3000

Default admin: `admin@pharmacare.com` / `admin123`

---

## 4. Stripe Test Cards

| Card Number | Result |
|---|---|
| `4242 4242 4242 4242` | ✅ Success |
| `4000 0000 0000 9995` | ❌ Insufficient funds |
| `4000 0025 0000 3155` | 🔐 3D Secure required |

Use any future expiry date and any 3-digit CVV.

---

## 5. Running Tests

```bash
npm test
```

This runs 40+ unit and integration tests covering:
- Auth (register, login, JWT validation)
- Password reset (token lifecycle, expiry)
- Products (CRUD, filters, search)
- Orders (validation, authorization)
- Admin routes (stats, user management)
- Security headers (Helmet)
- Utility functions (calcOrderTotals)

---

## 6. Postman Testing

1. Open Postman
2. **Import** → select `PharmaCare-API.postman_collection.json`
3. Click **Run Collection** to execute all tests
4. Tests auto-save `user_token` and `admin_token` variables

---

## 7. Stripe Webhooks (Production)

To receive real-time payment events:

```bash
# Install Stripe CLI
stripe login
stripe listen --forward-to localhost:3000/api/stripe/webhook
# Copy the webhook secret printed to your .env as STRIPE_WEBHOOK_SECRET
```

Events handled:
- `payment_intent.succeeded` → order confirmed
- `payment_intent.payment_failed` → order marked failed
- `charge.refunded` → order marked refunded

---

## 8. Payment Flow (How It Works)

```
Browser                      Server                      Stripe
  |                            |                            |
  |── POST /create-payment ──→ |── create PaymentIntent ──→ |
  |← clientSecret ────────────|←── clientSecret ───────────|
  |                            |                            |
  |── confirmCardPayment() ────────────────────────────────→|
  |←── paymentIntent.succeeded ────────────────────────────|
  |                            |                            |
  |── POST /api/orders ──────→ |── retrieve PaymentIntent ─→|
  |                            |←── status: succeeded ──────|
  |                            |── save order ──────────────|
  |←── { orderId } ───────────|                            |
```

Card data **never** touches your server — it goes directly to Stripe.
