const express = require('express');
const { db } = require('../db');
const { verifyToken } = require('../middleware/auth');
const { logSecurityEvent } = require('../middleware/security');

const router = express.Router();

// Create an order from cart items
router.post('/create', verifyToken, (req, res) => {
  const { items, totalPrice, paymentMethod, cardLast4, city } = req.body;
  const userId = req.user.id;
  const now = new Date().toISOString();

  if (!items || !Array.isArray(items) || items.length === 0 || !totalPrice) {
    logSecurityEvent('INVALID_ORDER', { userId, reason: 'Missing or invalid items or price' });
    return res.status(400).json({ error: 'Invalid order data' });
  }

  db.run(
    'INSERT INTO orders (userId, status, totalPrice, itemsCount, itemsData, city, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    [userId, 'pending', totalPrice, items.length, JSON.stringify(items), city || 'Not specified', now, now],
    function (err) {
      if (err) {
        logSecurityEvent('ORDER_CREATE_ERROR', { userId, error: err.message });
        return res.status(500).json({ error: 'Failed to create order' });
      }

      const orderId = this.lastID;
      const transactionId = `TXN_${orderId}_${Date.now()}`;

      // Create payment record
      db.run(
        'INSERT INTO payments (orderId, userId, amount, method, status, cardLast4, transactionId, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [orderId, userId, totalPrice, paymentMethod || 'cash_on_delivery', 'completed', cardLast4 || null, transactionId, now, now],
        (paymentErr) => {
          if (paymentErr) {
            logSecurityEvent('PAYMENT_CREATE_ERROR', { userId, orderId, error: paymentErr.message });
            return res.status(500).json({ error: 'Failed to process payment' });
          }

          logSecurityEvent('ORDER_CREATED', { userId, orderId, amount: totalPrice });
          res.json({
            success: true,
            orderId,
            transactionId,
            message: 'Order placed successfully',
            order: {
              id: orderId,
              userId,
              status: 'pending',
              totalPrice,
              itemsCount: items.length,
              city,
              createdAt: now
            }
          });
        }
      );
    }
  );
});

// Get user's orders
router.get('/', verifyToken, (req, res) => {
  const userId = req.user.id;

  db.all(
    'SELECT * FROM orders WHERE userId = ? ORDER BY createdAt DESC',
    [userId],
    (err, orders) => {
      if (err) {
        logSecurityEvent('ORDER_FETCH_ERROR', { userId, error: err.message });
        return res.status(500).json({ error: 'Failed to fetch orders' });
      }

      const ordersWithItems = orders.map((order) => ({
        ...order,
        items: JSON.parse(order.itemsData)
      }));

      res.json({ orders: ordersWithItems });
    }
  );
});

// Get single order details
router.get('/:orderId', verifyToken, (req, res) => {
  const { orderId } = req.params;
  const userId = req.user.id;

  db.get(
    'SELECT * FROM orders WHERE id = ? AND userId = ?',
    [orderId, userId],
    (err, order) => {
      if (err) {
        return res.status(500).json({ error: 'Failed to fetch order' });
      }
      if (!order) {
        return res.status(404).json({ error: 'Order not found' });
      }

      // Get payment info
      db.get(
        'SELECT * FROM payments WHERE orderId = ?',
        [orderId],
        (paymentErr, payment) => {
          if (paymentErr) {
            return res.status(500).json({ error: 'Failed to fetch payment info' });
          }

          res.json({
            order: {
              ...order,
              items: JSON.parse(order.itemsData)
            },
            payment: payment || null
          });
        }
      );
    }
  );
});

// Update order status (admin only)
router.put('/:orderId/status', verifyToken, (req, res) => {
  const { orderId } = req.params;
  const { status } = req.body;
  const userId = req.user.id;

  // Check if user is admin
  db.get('SELECT role FROM users WHERE id = ?', [userId], (err, user) => {
    if (err || !user || user.role !== 'admin') {
      return res.status(403).json({ error: 'Unauthorized' });
    }

    const validStatuses = ['pending', 'processing', 'shipped', 'delivered', 'cancelled'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({ error: 'Invalid status' });
    }

    const now = new Date().toISOString();
    db.run(
      'UPDATE orders SET status = ?, updatedAt = ? WHERE id = ?',
      [status, now, orderId],
      (err) => {
        if (err) {
          logSecurityEvent('ORDER_UPDATE_ERROR', { userId, orderId, error: err.message });
          return res.status(500).json({ error: 'Failed to update order' });
        }

        logSecurityEvent('ORDER_STATUS_UPDATED', { userId, orderId, newStatus: status });
        res.json({ success: true, message: `Order status updated to ${status}` });
      }
    );
  });
});

// Get payment info for an order
router.get('/:orderId/payment', verifyToken, (req, res) => {
  const { orderId } = req.params;
  const userId = req.user.id;

  db.get(
    'SELECT * FROM orders WHERE id = ? AND userId = ?',
    [orderId, userId],
    (err, order) => {
      if (err || !order) {
        return res.status(404).json({ error: 'Order not found' });
      }

      db.get(
        'SELECT id, amount, method, status, cardLast4, transactionId, createdAt FROM payments WHERE orderId = ?',
        [orderId],
        (paymentErr, payment) => {
          if (paymentErr) {
            return res.status(500).json({ error: 'Failed to fetch payment' });
          }

          res.json({ payment: payment || null });
        }
      );
    }
  );
});

