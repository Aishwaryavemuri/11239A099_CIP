const express = require('express');
const { db } = require('../db');
const { verifyToken } = require('../middleware/auth');

const router = express.Router();

router.get('/', verifyToken, (req, res) => {
  db.all('SELECT * FROM products ORDER BY id DESC', [], (err, rows) => {
    if (err) return res.status(500).json({ error: 'Unable to fetch products.' });
    res.json({ products: rows });
  });
});

router.get('/history', verifyToken, (req, res) => {
  db.all(
    `SELECT p.id productId, p.name, ph.price, ph.changedAt
     FROM price_history ph
     JOIN products p ON ph.productId = p.id
     ORDER BY ph.changedAt DESC`,
    [],
    (err, rows) => {
      if (err) return res.status(500).json({ error: 'Unable to load price history.' });
      res.json({ history: rows });
    }
  );
});

router.get('/:id', verifyToken, (req, res) => {
  const { id } = req.params;
  db.get('SELECT * FROM products WHERE id = ?', [id], (err, row) => {
    if (err) return res.status(500).json({ error: 'Unable to fetch product.' });
    if (!row) return res.status(404).json({ error: 'Product not found.' });
    res.json({ product: row });
  });
});

router.post('/', verifyToken, (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin access required.' });
  const { name, description, price, quantity, imageUrl } = req.body;

  if (!name || !description || !price || !quantity) {
    return res.status(400).json({ error: 'All product fields are required.' });
  }

  const createdAt = new Date().toISOString();
  db.run(
    'INSERT INTO products (name, description, price, quantity, imageUrl, createdAt) VALUES (?, ?, ?, ?, ?, ?)',
    [name, description, price, quantity, imageUrl || '', createdAt],
    function (err) {
      if (err) return res.status(500).json({ error: 'Unable to add product.' });
      db.run('INSERT INTO price_history (productId, price, changedAt) VALUES (?, ?, ?)', [this.lastID, price, createdAt]);
      res.json({ success: true, productId: this.lastID });
    }
  );
});

router.delete('/:id', verifyToken, (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin access required.' });
  const { id } = req.params;
  db.run('DELETE FROM products WHERE id = ?', [id], function (err) {
    if (err) return res.status(500).json({ error: 'Unable to delete product.' });
    if (this.changes === 0) return res.status(404).json({ error: 'Product not found.' });
    res.json({ success: true });
  });
});

module.exports = router;
