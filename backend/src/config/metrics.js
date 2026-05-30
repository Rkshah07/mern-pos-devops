const client = require('prom-client');

// Create a Registry
const register = new client.Registry();

// Add default metrics (CPU, Memory, etc.)
client.collectDefaultMetrics({ register });

// Custom business metrics for POS
const httpRequestsTotal = new client.Counter({
  name: 'pos_http_requests_total',
  help: 'Total number of HTTP requests processed',
  labelNames: ['method', 'route', 'status_code'],
});

const transactionTotal = new client.Counter({
  name: 'pos_transactions_total',
  help: 'Total number of transactions completed',
  labelNames: ['payment_method'],
});

const revenueTotal = new client.Counter({
  name: 'pos_revenue_total_dollars',
  help: 'Total sales revenue processed in dollars',
});

const itemsSoldTotal = new client.Counter({
  name: 'pos_items_sold_total',
  help: 'Total number of items sold',
  labelNames: ['category'],
});

const aiRequestsTotal = new client.Counter({
  name: 'pos_ai_requests_total',
  help: 'Total requests sent to the AI Prediction microservice',
  labelNames: ['status'],
});

const aiLatencyHistogram = new client.Histogram({
  name: 'pos_ai_request_duration_seconds',
  help: 'Duration of AI microservice calls in seconds',
  buckets: [0.1, 0.3, 0.5, 1.0, 2.0, 5.0],
});

// Register metrics
register.registerMetric(httpRequestsTotal);
register.registerMetric(transactionTotal);
register.registerMetric(revenueTotal);
register.registerMetric(itemsSoldTotal);
register.registerMetric(aiRequestsTotal);
register.registerMetric(aiLatencyHistogram);

module.exports = {
  register,
  metrics: {
    httpRequestsTotal,
    transactionTotal,
    revenueTotal,
    itemsSoldTotal,
    aiRequestsTotal,
    aiLatencyHistogram,
  }
};
