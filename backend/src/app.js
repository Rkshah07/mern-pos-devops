require('dotenv').config();
const express = require('express');
const cors = require('cors');
const connectDB = require('./config/db');
const { register, metrics } = require('./config/metrics');

const app = express();
const PORT = process.env.PORT || 5000;

// Connect Database
connectDB();

// Middlewares
app.use(cors());
app.use(express.json());

// Prometheus Scrape Endpoint
app.get('/metrics', async (req, res) => {
  try {
    res.set('Content-Type', register.contentType);
    res.end(await register.metrics());
  } catch (err) {
    res.status(500).end(err);
  }
});

// Middleware to track general HTTP metrics
app.use((req, res, next) => {
  res.on('finish', () => {
    // Exclude metrics scrape calls to avoid cluttering
    if (req.originalUrl !== '/metrics') {
      metrics.httpRequestsTotal.inc({
        method: req.method,
        route: req.route ? req.route.path : 'unknown',
        status_code: res.statusCode
      });
    }
  });
  next();
});

// Routes
app.use('/api/products', require('./routes/products'));
app.use('/api/transactions', require('./routes/transactions'));
app.use('/api/forecast', require('./routes/forecast'));

// Liveness check for K8s probe
app.get('/healthz', (req, res) => {
  res.status(200).json({ status: 'UP', timestamp: new Date() });
});

app.listen(PORT, () => {
  console.log(`Backend server running on port ${PORT}`);
});
