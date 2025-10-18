const express = require('express');
const path = require('path');
const fs = require('fs');
const fsp = require('fs/promises');
const multer = require('multer');

const app = express();
const PORT = process.env.PORT || 3000;

// Ensure folders exist
const ensureDir = (p) => {
  if (!fs.existsSync(p)) fs.mkdirSync(p, { recursive: true });
};
ensureDir(path.join(__dirname, 'uploads'));
ensureDir(path.join(__dirname, 'uploads', 'models'));
ensureDir(path.join(__dirname, 'uploads', 'clothes'));
ensureDir(path.join(__dirname, 'public'));

// Simple JSON DB
const DB_PATH = path.join(__dirname, 'db.json');
const defaultDb = {
  models: [], 
  clothes: [], 
  alignments: [], 
  categories: [
    // order = чем выше число, тем выше слой
    { key: "underwear", name: "Нижнее бельё", order: 10, single: true },
    { key: "bottoms", name: "Низ (брюки/юбки)", order: 20, single: true },
    { key: "dress", name: "Платье/Комбинезон", order: 30, single: true },
    { key: "top", name: "Верх (футболки/свитера)", order: 40, single: true },
    { key: "outerwear", name: "Верхняя одежда", order: 50, single: true },
    { key: "shoes", name: "Обувь", order: 60, single: true },
    { key: "accessories", name: "Аксессуары", order: 70, single: false },
    { key: "headwear", name: "Головные уборы", order: 80, single: false }
  ]
};
let db = defaultDb;
const readDb = async () => {
  try {
    const txt = await fsp.readFile(DB_PATH, 'utf8');
    db = JSON.parse(txt);
    if (!db.categories) db.categories = defaultDb.categories;
  } catch (e) {
    db = defaultDb;
    await saveDb();
  }
};
const saveDb = async () => {
  await fsp.writeFile(DB_PATH, JSON.stringify(db, null, 2), 'utf8');
};
const genId = () => Math.random().toString(36).slice(2) + Date.now().toString(36);

// Multer storages
const modelStorage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, path.join(__dirname, 'uploads', 'models')),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname) || '.png';
    cb(null, 'model_' + Date.now() + ext);
  }
});
const clothesStorage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, path.join(__dirname, 'uploads', 'clothes')),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname) || '.png';
    cb(null, 'clothes_' + Date.now() + ext);
  }
});
const uploadModel = multer({ storage: modelStorage });
const uploadCloth = multer({ storage: clothesStorage });

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));
app.use(express.static(path.join(__dirname, 'public')));

// Pages
app.get('/', (req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));
app.get('/admin', (req, res) => res.sendFile(path.join(__dirname, 'public', 'admin.html')));
app.get('/try-on', (req, res) => res.sendFile(path.join(__dirname, 'public', 'client.html')));

// API
app.get('/api/categories', async (req, res) => {
  await readDb();
  res.json(db.categories.sort((a,b) => a.order - b.order));
});

app.get('/api/models', async (req, res) => {
  await readDb();
  res.json(db.models);
});

app.post('/api/models', uploadModel.single('image'), async (req, res) => {
  await readDb();
  const { name } = req.body;
  if (!name || !req.file) return res.status(400).json({ error: 'name и image обязательны' });
  const model = {
    id: genId(),
    name: name.toString(),
    imagePath: '/uploads/models/' + req.file.filename
  };
  db.models.push(model);
  await saveDb();
  res.json(model);
});

app.get('/api/clothes', async (req, res) => {
  await readDb();
  res.json(db.clothes);
});

app.post('/api/clothes', uploadCloth.single('image'), async (req, res) => {
  await readDb();
  const { name, categoryKey, zIndexOffset } = req.body;
  if (!name || !categoryKey || !req.file) return res.status(400).json({ error: 'name, categoryKey и image обязательны' });
  const categoryExists = db.categories.find(c => c.key === categoryKey);
  if (!categoryExists) return res.status(400).json({ error: 'Неизвестная категория' });
  const cloth = {
    id: genId(),
    name: name.toString(),
    categoryKey: categoryKey.toString(),
    imagePath: '/uploads/clothes/' + req.file.filename,
    zIndexOffset: parseInt(zIndexOffset || '0', 10) || 0
  };
  db.clothes.push(cloth);
  await saveDb();
  res.json(cloth);
});

app.get('/api/alignment', async (req, res) => {
  await readDb();
  const { modelId, clothingId } = req.query;
  if (!modelId || !clothingId) return res.status(400).json({ error: 'modelId и clothingId обязательны' });
  const a = db.alignments.find(x => x.modelId === modelId && x.clothingId === clothingId);
  res.json(a || null);
});

app.post('/api/alignment', async (req, res) => {
  await readDb();
  const { modelId, clothingId, x, y, scale, rotation } = req.body;
  if (!modelId || !clothingId) return res.status(400).json({ error: 'modelId и clothingId обязательны' });
  const modelExists = db.models.find(m => m.id === modelId);
  const clothExists = db.clothes.find(c => c.id === clothingId);
  if (!modelExists || !clothExists) return res.status(400).json({ error: 'Модель или вещь не найдены' });

  const nx = Number(x), ny = Number(y), ns = Number(scale), nr = Number(rotation);
  if ([nx, ny, ns, nr].some(v => Number.isNaN(v))) return res.status(400).json({ error: 'Некорректные значения трансформаций' });

  let a = db.alignments.find(x => x.modelId === modelId && x.clothingId === clothingId);
  if (!a) {
    a = { id: genId(), modelId, clothingId, x: nx, y: ny, scale: ns, rotation: nr };
    db.alignments.push(a);
  } else {
    a.x = nx; a.y = ny; a.scale = ns; a.rotation = nr;
  }
  await saveDb();
  res.json(a);
});

app.delete('/api/alignment', async (req, res) => {
  await readDb();
  const { modelId, clothingId } = req.query;
  if (!modelId || !clothingId) return res.status(400).json({ error: 'modelId и clothingId обязательны' });
  const before = db.alignments.length;
  db.alignments = db.alignments.filter(a => !(a.modelId === modelId && a.clothingId === clothingId));
  await saveDb();
  res.json({ removed: before - db.alignments.length });
});

app.get('/api/clothes-aligned', async (req, res) => {
  await readDb();
  const { modelId } = req.query;
  if (!modelId) return res.status(400).json({ error: 'modelId об��зателен' });
  const aligned = db.alignments.filter(a => a.modelId === modelId);
  const items = aligned.map(a => {
    const cloth = db.clothes.find(c => c.id === a.clothingId);
    if (!cloth) return null;
    return { ...cloth, alignment: a };
  }).filter(Boolean);
  res.json(items);
});

app.listen(PORT, async () => {
  await readDb();
  console.log(`Server running on http://localhost:${PORT}`);
});