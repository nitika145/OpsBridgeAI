# OpsBridge AI
### AI-Powered Industrial Operations Intelligence Platform

OpsBridge AI is an open-source industrial operations intelligence platform that combines deterministic exception detection, AI-powered incident investigation, Retrieval-Augmented Generation (RAG), and operational data analysis.

It helps identify operational discrepancies across orders, inventory, and dispatch data, investigate potential root causes, and provide evidence-based recommendations.

## 🚀 Live Project

| Resource | Link |
|---|---|
| **Live Dashboard** | https://nitika145.github.io/OpsBridgeAI/ |
| **GitHub Repository** | https://github.com/nitika145/OpsBridgeAI |
| **Backend API** | https://opsbridgeai.onrender.com |
| **API Documentation (Swagger)** | https://opsbridgeai.onrender.com/docs |
| **Backend Health Check** | https://opsbridgeai.onrender.com/health |

## ✨ Key Features

- **Operational Data Ingestion:** Upload orders, inventory, and dispatch datasets using CSV, Excel, and JSON files.
- **Automated Exception Detection:** Identify over-dispatch, quantity mismatches, and insufficient inventory.
- **AI-Powered Investigation:** Use Groq LLM integration to investigate incidents and identify potential root causes.
- **RAG-Based Knowledge Retrieval:** Retrieve relevant operational runbooks using TF-IDF-based document retrieval.
- **Evidence-Based Analysis:** Generate investigation results using operational records and supporting evidence.
- **AI Operations Assistant:** Ask questions about operational incidents and data.
- **Incident Memory:** Maintain investigation context associated with operational orders.
- **REST API:** Expose backend functionality through FastAPI endpoints.

## 🏗️ Architecture

```text
Operational Data
(Orders / Inventory / Dispatch)
          |
          v
     FastAPI Backend
          |
          v
   Data Ingestion Layer
          |
          v
 Operational Exception Engine
          |
          v
    Evidence Builder
          |
          v
    RAG Runbook Retrieval
          |
          v
    Groq LLM Integration
          |
          v
 AI Investigation & Recommendations
          |
          v
    OpsBridge Dashboard
```

## 🛠️ Technology Stack

| Component | Technology |
|---|---|
| Frontend | HTML, CSS, JavaScript |
| Backend | Python, FastAPI |
| Data Processing | Pandas, NumPy |
| AI / LLM | Groq API |
| RAG | Scikit-learn, TF-IDF |
| Database | SQLite |
| File Processing | CSV, Excel, JSON |
| Deployment | GitHub Pages, Render |

## 🔍 Operational Exception Detection

The platform currently supports detection of:

| Exception | Description |
|---|---|
| OVER_DISPATCH | Dispatched quantity exceeds ordered quantity |
| QUANTITY_MISMATCH | Ordered and dispatched quantities differ |
| INSUFFICIENT_INVENTORY | Available inventory is below the ordered quantity |

The exception engine identifies discrepancies, while the AI investigation layer provides supporting analysis and recommended actions.

## 🔌 API Endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/` | Application information |
| GET | `/health` | Backend health status |
| GET | `/incidents` | Retrieve operational incidents |
| GET | `/runbooks` | Retrieve knowledge-base runbooks |
| GET | `/datasets` | List uploaded datasets |
| POST | `/datasets/upload` | Upload operational datasets |
| POST | `/datasets/analyze` | Analyze uploaded datasets |
| GET | `/memory/{order_id}` | Retrieve incident memory |
| POST | `/chat` | Ask the AI operations assistant |

Explore and test the APIs through the [Swagger documentation](https://opsbridgeai.onrender.com/docs).

## 💻 Run Locally

### 1. Clone the repository

```bash
git clone https://github.com/nitika145/OpsBridgeAI.git
cd OpsBridgeAI
```

### 2. Create a virtual environment

```bash
python -m venv venv
```

Activate it:

**Windows**
```bash
venv\Scripts\activate
```

**Linux / macOS**
```bash
source venv/bin/activate
```

### 3. Install dependencies

```bash
pip install -r requirements.txt
```

### 4. Configure the Groq API key

Set your API key as an environment variable:

```bash
GROQ_API_KEY=your_groq_api_key
```

Do not commit API keys or other secrets to GitHub.

### 5. Start the backend

```bash
uvicorn main:app --reload
```

Open:

```text
http://127.0.0.1:8000
```

API documentation:

```text
http://127.0.0.1:8000/docs
```

## 🔐 Security and Operational Notes

- AI recommendations are intended to support human investigation, not replace operational approvals.
- The current deployment is a demonstration and development platform, not a production-hardened multi-tenant service.
- Authentication, workspace isolation, persistent production storage, and additional operational security controls are future enhancements.
- Keep API credentials in environment variables.

## 🗺️ Roadmap

- [ ] Multi-user authentication and workspace isolation
- [ ] Persistent production database
- [ ] MQTT and IoT telemetry integration
- [ ] Node-RED workflow integration
- [ ] Additional industrial protocols and data adapters
- [ ] Advanced AI agent orchestration
- [ ] Human-approved operational workflows
- [ ] Advanced monitoring and reporting

## 👩‍💻 Author

**Nitika Khurana**

GitHub: https://github.com/nitika145

---

*OpsBridge AI — Bridging Industrial Operations, Data Intelligence, and AI.*
