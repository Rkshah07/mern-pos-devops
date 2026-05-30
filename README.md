# AI-Integrated MERN POS System with DevOps Toolchain

Welcome to **NexPOS AI**, aPoint-of-Sale (POS) dashboard featuring statistical sales forecasting, cross-product recommendations, and containerized orchestration. This project integrates React, Node.js/Express, Python Flask, MongoDB, Docker, Kubernetes, Jenkins, Prometheus, and Grafana.

---

## 🏗️ Project Architecture & Ports

The application operates as a microservice mesh. Here are the ports mapped when running locally:

| Service | Technology | Port (Local) | Endpoint / Path |
| --- | --- | --- | --- |
| **Frontend UI** | React SPA (Vite + Nginx) | `3000` | `http://localhost:3000` |
| **Backend API** | Express & MongoDB Driver | `5000` | `http://localhost:5000` (`/metrics`, `/api/*`) |
| **AI microservice** | Python Flask & NumPy | `8000` | `http://localhost:8000` (`/metrics`, `/forecast`) |
| **Database** | MongoDB 6.0 | `27017` | `mongodb://localhost:27017` |
| **Metrics Collector**| Prometheus Server | `9090` | `http://localhost:9090` |
| **Monitoring Dashboard**| Grafana UI | `3001` | `http://localhost:3001` (Creds: `admin` / `admin`) |

---

## 🚀 Running Locally with Docker Compose

Ensure Docker Desktop is running, then execute:

```bash
# 1. Clone/navigate to the project directory
cd mern-pos-devops

# 2. Build and launch all containers (microservices + database + monitoring)
docker-compose up -d --build

# 3. Check logs to ensure successful startup
docker-compose logs -f
```

### ⚡ Validating Key Components:
- **POS Checkout & Inventory**: Open `http://localhost:3000`. You can add items, choose payment methods, and check out. It will decrement stock. Under the **Inventory** tab, you can add new items or update stock numbers.
- **AI Forecasting**: Go to the **AI Analytics** tab and click `Run AI Forecast`. The system will generate a synthetic 30-day historical chart and request a 7-day projection from the Flask AI engine.
- **Scrape Testing**: Check Prometheus metrics endpoint by navigating to `http://localhost:5000/metrics` (Backend metrics) and `http://localhost:8000/metrics` (AI metrics).
- **Grafana Visualization**:
  1. Open `http://localhost:3001` and log in with user: `admin`, password: `admin`.
  2. Navigate to **Connections -> Data Sources** and add `http://prometheus:9090` as the Prometheus URL.
  3. Create panels tracking key metrics:
     - `pos_transactions_total`: Rate of purchases processed.
     - `pos_revenue_total_dollars`: Revenue processed in real time.
     - `ai_inference_duration_seconds_bucket`: Latency of AI predictions.
     - `pos_http_requests_total`: Express router load count.

---

## 🎡 Deploying to Kubernetes

Deploy the entire stack to your Minikube or cloud Kubernetes cluster using:

```bash
# Apply all deployment specifications
kubectl apply -f k8s/

# Verify that all pods are starting up successfully
kubectl get pods -l app=backend
kubectl get pods -l app=frontend
kubectl get pods -l app=ai-service

# Check Ingress rules routing
kubectl get ingress
```

*Note: You may want to replace `your-dockerhub-username` in the deployment YAMLs with your actual registry handle.*

---

## 🤖 CI/CD Pipeline (Jenkins)

The pipeline is defined in [Jenkinsfile](file:///C:/Users/Lenovo/.gemini/antigravity/scratch/mern-pos-devops/jenkins/Jenkinsfile) inside the `jenkins/` directory.

### Stages Executed:
1. **Checkout & Lint**: Checks workspace integrity.
2. **Test & Audit**: Simulates testing and code security scans.
3. **Docker Build**: Compiles Docker images for the frontend, backend, and AI service tagged with the Jenkins build ID.
4. **Docker Push**: Pushes built containers to the Docker Registry.
5. **K8s Deploy**: Deploys resource manifests to the cluster and performs a zero-downtime rolling update via `kubectl set image`.
