const express = require('express');
const router = express.Router();
const Product = require('../models/Product');

// Predefined mock products to seed the DB if empty
const seedProducts = [
  { name: 'Organic Espresso Beans', sku: 'ESP-ORG-01', price: 14.99, category: 'Beverages', stock: 50, imageUrl: '' },
  { name: 'Cold Brew Concentrate', sku: 'COLD-BRW-02', price: 9.99, category: 'Beverages', stock: 40, imageUrl: '' },
  { name: 'Almond Milk (Barista)', sku: 'MILK-ALM-03', price: 4.50, category: 'Ingredients', stock: 120, imageUrl: '' },
  { name: 'Croissant (Butter)', sku: 'BAKE-CRO-04', price: 3.50, category: 'Food', stock: 30, imageUrl: '' },
  { name: 'Chocolate Muffin', sku: 'BAKE-MUF-05', price: 3.99, category: 'Food', stock: 25, imageUrl: '' },
  { name: 'Ceramic Coffee Mug', sku: 'MERCH-MUG-06', price: 12.00, category: 'Merchandise', stock: 15, imageUrl: '' },
  { name: 'Reusable Coffee Filter', sku: 'MERCH-FIL-07', price: 7.50, category: 'Merchandise', stock: 60, imageUrl: '' },
];

const mongoose = require('mongoose');

// Helper to seed data if mongoose is connected
const checkAndSeed = async () => {
  if (mongoose.connection.readyState !== 1) {
    console.log('Database not connected. Skipping DB product seeding.');
    return;
  }
  try {
    const count = await Product.countDocuments();
    if (count === 0) {
      console.log('Product database is empty. Seeding mock POS products...');
      await Product.insertMany(seedProducts);
      console.log('Mock POS products seeded successfully.');
    }
  } catch (err) {
    console.error('Failed to seed products (likely DB disconnected):', err.message);
  }
};

// Seed immediately on startup
setTimeout(checkAndSeed, 2000);

// GET all products
router.get('/', async (req, res) => {
  try {
    if (mongoose.connection.readyState !== 1) {
      return res.json(seedProducts.map((p, idx) => ({ ...p, _id: `mockid_${idx}` })));
    }
    const products = await Product.find();
    if (products.length === 0) {
      // Fallback if Mongo is disconnected or empty
      return res.json(seedProducts.map((p, idx) => ({ ...p, _id: `mockid_${idx}` })));
    }
    res.json(products);
  } catch (err) {
    res.json(seedProducts.map((p, idx) => ({ ...p, _id: `mockid_${idx}` })));
  }
});

// POST a product
router.post('/', async (req, res) => {
  const { name, sku, price, category, stock } = req.body;
  try {
    const newProduct = new Product({ name, sku, price, category, stock });
    const saved = await newProduct.save();
    res.status(201).json(saved);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT update product stock/price
router.put('/:id', async (req, res) => {
  try {
    const updated = await Product.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!updated) {
      return res.status(404).json({ error: 'Product not found' });
    }
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
