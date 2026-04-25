const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const bcrypt = require('bcrypt');

const dbFile = path.join(__dirname, 'data', 'app.db');
console.log(`[DB] Using database file at: ${dbFile}`);
const db = new sqlite3.Database(dbFile);

const init = () => {
  db.serialize(() => {
    db.run(`
      CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        email TEXT NOT NULL UNIQUE,
        phone TEXT NOT NULL,
        passwordPlaintext TEXT,
        passwordHash TEXT NOT NULL,
        role TEXT NOT NULL,
        createdAt TEXT NOT NULL
      )
    `);

    db.all('PRAGMA table_info(users)', [], (err, columns) => {
      if (!err) {
        const hasPlaintext = columns.some((column) => column.name === 'passwordPlaintext');
        if (!hasPlaintext) {
          db.run('ALTER TABLE users ADD COLUMN passwordPlaintext TEXT');
        }
      }
    });

    db.run('CREATE UNIQUE INDEX IF NOT EXISTS idx_users_name ON users(name)');

    db.run(`
      CREATE TABLE IF NOT EXISTS products (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        description TEXT NOT NULL,
        price REAL NOT NULL,
        quantity INTEGER NOT NULL,
        imageUrl TEXT,
        createdAt TEXT NOT NULL
      )
    `);

    db.all('PRAGMA table_info(products)', [], (err, columns) => {
      if (!err) {
        const hasImageUrl = columns.some((column) => column.name === 'imageUrl');
        if (!hasImageUrl) {
          db.run('ALTER TABLE products ADD COLUMN imageUrl TEXT');
        }
      }
    });

    // Add missing columns to orders table if they don't exist
    db.all('PRAGMA table_info(orders)', [], (err, columns) => {
      if (!err) {
        const hasDeliveredAt = columns.some((column) => column.name === 'deliveredAt');
        if (!hasDeliveredAt) {
          db.run('ALTER TABLE orders ADD COLUMN deliveredAt TEXT');
        }
      }
    });

    db.all('PRAGMA table_info(card_otps)', [], (err, columns) => {
      if (!err) {
        const hasCardOtps = Array.isArray(columns) && columns.length > 0;
        if (!hasCardOtps) {
          db.run(`
            CREATE TABLE IF NOT EXISTS card_otps (
              id INTEGER PRIMARY KEY AUTOINCREMENT,
              userId INTEGER NOT NULL,
              otp TEXT NOT NULL,
              createdAt TEXT NOT NULL,
              expiresAt TEXT NOT NULL,
              verified INTEGER DEFAULT 0,
              attempts INTEGER DEFAULT 0,
              FOREIGN KEY(userId) REFERENCES users(id)
            )
          `);
        }
      }
    });

    db.run(`
      CREATE TABLE IF NOT EXISTS price_history (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        productId INTEGER NOT NULL,
        price REAL NOT NULL,
        changedAt TEXT NOT NULL,
        FOREIGN KEY(productId) REFERENCES products(id)
      )
    `);

    db.run(`
      CREATE TABLE IF NOT EXISTS orders (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        userId INTEGER NOT NULL,
        status TEXT NOT NULL DEFAULT 'pending',
        totalPrice REAL NOT NULL,
        itemsCount INTEGER NOT NULL,
        itemsData TEXT NOT NULL,
        city TEXT,
        deliveredAt TEXT,
        createdAt TEXT NOT NULL,
        updatedAt TEXT NOT NULL,
        FOREIGN KEY(userId) REFERENCES users(id)
      )
    `);

    db.run(`
      CREATE TABLE IF NOT EXISTS payments (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        orderId INTEGER NOT NULL,
        userId INTEGER NOT NULL,
        amount REAL NOT NULL,
        method TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'pending',
        cardLast4 TEXT,
        transactionId TEXT UNIQUE,
        createdAt TEXT NOT NULL,
        updatedAt TEXT NOT NULL,
        FOREIGN KEY(orderId) REFERENCES orders(id),
        FOREIGN KEY(userId) REFERENCES users(id)
      )
    `);

    db.run(`
      CREATE TABLE IF NOT EXISTS otps (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        email TEXT NOT NULL UNIQUE,
        otp TEXT NOT NULL,
        createdAt TEXT NOT NULL,
        expiresAt TEXT NOT NULL,
        verified INTEGER DEFAULT 0,
        attempts INTEGER DEFAULT 0
      )
    `);

    db.run(`
      CREATE TABLE IF NOT EXISTS saved_cards (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        userId INTEGER NOT NULL,
        cardholderName TEXT NOT NULL,
        cardLast4 TEXT NOT NULL,
        expiryMonth INTEGER NOT NULL,
        expiryYear INTEGER NOT NULL,
        cardToken TEXT UNIQUE,
        isDefault INTEGER DEFAULT 0,
        createdAt TEXT NOT NULL,
        FOREIGN KEY(userId) REFERENCES users(id)
      )
    `);

    db.run(`
      CREATE TABLE IF NOT EXISTS user_logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        userId INTEGER NOT NULL,
        action TEXT NOT NULL,
        createdAt TEXT NOT NULL,
        FOREIGN KEY(userId) REFERENCES users(id)
      )
    `);

    const defaultProducts = [
      {
        name: 'Fresh Tomatoes',
        description: 'Organic farm-fresh red ripe tomatoes harvested daily.',
        price: 45.0,
        quantity: 150,
        imageUrl: 'https://source.unsplash.com/featured/?tomato,vegetable'
      },
      {
        name: 'Green Spinach',
        description: 'Nutrient-rich leafy green spinach perfect for healthy meals.',
        price: 35.0,
        quantity: 85,
        imageUrl: 'https://source.unsplash.com/featured/?spinach,vegetable'
      },
      {
        name: 'Onions (1 kg)',
        description: 'Golden yellow onions ideal for cooking all Indian dishes.',
        price: 28.0,
        quantity: 200,
        imageUrl: 'https://source.unsplash.com/featured/?onion,vegetable'
      },
      {
        name: 'Bell Peppers Mixed',
        description: 'Colorful mix of red, green, and yellow bell peppers.',
        price: 60.0,
        quantity: 95,
        imageUrl: 'https://source.unsplash.com/featured/?bell%20pepper,vegetable'
      },
      {
        name: 'Potatoes (2 kg)',
        description: 'Starchy potatoes suitable for all cooking methods.',
        price: 50.0,
        quantity: 120,
        imageUrl: 'https://source.unsplash.com/featured/?potato,vegetable'
      },
      {
        name: 'Carrots (1 kg)',
        description: 'Sweet orange carrots rich in vitamin A and minerals.',
        price: 35.0,
        quantity: 110,
        imageUrl: 'https://source.unsplash.com/featured/?carrot,vegetable'
      },
      {
        name: 'Broccoli Florets',
        description: 'Fresh broccoli florets packed with vitamins and fiber.',
        price: 80.0,
        quantity: 70,
        imageUrl: 'https://source.unsplash.com/featured/?broccoli,vegetable'
      },
      {
        name: 'Cabbage',
        description: 'Crunchy green cabbage for salads and cooking.',
        price: 40.0,
        quantity: 95,
        imageUrl: 'https://source.unsplash.com/featured/?cabbage,vegetable'
      },
      {
        name: 'Cauliflower',
        description: 'Fresh cauliflower heads perfect for curries and roasting.',
        price: 65.0,
        quantity: 80,
        imageUrl: 'https://source.unsplash.com/featured/?cauliflower,vegetable'
      },
      {
        name: 'Cucumber',
        description: 'Cool, crisp cucumbers for salads and snacks.',
        price: 30.0,
        quantity: 130,
        imageUrl: 'https://source.unsplash.com/featured/?cucumber,vegetable'
      },
      {
        name: 'Lettuce',
        description: 'Fresh lettuce leaves for sandwiches and salads.',
        price: 35.0,
        quantity: 75,
        imageUrl: 'https://source.unsplash.com/featured/?lettuce,vegetable'
      },
      {
        name: 'Fresh Coriander',
        description: 'Aromatic coriander leaves to enhance every dish.',
        price: 25.0,
        quantity: 110,
        imageUrl: 'https://source.unsplash.com/featured/?coriander,vegetable'
      },
      {
        name: 'Mint Leaves',
        description: 'Fresh mint for chutneys, drinks, and garnishes.',
        price: 22.0,
        quantity: 90,
        imageUrl: 'https://source.unsplash.com/featured/?mint,vegetable'
      },
      {
        name: 'Green Peas (250g)',
        description: 'Sweet green peas ready for stir fries and soups.',
        price: 55.0,
        quantity: 60,
        imageUrl: 'https://source.unsplash.com/featured/?peas,vegetable'
      },
      {
        name: 'Eggplant',
        description: 'Shiny eggplants ideal for bharta and sabzis.',
        price: 48.0,
        quantity: 70,
        imageUrl: 'https://source.unsplash.com/featured/?eggplant,vegetable'
      },
      {
        name: 'Radish',
        description: 'Crisp radishes for salads and pickles.',
        price: 28.0,
        quantity: 100,
        imageUrl: 'https://source.unsplash.com/featured/?radish,vegetable'
      },
      {
        name: 'Beetroot',
        description: 'Fresh beetroot for juices, salads, and cooking.',
        price: 45.0,
        quantity: 85,
        imageUrl: 'https://source.unsplash.com/featured/?beetroot,vegetable'
      },
      {
        name: 'Zucchini',
        description: 'Tender zucchini perfect for grilling and roasting.',
        price: 65.0,
        quantity: 55,
        imageUrl: 'https://source.unsplash.com/featured/?zucchini,vegetable'
      },
      {
        name: 'Bitter Gourd',
        description: 'Bitter gourd for healthy stir fries and curries.',
        price: 52.0,
        quantity: 45,
        imageUrl: 'https://source.unsplash.com/featured/?bitter%20gourd,vegetable'
      },
      {
        name: 'Okra (Bhindi)',
        description: 'Fresh okra for curries, fries, and seasonal dishes.',
        price: 42.0,
        quantity: 90,
        imageUrl: 'https://source.unsplash.com/featured/?okra,vegetable'
      }
    ];

    defaultProducts.forEach((product) => {
      db.get('SELECT id, imageUrl FROM products WHERE name = ?', [product.name], (err, row) => {
        if (!row) {
          const now = new Date().toISOString();
          db.run(
            'INSERT INTO products (name, description, price, quantity, imageUrl, createdAt) VALUES (?, ?, ?, ?, ?, ?)',
            [product.name, product.description, product.price, product.quantity, product.imageUrl, now],
            function (insertErr) {
              if (!insertErr) {
                db.run(
                  'INSERT INTO price_history (productId, price, changedAt) VALUES (?, ?, ?)',
                  [this.lastID, product.price, now]
                );
              }
            }
          );
        } else if (!row.imageUrl) {
          db.run('UPDATE products SET imageUrl = ? WHERE id = ?', [product.imageUrl, row.id]);
        }
      });
    });


    const adminEmail = 'admin@example.com';
    const mentorEmail = 'user@example.com';
    const now = new Date().toISOString();
    db.get('SELECT id FROM users WHERE email = ?', [adminEmail], async (err, row) => {
      if (!row) {
        const hash = await bcrypt.hash('Admin@1234', 10);
        db.run(
          'INSERT INTO users (name, email, phone, passwordPlaintext, passwordHash, role, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?)',
          ['Admin Tester', adminEmail, '9999999999', 'Admin@1234', hash, 'admin', now]
        );
      }
    });
    db.get('SELECT id FROM users WHERE email = ?', [mentorEmail], async (err, row) => {
      if (!row) {
        const hash = await bcrypt.hash('User@1234', 10);
        db.run(
          'INSERT INTO users (name, email, phone, passwordPlaintext, passwordHash, role, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?)',
          ['User Tester', mentorEmail, '8888888888', 'User@1234', hash, 'user', now]
        );
      }
    });
  });
};

module.exports = {
  db,
  init
};
