# About EquiWatch: Design & Architecture

This document provides a comprehensive overview of the design philosophy, data mechanics, and robust deployment strategies implemented in the EquiWatch Horse Management System.

---

## 🛡️ Cybersecurity Standards Followed

EquiWatch adopts security-first best practices to ensure user authorization and data protection, mitigating modern web vulnerabilities.

1. **Robust Password Hashing:** 
   - Passwords are never stored in plaintext. They are mathematically salted and hashed utilizing the `bcrypt` algorithm via the `passlib` library. This renders reverse-engineering or hash-cracking attempts mathematically unfeasible.
2. **Stateless JWT Authorization:** 
   - Application sessions utilize JSON Web Tokens (JWT) via `python-jose`. JWTs securely sign user identity logic with an environmental secret key, making identity forgery impossible without the server key.
3. **Multi-Tenant Data Isolation:** 
   - Database queries uniquely tether specific records to the authenticated user's `owner_id`. This strict owner-scoping guarantees that even by guessing database IDs (BOLA/IDOR prevention), users cannot query, modify, or delete another owner's horse details.
4. **Brute Force Protection (Rate Limiting):**
   - Implemented `slowapi` to restrict the number of network requests a single IP can make within a time frame. This prevents automated scripts from rapidly testing guessed passwords on the `/api/auth/login` endpoint or deliberately bottlenecking server resources (DDoS mitigation).
5. **Environment-Based Configuration:** 
   - All cryptographic constraints via `SECRET_KEY` and MongoDB structural endpoints `MONGO_URI` are pulled dynamically from `.env` files. No sensitive keys are hardcoded into Git.
6. **HTTP Security Headers:**
   - Custom FastAPI response middlewares manually append crucial networking headers. This restricts Cross-Origin Resource Sharing (CORS) strictly to trusted web-deploy domains and blocks MIME-sniffing or iframe injection.

---

## 🧬 Data Processing & Machine Learning

EquiWatch relies on a robust data-cleaning and synthetic processing pipeline to fuel its predictive health models accurately.

1. **Intelligent Data Imputation**:
   - The initial clinical dataset (`horse.csv`) inherently contains clinical data gaps. The ML processor bifurcates the columns programmatically using `is_numeric_dtype`: missing continuous numerical columns (like weights or vitals) are imputed using statistical medians, whereas sparse categorical strings get bundled into an "Unknown" class, rather than entirely dropping imperfect metrics.
2. **Categorical Matrix Encoding**:
   - Since machine learning algorithms operate purely in vector spaces, string classifiers (e.g., Horse breeds, coat colors, specific surgical history) are strictly pipelined through `LabelEncoder` transformations to convert text to interpretable continuous integer nodes.
3. **SMOTE Minority Data Augmentation**:
   - **The Problem:** The native 299-record dataset suffers from high class imbalance (frequent stable horses, but rarer euthanized cases), artificially biasing models towards predicting "stable."
   - **The Solution:** The `imbalanced-learn` SMOTE (Synthetic Minority Over-sampling Technique) generates algorithmic synthetic clones based on the K-Nearest-Neighbors parameter space. It dynamically bolsters our raw 299 records into an evenly distributed ~1059 records across all outcomes.
4. **Ensemble AI Testing**:
   - EquiWatch independently trains **Random Forest**, **Logistic Regression**, and **Support Vector Machine (SVM)** classifiers on both the original dataset vs. the SMOTE-enhanced datastream, rendering comparative empirical accuracies on unseen validation sets.
5. **Feature Importance Highlighting**:
   - The primary Random Forest branches are analyzed mathematically utilizing Gini importance rules to discover which vital metrics most strongly predict horse survival. 

---

## ☁️ Cloud Deployability Architecture

The entire stack is strictly decoupled to ensure zero-friction, highly scalable cloud integration (AWS EC2/ECS, DigitalOcean, Azure).

1. **Full Containerization (Docker)**:
   - **Backend:** A lightweight `python:3.11-slim` image precisely isolates the complex C-based data-science pip libraries (`pandas`, `scikit-learn`, `uvicorn`) cleanly away from the host OS.
   - **Frontend:** Utilizing an advanced multi-stage pipeline, the React frontend is fundamentally built via Node, then automatically injected and statically hosted on a production-grade Alpine `Nginx` web server container mapping to port 80.
2. **Docker Compose Orchestration**:
   - Complex internal network bridging is entirely managed by `docker-compose.yml`. 
   - One line (`docker-compose up -d --build`) simultaneously spins up:
      1. A scalable `mongodb:7` data bucket with persistent local volumes.
      2. The Python AI Backend server.
      3. The React/Vite user interface.
3. **Stateless Operations**:
   - The FastAPI backend inherently caches nothing onto the disk drive (besides models kept in temporary RAM memory). If traffic spikes tremendously, cloud load balancers can endlessly clone the backend container horizontally without consequence.
4. **Environment Portability**:
   - Since everything is modularized, taking the application from `localhost:5173` to `https://my-equiwatch-app.com` theoretically only requires changing the `<CORS_ORIGINS>` and backend `<VITE_API_URL>` in localized GitHub secrets or bash environment variables on AWS without requiring massive code rewrites.
