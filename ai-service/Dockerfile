FROM python:3.10-slim

WORKDIR /usr/src/app

# Install system dependencies if any are needed
RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential \
    && rm -rf /var/lib/apt/lists/*

# Install python packages
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copy source code
COPY . .

# Expose port and start via Gunicorn
EXPOSE 8000
ENV FLASK_ENV=production

CMD ["gunicorn", "--bind", "0.0.0.0:8000", "--chdir", "app", "app:app"]
