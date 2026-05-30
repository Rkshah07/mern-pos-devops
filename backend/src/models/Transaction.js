const mongoose = require('mongoose');

const TransactionItemSchema = new mongoose.Schema({
  productId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Product',
    required: true,
  },
  name: String,
  sku: String,
  quantity: {
    type: Number,
    required: true,
    min: 1,
  },
  price: {
    type: Number,
    required: true,
  }
});

const TransactionSchema = new mongoose.Schema({
  items: [TransactionItemSchema],
  subtotal: {
    type: Number,
    required: true,
  },
  tax: {
    type: Number,
    required: true,
  },
  total: {
    type: Number,
    required: true,
  },
  paymentMethod: {
    type: String,
    enum: ['CASH', 'CARD', 'MOBILE'],
    default: 'CASH',
  }
}, { timestamps: true });

module.exports = mongoose.model('Transaction', TransactionSchema);
