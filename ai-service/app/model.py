import numpy as np
from datetime import datetime, timedelta

def forecast_sales(history):
    """
    Predicts sales for the next 7 days using simple linear regression.
    'history' is a list of dicts: [{'date': 'YYYY-MM-DD', 'sales': float, ...}]
    """
    n = len(history)
    if n == 0:
        return []

    # Sort history by date to ensure proper ordering
    sorted_history = sorted(history, key=lambda x: x['date'])
    
    # Extract values
    y = np.array([item['sales'] for item in sorted_history])
    x = np.arange(n)
    
    # Linear regression formula: y = mx + c
    x_mean = np.mean(x)
    y_mean = np.mean(y)
    
    numerator = np.sum((x - x_mean) * (y - y_mean))
    denominator = np.sum((x - x_mean) ** 2)
    
    # Avoid division by zero
    m = numerator / denominator if denominator != 0 else 0
    c = y_mean - m * x_mean

    # Extract last date
    last_date_str = sorted_history[-1]['date']
    last_date = datetime.strptime(last_date_str, "%Y-%m-%d")

    predictions = []
    for i in range(1, 8):
        future_day = last_date + timedelta(days=i)
        pred_x = n + i - 1
        pred_sales = m * pred_x + c
        # Clip to 0 (no negative sales)
        pred_sales = max(0.0, float(pred_sales))
        
        # Confidence decays as we forecast further out
        confidence = max(50.0, 95.0 - (i * 4.0))

        predictions.append({
            "date": future_day.strftime("%Y-%m-%d"),
            "sales": round(pred_sales, 2),
            "confidence": round(confidence, 1)
        })
        
    return predictions

def recommend_items(current_cart):
    """
    Simple cross-selling recommendation rules based on category.
    """
    recommendations = []
    categories_in_cart = {item.get('category', '').lower() for item in current_cart}
    
    # Hardcoded association rules (e.g. coffee -> croissant, food -> merchandise, etc.)
    if 'beverages' in categories_in_cart:
        recommendations.append({
            "name": "Croissant (Butter)",
            "sku": "BAKE-CRO-04",
            "price": 3.50,
            "category": "Food",
            "reason": "Popularly bought with coffee"
        })
    if 'food' in categories_in_cart:
        recommendations.append({
            "name": "Ceramic Coffee Mug",
            "sku": "MERCH-MUG-06",
            "price": 12.00,
            "category": "Merchandise",
            "reason": "Get a matching mug with your muffin"
        })
    if len(categories_in_cart) == 0:
        # Default recommendation
        recommendations.append({
            "name": "Organic Espresso Beans",
            "sku": "ESP-ORG-01",
            "price": 14.99,
            "category": "Beverages",
            "reason": "Staff pick of the month"
        })
        
    return recommendations
