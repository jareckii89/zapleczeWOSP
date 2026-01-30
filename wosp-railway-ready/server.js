const express = require('express');
const Database = require('better-sqlite3');
const cors = require('cors');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.static(path.join(__dirname, 'public')));

app.get('/api/ping', (req, res) => res.json({ ok: true, ts: Date.now() }));

// Baza danych SQLite
const DB_PATH = process.env.DB_PATH || path.join(process.cwd(), 'wosp.db');
try { fs.mkdirSync(path.dirname(DB_PATH), { recursive: true }); } catch (e) {}
const db = new Database(DB_PATH);

// Tworzenie tabel
db.exec(`
  CREATE TABLE IF NOT EXISTS sztaby (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    region TEXT,
    flag TEXT,
    access_code TEXT DEFAULT 'WOSP2025',
    admin_code TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    sztab_id TEXT NOT NULL,
    name TEXT NOT NULL,
    avatar TEXT,
    photo TEXT,
    is_admin INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (sztab_id) REFERENCES sztaby(id)
  );

  CREATE TABLE IF NOT EXISTS products (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    sztab_id TEXT NOT NULL,
    user_id INTEGER NOT NULL,
    name TEXT NOT NULL,
    category TEXT NOT NULL,
    quantity INTEGER DEFAULT 1,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (sztab_id) REFERENCES sztaby(id),
    FOREIGN KEY (user_id) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS comments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    product_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    text TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (product_id) REFERENCES products(id),
    FOREIGN KEY (user_id) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS announces (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    sztab_id TEXT NOT NULL,
    user_id INTEGER,
    title TEXT NOT NULL,
    text TEXT NOT NULL,
    important INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (sztab_id) REFERENCES sztaby(id),
    FOREIGN KEY (user_id) REFERENCES users(id)
  );
`);

