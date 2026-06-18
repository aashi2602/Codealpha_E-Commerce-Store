const express = require("express");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const app = express();
const PORT = process.env.PORT || 3000;
const DB_PATH = path.join(__dirname, "data", "db.json");

app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

function ensureDb() {
  const dir = path.dirname(DB_PATH);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  if (!fs.existsSync(DB_PATH)) {
    const starterDb = {
      products: [
        {
          id: "p1",
          name: "Noise Smart Watch",
          price: 2499,
          category: "Electronics",
          image: "https://images.unsplash.com/photo-1546868871-7041f2a55e12?auto=format&fit=crop&w=700&q=80",
          description: "A lightweight smart watch with health tracking, notifications, and a bright display.",
          stock: 12
        },
        {
          id: "p2",
          name: "Urban Backpack",
          price: 1599,
          category: "Fashion",
          image: "https://images.unsplash.com/photo-1553062407-98eeb64c6a62?auto=format&fit=crop&w=700&q=80",
          description: "Durable everyday backpack with laptop sleeve, bottle pocket, and water-resistant fabric.",
          stock: 18
        },
        {
          id: "p3",
          name: "Wireless Headphones",
          price: 3299,
          category: "Electronics",
          image: "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=700&q=80",
          description: "Comfortable over-ear headphones with deep bass, clear calls, and long battery life.",
          stock: 10
        },
        {
          id: "p4",
          name: "Running Shoes",
          price: 2799,
          category: "Sports",
          image: "https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=700&q=80",
          description: "Breathable running shoes with cushioned sole and stable grip for daily workouts.",
          stock: 15
        },
        {
          id: "p5",
          name: "Ceramic Coffee Mug",
          price: 399,
          category: "Home",
          image: "https://images.unsplash.com/photo-1514228742587-6b1558fcca3d?auto=format&fit=crop&w=700&q=80",
          description: "Minimal ceramic mug with a smooth finish, ideal for coffee, tea, and hot chocolate.",
          stock: 30
        },
        {
          id: "p6",
          name: "Desk Lamp",
          price: 1199,
          category: "Home",
          image: "https://images.unsplash.com/photo-1507473885765-e6ed057f782c?auto=format&fit=crop&w=700&q=80",
          description: "Adjustable LED desk lamp with warm and cool light modes for study or work.",
          stock: 14
        }
      ],
      users: [],
      orders: []
    };
    fs.writeFileSync(DB_PATH, JSON.stringify(starterDb, null, 2));
  }
}

function readDb() {
  ensureDb();
  return JSON.parse(fs.readFileSync(DB_PATH, "utf8"));
}

function writeDb(db) {
  fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2));
}

function hashPassword(password, salt = crypto.randomBytes(16).toString("hex")) {
  const hash = crypto.pbkdf2Sync(password, salt, 1000, 64, "sha512").toString("hex");
  return `${salt}:${hash}`;
}

function verifyPassword(password, savedHash) {
  const [salt, hash] = savedHash.split(":");
  return hashPassword(password, salt) === `${salt}:${hash}`;
}

function publicUser(user) {
  return { id: user.id, name: user.name, email: user.email };
}

app.get("/api/products", (req, res) => {
  const db = readDb();
  res.json(db.products);
});

app.get("/api/products/:id", (req, res) => {
  const db = readDb();
  const product = db.products.find((item) => item.id === req.params.id);
  if (!product) return res.status(404).json({ message: "Product not found" });
  res.json(product);
});

app.post("/api/register", (req, res) => {
  const { name, email, password } = req.body;
  if (!name || !email || !password) {
    return res.status(400).json({ message: "Name, email, and password are required" });
  }

  const db = readDb();
  const normalizedEmail = email.toLowerCase().trim();
  if (db.users.some((user) => user.email === normalizedEmail)) {
    return res.status(409).json({ message: "Email already registered" });
  }

  const user = {
    id: `u_${Date.now()}`,
    name: name.trim(),
    email: normalizedEmail,
    passwordHash: hashPassword(password),
    createdAt: new Date().toISOString()
  };
  db.users.push(user);
  writeDb(db);
  res.status(201).json({ user: publicUser(user) });
});

app.post("/api/login", (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) return res.status(400).json({ message: "Email and password are required" });

  const db = readDb();
  const user = db.users.find((item) => item.email === email.toLowerCase().trim());
  if (!user || !verifyPassword(password, user.passwordHash)) {
    return res.status(401).json({ message: "Invalid email or password" });
  }
  res.json({ user: publicUser(user) });
});

app.post("/api/orders", (req, res) => {
  const { user, items, address, paymentMethod } = req.body;
  if (!user || !user.email || !Array.isArray(items) || items.length === 0 || !address) {
    return res.status(400).json({ message: "User, cart items, and address are required" });
  }

  const db = readDb();
  const orderItems = [];
  let total = 0;

  for (const item of items) {
    const product = db.products.find((entry) => entry.id === item.productId);
    const quantity = Number(item.quantity);
    if (!product || !Number.isInteger(quantity) || quantity < 1) {
      return res.status(400).json({ message: "Invalid cart item" });
    }
    if (product.stock < quantity) {
      return res.status(409).json({ message: `${product.name} has only ${product.stock} items in stock` });
    }
    orderItems.push({
      productId: product.id,
      name: product.name,
      price: product.price,
      quantity
    });
    total += product.price * quantity;
  }

  for (const item of orderItems) {
    const product = db.products.find((entry) => entry.id === item.productId);
    product.stock -= item.quantity;
  }

  const order = {
    id: `ORD-${Date.now()}`,
    user,
    items: orderItems,
    address,
    paymentMethod: paymentMethod || "Cash on Delivery",
    total,
    status: "Processing",
    createdAt: new Date().toISOString()
  };
  db.orders.unshift(order);
  writeDb(db);
  res.status(201).json(order);
});

app.get("/api/orders", (req, res) => {
  const db = readDb();
  res.json(db.orders);
});

app.get("*", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

app.listen(PORT, () => {
  console.log(`E-commerce site running at http://localhost:${PORT}`);
});
