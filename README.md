# OpsBridge AI
### Industrial Operations Intelligence & AI Agent Platform

**Transforming industrial operational data into actionable intelligence through AI agents, evidence-based investigation and intelligent automation.**

[Live Application](https://nitika145.github.io/OpsBridgeAI/) | [GitHub Repository](https://github.com/nitika145/OpsBridgeAI) | [API Documentation](https://opsbridgeai.onrender.com/docs) | [Backend Health](https://opsbridgeai.onrender.com/health)

---

## Overview

OpsBridge AI is an AI-powered Industrial Operations Intelligence platform designed to detect operational exceptions, investigate their causes and provide evidence-based recommendations.

The platform combines Python, FastAPI, Large Language Models (LLMs), Retrieval-Augmented Generation (RAG), operational data processing and read-only AI agent tools.

Unlike a conventional monitoring dashboard or chatbot, OpsBridge AI uses an AI Agent as its central investigation engine. The agent retrieves operational evidence, examines relevant records, searches runbooks and generates structured investigation results.

The system is designed with human approval boundaries to ensure that AI recommendations do not automatically trigger consequential operational changes.

## Key Capabilities

### 1. AI-Powered Operational Investigation

- AI agent-driven incident investigation.
- Multi-tool operational data retrieval.
- Evidence-based root-cause analysis.
- Structured investigation reports.
- Recommended corrective actions.
- Human approval requirements.
- Read-only execution policy.

### 2. Operational Exception Detection

Detect operational issues across order, inventory and dispatch data.

Supported exception scenarios include:

- Duplicate dispatch records.
- Order quantity mismatches.
- Over-dispatch conditions.
- Unknown order references.
- Inventory data inconsistencies.

### 3. Retrieval-Augmented Generation (RAG)

The platform uses a knowledge base of operational runbooks to provide relevant investigation guidance.

- TF-IDF-based document retrieval.
- Similarity-based runbook matching.
- Context-aware investigation.
- Evidence-grounded recommendations.

### 4. Industrial Operations Intelligence

Analyze operational datasets to understand:

- Order fulfilment.
- Inventory availability.
- Dispatch quantities.
- Operational exceptions.
- Potential shipment discrepancies.

### 5. Intelligent Data Integration

- CSV, Excel and JSON dataset uploads.
- Google Sheets integration.
- Python-based data processing.
- FastAPI REST API endpoints.
- SQLite-based uploaded dataset storage.

### 6. Resilient AI Architecture

The platform integrates Groq LLM services while supporting deterministic rule-based fallback.

If the LLM service becomes unavailable or reaches its usage limit, the backend can continue producing rule-based investigation results.

Investigation caching also helps avoid unnecessary repeated AI requests.

---

## System Architecture

```text
             OPERATIONAL DATA SOURCES
                       |
          +------------+------------+
          |            |            |
        Orders      Inventory    Dispatch
          |            |            |
          +------------+------------+
                       |
                 DATA INGESTION
                       |
                PYTHON / FASTAPI
                       |
             EXCEPTION DETECTION
                       |
              AI AGENT ENGINE
                       |
          +------------+-------------+
          |            |             |
       Read-only      RAG          Incident
        Tools       Runbooks        Memory
          |            |             |
          +------------+-------------+
                       |
                GROQ LLM SERVICE
                       |
             INVESTIGATION ENGINE
                       |
          +------------+-------------+
          |            |             |
        Evidence    Root Cause   Recommendations
          |            |             |
          +------------+-------------+
                       |
              HUMAN APPROVAL
                       |
               OPERATIONS DASHBOARD
```

*Architecture represents the platform's current investigation flow and planned extension points.*

## Technology Stack

| Layer | Technologies |
|---|---|
| Backend | Python, FastAPI |
| AI Integration | Groq LLM API |
| AI Agent | Tool-calling architecture |
| RAG | TF-IDF, scikit-learn |
| Data Processing | Pandas, NumPy |
| Database | SQLite |
| Data Integration | REST APIs, Google Sheets |
| Frontend | HTML, CSS, JavaScript |
| Deployment | Render, GitHub Pages |
| API Documentation | Swagger / OpenAPI |

## Example: AI Agent Investigation

**Scenario: Excessive dispatch quantity**

An order contains the following operational data:

| Parameter | Value |
|---|---:|
| Order ID | ORD-1002 |
| Ordered quantity | 50 |
| Available inventory | 50 |
| Dispatch records | 2 |
| Total dispatched | 100 |
| Excess quantity | 50 |

The AI Agent:

1. Retrieves the order details.
2. Checks available inventory.
3. Retrieves dispatch history.
4. Identifies the quantity discrepancy.
5. Searches relevant operational runbooks.
6. Generates an investigation report.
7. Recommends checking transaction IDs and timestamps.
8. Requires human approval before consequential actions.

**Important:** Multiple dispatch records are not automatically treated as duplicate transactions. They may represent legitimate multiple shipments and require verification.

## API Endpoints

| Endpoint | Purpose |
|---|---|
| `GET /health` | Backend health and service status |
| `GET /incidents` | Retrieve operational incidents |
| `GET /runbooks` | Retrieve available runbooks |
| `GET /memory/{order_id}` | Retrieve incident memory |
| `POST /chat` | Interact with the operations agent |
| `POST /agent/investigate/{exception_id}` | Investigate a specific incident |
| `POST /datasets/upload` | Upload operational datasets |
| `GET /datasets` | Retrieve dataset information |
| `POST /datasets/analyze` | Analyze uploaded operational data |
| `POST /datasets/google-sheets/sync` | Synchronize Google Sheets data |

Additional Operations Engine endpoints are available through the API documentation.

## Installation and Local Setup

### Prerequisites

- Python 3.10+
- Git
- Groq API key (optional for LLM-powered investigation)
- Google Sheets credentials (optional)

### 1. Clone the repository

```bash
git clone https://github.com/nitika145/OpsBridgeAI.git
cd OpsBridgeAI
```

### 2. Create a virtual environment

```bash
python -m venv venv
```

Windows:

```bash
venv\Scripts\activate
```

### 3. Install dependencies

Install the packages specified in `requirements.txt`.

```bash
pip install -r requirements.txt
```

### 4. Configure environment variables

Create a `.env` file in the backend project directory.

```env
GROQ_API_KEY=your_groq_api_key
AI_MODEL=openai/gpt-oss-20b
```

Configure Google Sheets credentials and other environment variables according to your deployment configuration if using that integration.

Never commit API keys or service credentials to GitHub.

### 5. Run the backend

```bash
uvicorn main:app --reload
```

### 6. Open API documentation

```text
http://127.0.0.1:8000/docs
```

## Design Principles

OpsBridge AI follows these engineering principles:

- **Evidence first:** Investigation results should be supported by operational records.
- **Agent-centric architecture:** The AI Agent coordinates investigation and information retrieval.
- **Human oversight:** Consequential operational actions require human approval.
- **Resilience:** Rule-based fallback supports operation during LLM service interruptions.
- **Modularity:** Data ingestion, detection, investigation and integrations are separated into components.
- **Integration-ready:** Designed to connect with industrial and enterprise data sources.

## Roadmap

| Feature | Direction |
|---|---|
| AI Agent investigation | Implemented |
| Operational exception detection | Implemented |
| RAG runbook retrieval | Implemented |
| Google Sheets integration | Implemented |
| Dataset upload and analysis | Implemented |
| Investigation memory | Enhancement: persistent storage |
| Investigation history | Planned enhancement |
| Enterprise dashboard | Ongoing enhancement |
| MQTT and Node-RED integration | Planned |
| Grafana integration | Planned |
| Predictive operational analytics | Planned |
| Role-based access control | Planned |
| Automated testing and CI/CD | Planned |

*Roadmap items are not claims of currently implemented functionality.*

## Project Demonstration

**Live application:**  
https://nitika145.github.io/OpsBridgeAI/

**Backend API:**  
https://opsbridgeai.onrender.com/

**Interactive API documentation:**  
https://opsbridgeai.onrender.com/docs

## About the Developer

Developed by **Nitika Khurana**

An Industrial IoT and Application Support professional with experience in application operations, production support, data integration, system monitoring and automation.

This project demonstrates practical exploration and implementation of:

- AI and LLM integration.
- AI agent architecture and tool orchestration.
- Python backend development.
- Industrial operational data processing.
- REST API integration.
- Retrieval-Augmented Generation.
- Intelligent automation and operational investigation.

## License

Add an appropriate open-source license before inviting external contributions or reuse. Until then, all rights are reserved by the repository owner.

---

**OpsBridge AI — From Operational Data to Intelligent Decisions.**