// Funkcja generowania kodu
const generateCode = (prefix, len) => {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  const code = Array.from({ length: len }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
  return prefix + code;
};

// ============ API ENDPOINTS ============

// Pobierz wszystkie sztaby (dla listy wyboru)
app.get('/api/sztaby', (req, res) => {
  const sztaby = db.prepare('SELECT id, name, region, flag FROM sztaby ORDER BY name').all();
  res.json(sztaby);
});

// Pobierz szczegóły sztabu (dla admina)
app.get('/api/sztaby/:id', (req, res) => {
  const sztab = db.prepare('SELECT * FROM sztaby WHERE id = ?').get(req.params.id);
  if (!sztab) return res.status(404).json({ error: 'Sztab nie znaleziony' });
  
  const users = db.prepare('SELECT COUNT(*) as count FROM users WHERE sztab_id = ?').get(req.params.id);
  const products = db.prepare('SELECT COUNT(*) as count FROM products WHERE sztab_id = ?').get(req.params.id);
  
  res.json({ ...sztab, users_count: users.count, products_count: products.count });
});

// Dodaj nowy sztab
app.post('/api/sztaby', (req, res) => {
  const { id, name, region, flag } = req.body;
  const access_code = generateCode('WOSP', 4);
  const admin_code = generateCode(id.slice(0, 4).toUpperCase(), 5) + 'X';
  
  try {
    db.prepare('INSERT INTO sztaby (id, name, region, flag, access_code, admin_code) VALUES (?, ?, ?, ?, ?, ?)')
      .run(id, name, region, flag, access_code, admin_code);
    
    // Dodaj domyślne ogłoszenie
    db.prepare('INSERT INTO announces (sztab_id, title, text, important) VALUES (?, ?, ?, ?)')
      .run(id, 'Witamy w sztabie!', 'Dodawajcie produkty i komentujcie!', 1);
    
    res.json({ id, name, region, flag, access_code, admin_code });
  } catch (e) {
    res.status(400).json({ error: 'Sztab o tym ID już istnieje' });
  }
});

// Aktualizuj kody sztabu
app.put('/api/sztaby/:id/codes', (req, res) => {
  const { access_code, admin_code } = req.body;
  db.prepare('UPDATE sztaby SET access_code = ?, admin_code = ? WHERE id = ?')
    .run(access_code, admin_code, req.params.id);
  res.json({ success: true });
});

// Generuj nowy kod
app.post('/api/sztaby/:id/generate-code', (req, res) => {
  const { type } = req.body;
  const newCode = type === 'access' ? generateCode('WOSP', 4) : generateCode(req.params.id.slice(0, 4).toUpperCase(), 5) + 'X';
  const field = type === 'access' ? 'access_code' : 'admin_code';
  
  db.prepare(`UPDATE sztaby SET ${field} = ? WHERE id = ?`).run(newCode, req.params.id);
  res.json({ code: newCode });
});

// Usuń sztab
app.delete('/api/sztaby/:id', (req, res) => {
  db.prepare('DELETE FROM comments WHERE product_id IN (SELECT id FROM products WHERE sztab_id = ?)').run(req.params.id);
  db.prepare('DELETE FROM products WHERE sztab_id = ?').run(req.params.id);
  db.prepare('DELETE FROM announces WHERE sztab_id = ?').run(req.params.id);
  db.prepare('DELETE FROM users WHERE sztab_id = ?').run(req.params.id);
  db.prepare('DELETE FROM sztaby WHERE id = ?').run(req.params.id);
  res.json({ success: true });
});

// Weryfikuj kod dostępu
app.post('/api/sztaby/:id/verify', (req, res) => {
  const { code } = req.body;
  const sztab = db.prepare('SELECT access_code FROM sztaby WHERE id = ?').get(req.params.id);
  
  if (!sztab) return res.status(404).json({ error: 'Sztab nie znaleziony' });
  
  const valid = sztab.access_code.toUpperCase() === code.toUpperCase();
  res.json({ valid });
});

// Weryfikuj kod admina
app.post('/api/sztaby/:id/verify-admin', (req, res) => {
  const { code } = req.body;
  const sztab = db.prepare('SELECT admin_code FROM sztaby WHERE id = ?').get(req.params.id);
  
  if (!sztab) return res.status(404).json({ error: 'Sztab nie znaleziony' });
  
  const valid = sztab.admin_code.toUpperCase() === code.toUpperCase();
  res.json({ valid });
});

// ============ USERS ============

// Zarejestruj użytkownika
app.post('/api/users', (req, res) => {
  const { sztab_id, name, avatar, photo } = req.body;
  
  const result = db.prepare('INSERT INTO users (sztab_id, name, avatar, photo) VALUES (?, ?, ?, ?)')
    .run(sztab_id, name, avatar, photo);
  
  res.json({ id: result.lastInsertRowid, sztab_id, name, avatar, photo, is_admin: 0 });
});

// Ustaw użytkownika jako admina
app.put('/api/users/:id/make-admin', (req, res) => {
  db.prepare('UPDATE users SET is_admin = 1 WHERE id = ?').run(req.params.id);
  res.json({ success: true });
});

// Pobierz użytkowników sztabu
app.get('/api/sztaby/:id/users', (req, res) => {
  const users = db.prepare('SELECT id, name, avatar, photo, is_admin, created_at FROM users WHERE sztab_id = ?').all(req.params.id);
  res.json(users);
});

// ============ PRODUCTS ============

// Pobierz produkty sztabu
app.get('/api/sztaby/:id/products', (req, res) => {
  const products = db.prepare(`
    SELECT p.*, u.name as user_name, u.avatar as user_avatar, u.photo as user_photo
    FROM products p
    LEFT JOIN users u ON p.user_id = u.id
    WHERE p.sztab_id = ?
    ORDER BY p.created_at DESC
  `).all(req.params.id);
  
  // Dodaj komentarze do każdego produktu
  products.forEach(p => {
    p.comments = db.prepare(`
      SELECT c.*, u.name as user_name, u.avatar as user_avatar, u.photo as user_photo
      FROM comments c
      LEFT JOIN users u ON c.user_id = u.id
      WHERE c.product_id = ?
      ORDER BY c.created_at ASC
    `).all(p.id);
  });
  
  res.json(products);
});

// Dodaj produkt
app.post('/api/products', (req, res) => {
  const { sztab_id, user_id, name, category, quantity } = req.body;
  
  const result = db.prepare('INSERT INTO products (sztab_id, user_id, name, category, quantity) VALUES (?, ?, ?, ?, ?)')
    .run(sztab_id, user_id, name, category, quantity);
  
  const product = db.prepare(`
    SELECT p.*, u.name as user_name, u.avatar as user_avatar, u.photo as user_photo
    FROM products p
    LEFT JOIN users u ON p.user_id = u.id
    WHERE p.id = ?
  `).get(result.lastInsertRowid);
  
  product.comments = [];
  res.json(product);
});

// Usuń produkt
app.delete('/api/products/:id', (req, res) => {
  db.prepare('DELETE FROM comments WHERE product_id = ?').run(req.params.id);
  db.prepare('DELETE FROM products WHERE id = ?').run(req.params.id);
  res.json({ success: true });
});

// ============ COMMENTS ============

// Dodaj komentarz
app.post('/api/comments', (req, res) => {
  const { product_id, user_id, text } = req.body;
  
  const result = db.prepare('INSERT INTO comments (product_id, user_id, text) VALUES (?, ?, ?)')
    .run(product_id, user_id, text);
  
  const comment = db.prepare(`
    SELECT c.*, u.name as user_name, u.avatar as user_avatar, u.photo as user_photo
    FROM comments c
    LEFT JOIN users u ON c.user_id = u.id
    WHERE c.id = ?
  `).get(result.lastInsertRowid);
  
  res.json(comment);
});

// Usuń komentarz
app.delete('/api/comments/:id', (req, res) => {
  db.prepare('DELETE FROM comments WHERE id = ?').run(req.params.id);
  res.json({ success: true });
});

// ============ ANNOUNCES ============

// Pobierz ogłoszenia sztabu
app.get('/api/sztaby/:id/announces', (req, res) => {
  const announces = db.prepare(`
    SELECT a.*, u.name as user_name, u.avatar as user_avatar
    FROM announces a
    LEFT JOIN users u ON a.user_id = u.id
    WHERE a.sztab_id = ?
    ORDER BY a.created_at DESC
  `).all(req.params.id);
  res.json(announces);
});

// Dodaj ogłoszenie
app.post('/api/announces', (req, res) => {
  const { sztab_id, user_id, title, text, important } = req.body;
  
  const result = db.prepare('INSERT INTO announces (sztab_id, user_id, title, text, important) VALUES (?, ?, ?, ?, ?)')
    .run(sztab_id, user_id, title, text, important ? 1 : 0);
  
  const announce = db.prepare(`
    SELECT a.*, u.name as user_name, u.avatar as user_avatar
    FROM announces a
    LEFT JOIN users u ON a.user_id = u.id
    WHERE a.id = ?
  `).get(result.lastInsertRowid);
  
  res.json(announce);
});

// Usuń ogłoszenie
app.delete('/api/announces/:id', (req, res) => {
  db.prepare('DELETE FROM announces WHERE id = ?').run(req.params.id);
  res.json({ success: true });
});

// ============ STATS (dla admina) ============

app.get('/api/stats', (req, res) => {
  const sztaby = db.prepare('SELECT COUNT(*) as count FROM sztaby').get();
  const users = db.prepare('SELECT COUNT(*) as count FROM users').get();
  const products = db.prepare('SELECT COUNT(*) as count FROM products').get();
  
  res.json({
    sztaby: sztaby.count,
    users: users.count,
    products: products.count
  });
});

// Pobierz wszystkie sztaby ze szczegółami (dla panelu admina)
app.get('/api/admin/sztaby', (req, res) => {
  const sztaby = db.prepare(`
    SELECT s.*,
      (SELECT COUNT(*) FROM users WHERE sztab_id = s.id) as users_count,
      (SELECT COUNT(*) FROM products WHERE sztab_id = s.id) as products_count
    FROM sztaby s
    ORDER BY s.name
  `).all();
  res.json(sztaby);
});

// Strona główna - przekieruj do aplikacji
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Admin panel
app.get('/admin', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'admin.html'));
});

// Start serwera
app.listen(PORT, '0.0.0.0', () => {
  console.log('');
  console.log('╔═══════════════════════════════════════════════════════════╗');
  console.log('║                                                           ║');
  console.log('║   🎺  ZAPLECZE WOŚP - SERWER URUCHOMIONY  🎺              ║');
  console.log('║                                                           ║');
  console.log(`║   📱 Aplikacja:    http://localhost:${PORT}                  ║`);
  console.log(`║   🔧 Panel Admin:  http://localhost:${PORT}/admin            ║`);
  console.log('║                                                           ║');
  console.log('║   Aby udostępnić w sieci, użyj swojego IP:                ║');
  console.log(`║   http://TWOJE_IP:${PORT}                                    ║`);
  console.log('║                                                           ║');
  console.log('╚═══════════════════════════════════════════════════════════╝');
  console.log('');
});
