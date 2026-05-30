const express = require('express');
const router = express.Router();
const Transaction = require('../models/Transaction');
const Product = require('../models/Product');
const { metrics } = require('../config/metrics');

// Local fallback in case MongoDB is unavailable
let localMockTransactions = [];

const mongoose = require('mongoose');

// GET all transactions
router.get('/', async (req, res) => {
  try {
    if (mongoose.connection.readyState !== 1) {
      return res.json(localMockTransactions);
    }
    const transactions = await Transaction.find().sort({ createdAt: -1 });
    if (transactions.length === 0) {
      return res.json(localMockTransactions);
    }
    res.json(transactions);
  } catch (err) {
    res.json(localMockTransactions);
  }
});

// POST check out new transaction
router.post('/', async (req, res) => {
  const { items, subtotal, tax, total, paymentMethod } = req.body;

  if (!items || items.length === 0) {
    return res.status(400).json({ error: 'No items in transaction' });
  }

  try {
    // 1. Process inventory updates (deduct stock)
    for (const item of items) {
      if (item.productId && !item.productId.startsWith('mockid')) {
        await Product.findByIdAndUpdate(item.productId, {
          $inc: { stock: -item.quantity }
        });
      }
    }

    // 2. Save transaction to MongoDB
    let savedTransaction;
    try {
      const transaction = new Transaction({ items, subtotal, tax, total, paymentMethod });
      savedTransaction = await transaction.save();
    } catch (dbErr) {
      console.log('MongoDB disconnected, saving transaction locally in-memory...');
      savedTransaction = {
        _id: `mocktxn_${Date.now()}`,
        items,
        subtotal,
        tax,
        total,
        paymentMethod,
        createdAt: new Date().toISOString()
      };
      localMockTransactions.unshift(savedTransaction);
    }

    // 3. Update Prometheus custom metrics
    metrics.transactionTotal.inc({ payment_method: paymentMethod || 'CASH' });
    metrics.revenueTotal.inc(total);

    // Update items sold metric
    items.forEach(item => {
      metrics.itemsSoldTotal.inc({ category: item.category || 'General' }, item.quantity);
    });

    res.status(201).json(savedTransaction);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

const generateSyntheticHistory = (res) => {
  console.log('Generating synthetic 30-day history for AI forecasting...');
  const history = [];
  const now = new Date();
  for (let i = 29; i >= 0; i--) {
    const date = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
    const dayOfWeek = date.getDay(); // 0 is Sunday, 6 is Saturday
    const multiplier = dayOfWeek === 0 || dayOfWeek === 6 ? 1.5 : 1.0; // higher weekend sales
    const base = 400 + Math.random() * 200;
    const totalSales = Math.round(base * multiplier);
    history.push({
      date: date.toISOString().split('T')[0],
      sales: totalSales,
      transactionsCount: Math.round(totalSales / 18), // avg transaction size $18
    });
  }
  return res.json(history);
};

// GET simulated history for forecasting (last 30 days of sales)
router.get('/history', async (req, res) => {
  try {
    if (mongoose.connection.readyState !== 1) {
      // Return synthetic history immediately if DB is offline
      return generateSyntheticHistory(res);
    }
    let transactions = await Transaction.find();
    if (transactions.length < 10) {
      return generateSyntheticHistory(res);
    }

    // If we have actual DB transactions, aggregate them by day
    const aggregated = {};
    transactions.forEach(t => {
      const dateStr = new Date(t.createdAt).toISOString().split('T')[0];
      if (!aggregated[dateStr]) {
        aggregated[dateStr] = { sales: 0, count: 0 };
      }
      aggregated[dateStr].sales += t.total;
      aggregated[dateStr].count += 1;
    });

    const history = Object.keys(aggregated).sort().map(date => ({
      date,
      sales: Math.round(aggregated[date].sales),
      transactionsCount: aggregated[date].count
    }));

    res.json(history);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