// Save a payment card
router.post('/cards/save', verifyToken, (req, res) => {
  const { cardholderName, cardLast4, expiryMonth, expiryYear } = req.body;
  const userId = req.user.id;
  const now = new Date().toISOString();

  if (!cardholderName || !cardLast4 || !expiryMonth || !expiryYear) {
    return res.status(400).json({ error: 'Missing required card information' });
  }

  db.get(
    'SELECT * FROM card_otps WHERE userId = ? ORDER BY createdAt DESC LIMIT 1',
    [userId],
    (otpErr, otpRecord) => {
      if (otpErr) {
        return res.status(500).json({ error: 'Failed to verify card OTP status' });
      }
      if (!otpRecord || !otpRecord.verified) {
        return res.status(400).json({ error: 'Card OTP verification required before saving.' });
      }

      const cardToken = `CARD_${userId}_${Date.now()}`;

      db.run(
        'INSERT INTO saved_cards (userId, cardholderName, cardLast4, expiryMonth, expiryYear, cardToken, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [userId, cardholderName, cardLast4, expiryMonth, expiryYear, cardToken, now],
        (err) => {
          if (err) {
            return res.status(500).json({ error: 'Failed to save card' });
          }

          db.run('DELETE FROM card_otps WHERE id = ?', [otpRecord.id]);
          res.json({ success: true, message: 'Card saved successfully' });
        }
      );
    }
  );
});

// Send OTP for card verification via registered mobile
router.post('/cards/otp/send', verifyToken, (req, res) => {
  const userId = req.user.id;
  const phone = req.user.phone;

  if (!phone) {
    return res.status(400).json({ error: 'Valid registered mobile number required.' });
  }

  const otp = Math.floor(100000 + Math.random() * 900000).toString();
  const now = new Date().toISOString();
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();

  db.run('DELETE FROM card_otps WHERE userId = ?', [userId], (deleteErr) => {
    if (deleteErr) {
      return res.status(500).json({ error: 'Failed to send OTP.' });
    }

    db.run(
      'INSERT INTO card_otps (userId, otp, createdAt, expiresAt, verified, attempts) VALUES (?, ?, ?, ?, ?, ?)',
      [userId, otp, now, expiresAt, 0, 0],
      (insertErr) => {
        if (insertErr) {
          return res.status(500).json({ error: 'Failed to send OTP.' });
        }
        console.log(`🔐 Card OTP for user ${userId} (${phone}): ${otp} (expires in 10 minutes)`);
        res.json({ success: true, message: 'OTP sent to registered mobile number.', otp: process.env.NODE_ENV === 'development' ? otp : null });
      }
    );
  });
});

// Verify OTP for card saving
router.post('/cards/otp/verify', verifyToken, (req, res) => {
  const userId = req.user.id;
  const { otp } = req.body;

  if (!otp) {
    return res.status(400).json({ error: 'OTP is required.' });
  }

  db.get('SELECT * FROM card_otps WHERE userId = ? ORDER BY createdAt DESC LIMIT 1', [userId], (err, otpRecord) => {
    if (err || !otpRecord) {
      return res.status(400).json({ error: 'No card OTP request found.' });
    }

    if (new Date() > new Date(otpRecord.expiresAt)) {
      return res.status(400).json({ error: 'OTP has expired. Please request a new one.' });
    }

    if (otpRecord.attempts >= 5) {
      return res.status(400).json({ error: 'Too many OTP attempts. Please request a new OTP.' });
    }

    if (otpRecord.otp !== otp) {
      db.run('UPDATE card_otps SET attempts = attempts + 1 WHERE id = ?', [otpRecord.id]);
      return res.status(400).json({ error: 'Invalid OTP. Please try again.' });
    }

    db.run('UPDATE card_otps SET verified = 1 WHERE id = ?', [otpRecord.id], (updateErr) => {
      if (updateErr) {
        return res.status(500).json({ error: 'Failed to verify OTP.' });
      }
      res.json({ success: true, message: 'Card OTP verified successfully.' });
    });
  });
});

// Get saved cards for user
router.get('/cards/list', verifyToken, (req, res) => {
  const userId = req.user.id;

  db.all(
    'SELECT id, cardholderName, cardLast4, expiryMonth, expiryYear, createdAt FROM saved_cards WHERE userId = ? ORDER BY createdAt DESC',
    [userId],
    (err, cards) => {
      if (err) {
        return res.status(500).json({ error: 'Failed to fetch cards' });
      }
      res.json({ cards: cards || [] });
    }
  );
});

// Get payment history with order details
router.get('/history', verifyToken, (req, res) => {
  const userId = req.user.id;

  db.all(
    `SELECT p.id as paymentId, p.orderId, p.amount, p.method, p.status, p.cardLast4, p.transactionId, p.createdAt as paymentDate,
            o.id as orderId, o.status as orderStatus, o.totalPrice, o.city
     FROM payments p
     LEFT JOIN orders o ON p.orderId = o.id
     WHERE p.userId = ?
     ORDER BY p.createdAt DESC`,
    [userId],
    (err, payments) => {
      if (err) {
        return res.status(500).json({ error: 'Failed to fetch payment history' });
      }
      res.json({ payments: payments || [] });
    }
  );
});

module.exports = router;
