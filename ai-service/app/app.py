import time
from flask import Flask, request, jsonify
from flask_cors import CORS
from prometheus_client import Counter, Histogram, make_wsgi_app
from werkzeug.middleware.dispatcher import DispatcherMiddleware

from model import forecast_sales, recommend_items

app = Flask(__name__)
CORS(app)

# Custom Prometheus Metrics
INFERENCES_TOTAL = Counter(
    'ai_inferences_total',
    'Total number of AI inferences executed',
    ['endpoint']
)
INFERENCE_DURATION = Histogram(
    'ai_inference_duration_seconds',
    'Time spent running AI models in seconds',
    ['endpoint']
)

@app.route('/healthz', methods=['GET'])
def health_check():
    return jsonify({"status": "healthy", "service": "ai-service"}), 200

@app.route('/forecast', methods=['POST'])
def forecast():
    start_time = time.time()
    INFERENCES_TOTAL.labels(endpoint='forecast').inc()

    data = request.get_json() or {}
    history = data.get('history', [])
    
    if not history:
        return jsonify({"error": "History data is required"}), 400
        
    try:
        predictions = forecast_sales(history)
        duration = time.time() - start_time
        INFERENCE_DURATION.labels(endpoint='forecast').observe(duration)
        return jsonify({"predictions": predictions}), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route('/recommend', methods=['POST'])
def recommend():
    start_time = time.time()
    INFERENCES_TOTAL.labels(endpoint='recommend').inc()

    data = request.get_json() or {}
    cart = data.get('cart', [])
    
    try:
        recommendations = recommend_items(cart)
        duration = time.time() - start_time
        INFERENCE_DURATION.labels(endpoint='recommend').observe(duration)
        return jsonify({"recommendations": recommendations}), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 500

# Mount Prometheus WSGI app to serve /metrics
app.wsgi_app = DispatcherMiddleware(app.wsgi_app, {
    '/metrics': make_wsgi_app()
})

if __name__ == '__main__':
    # Start the Flask development server on port 8000
    app.run(host='0.0.0.0', port=8000)
