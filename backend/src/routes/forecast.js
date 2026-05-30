const express = require('express');
const router = express.Router();
const http = require('http');
const { metrics } = require('../config/metrics');

const AI_SERVICE_URL = process.env.AI_SERVICE_URL || 'http://localhost:8000';

// Simple JS fallback forecasting if AI microservice is down
const runLocalForecast = (history) => {
  console.log('Using local fallback forecasting engine...');
  // Simple linear regression + 7-day extrapolation
  const n = history.length;
  if (n === 0) return Array(7).fill(0);
  
  let sumX = 0, sumY = 0, sumXY = 0, sumXX = 0;
  history.forEach((h, i) => {
    sumX += i;
    sumY += h.sales;
    sumXY += i * h.sales;
    sumXX += i * i;
  });

  const slope = (n * sumXY - sumX * sumY) / (n * sumXX - sumX * sumX || 1);
  const intercept = (sumY - slope * sumX) / n;

  const predictions = [];
  const lastDate = new Date(history[history.length - 1].date);

  for (let i = 1; i <= 7; i++) {
    const nextDate = new Date(lastDate.getTime() + i * 24 * 60 * 60 * 1000);
    const predictedSales = Math.max(0, Math.round(slope * (n + i - 1) + intercept));
    predictions.push({
      date: nextDate.toISOString().split('T')[0],
      sales: predictedSales,
      confidence: Math.round(80 - i * 2) // lower confidence further out
    });
  }
  return predictions;
};

router.post('/', async (req, res) => {
  const { history } = req.body;

  if (!history || !Array.isArray(history) || history.length === 0) {
    return res.status(400).json({ error: 'Sales history is required for forecasting' });
  }

  const startTime = process.hrtime();
  
  // Prepare payload for AI microservice
  const postData = JSON.stringify({ history });

  const url = new URL(AI_SERVICE_URL);
  const options = {
    hostname: url.hostname,
    port: url.port,
    path: '/forecast',
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Content-Length': Buffer.byteLength(postData)
    },
    timeout: 3000 // 3 seconds timeout
  };

  const reqAi = http.request(options, (resAi) => {
    let rawData = '';
    resAi.on('data', (chunk) => { rawData += chunk; });
    resAi.on('end', () => {
      const diff = process.hrtime(startTime);
      const latency = diff[0] + diff[1] / 1e9;
      
      metrics.aiRequestsTotal.inc({ status: 'success' });
      metrics.aiLatencyHistogram.observe(latency);

      try {
        const parsedData = JSON.parse(rawData);
        res.json({ source: 'ai-microservice', predictions: parsedData.predictions });
      } catch (err) {
        console.error('Failed to parse AI response:', err.message);
        const fallback = runLocalForecast(history);
        res.json({ source: 'local-fallback', predictions: fallback });
      }
    });
  });

  reqAi.on('error', (err) => {
    const diff = process.hrtime(startTime);
    const latency = diff[0] + diff[1] / 1e9;
    
    metrics.aiRequestsTotal.inc({ status: 'failed' });
    metrics.aiLatencyHistogram.observe(latency);
    
    console.error(`AI Microservice connection error: ${err.message}. Using fallback forecast.`);
    const fallback = runLocalForecast(history);
    res.json({ source: 'local-fallback', predictions: fallback });
  });

  reqAi.on('timeout', () => {
    reqAi.destroy(new Error('Timeout'));
  });

  reqAi.write(postData);
  reqAi.end();
});

module.exports = router;
