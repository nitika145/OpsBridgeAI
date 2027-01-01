# OpsBridge AI
### Industrial Operations Intelligence & AI Agent Platform

**From operational data to evidence-based decisions.**

[![Live Application](https://img.shields.io/badge/Live%20Application-Visit-2563eb)](https://nitika145.github.io/OpsBridgeAI/)
[![Backend API](https://img.shields.io/badge/Backend-FastAPI-009688)](https://opsbridgeai.onrender.com/docs)
[![Python](https://img.shields.io/badge/Python-3.10%2B-blue)](https://www.python.org/)
[![AI](https://img.shields.io/badge/AI-Agent%20Powered-purple)](https://github.com/nitika145/OpsBridgeAI)

[Live Application](https://nitika145.github.io/OpsBridgeAI/) | [GitHub Repository](https://github.com/nitika145/OpsBridgeAI) | [API Documentation](https://opsbridgeai.onrender.com/docs) | [Backend Health](https://opsbridgeai.onrender.com/health)

---

## 1. Overview

OpsBridge AI is an AI-powered industrial operations intelligence platform that investigates operational exceptions, correlates business data, retrieves relevant operational knowledge, and generates evidence-based recommendations.

Traditional monitoring systems tell operators **what went wrong**. OpsBridge AI aims to help investigate **why it happened, what evidence supports the findings, and what should be checked next**.

At the centre of the platform is an AI Agent that coordinates operational investigation through:

- Multi-source operational data retrieval.
- Read-only investigation tools.
- Retrieval-Augmented Generation (RAG).
- Runbook and incident knowledge retrieval.
- LLM-powered reasoning.
- Structured investigation reports.
- Human approval boundaries.

The platform currently focuses on order fulfilment, inventory and dispatch exceptions, with an architecture designed for future industrial and enterprise integrations.

## 2. The Problem

Operational information is often distributed across disconnected applications, spreadsheets, databases and monitoring systems.

This makes it difficult for support and operations teams to:

- Identify inconsistencies across operational records.
- Investigate incidents across multiple systems.
- Find relevant troubleshooting procedures.
- Understand the operational impact of an exception.
- Make decisions using reliable evidence.

**OpsBridge AI brings these investigation activities together through an AI-driven operational workflow.**

## 3. Core Capabilities

### AI Agent Investigation Engine
- Coordinates incident investigation using available tools.
- Retrieves order, inventory and dispatch information.
- Examines operational evidence.
- Searches runbooks and incident knowledge.
- Generates investigation summaries and recommendations.
- Supports LLM reasoning with deterministic fallback.

### Operational Exception Detection

Detects and analyzes scenarios such as:

- Duplicate dispatch records.
- Order quantity mismatches.
- Over-dispatch conditions.
- Unknown order references.
- Inventory inconsistencies.
- Potential fulfilment shortages.

### Retrieval-Augmented Generation (RAG)

Uses operational runbooks to provide relevant troubleshooting context.

- TF-IDF-based document retrieval.
- Similarity-based runbook matching.
- Context-aware investigation.
- Knowledge-supported recommendations.

### Operational Data Integration

- CSV, Excel and JSON dataset processing.
- Google Sheets integration.
- Python-based data validation.
- REST API-based application integration.
- SQLite-based dataset persistence.

### Resilient AI Processing

- Groq LLM integration.
- Tool-assisted agent investigation.
- Rule-based fallback when LLM services are unavailable or usage limits are reached.
- Reduced unnecessary LLM calls through local processing.

### Human-in-the-Loop Governance

The investigation workflow follows a read-only execution policy.

AI recommendations do not automatically authorize consequential operational changes. Human approval is required before such actions.

---

## 4. How the AI Agent Works

The agent is the central investigation coordinator, not simply a conversational interface.

1. **Incident Input:** Receives an operational exception or investigation request.
2. **Context Collection:** Retrieves relevant records from operational datasets.
3. **Tool Execution:** Uses read-only tools to investigate available evidence.
4. **Knowledge Retrieval:** Searches runbooks and historical incident context.
5. **AI Reasoning:** Uses the available LLM service or deterministic fallback.
6. **Evidence Analysis:** Identifies discrepancies, possible causes and missing information.
7. **Investigation Report:** Produces findings and recommended next steps.
8. **Human Review:** Requires human approval before consequential actions.

## 5. System Architecture

```text
             OPERATIONAL DATA
                    |
        +-----------+-----------+
        |           |           |
      ORDERS    INVENTORY    DISPATCH
        |           |           |
        +-----------+-----------+
                    |
             DATA PROCESSING
                    |
              PYTHON / FASTAPI
                    |
           EXCEPTION DETECTION
                    |
             AI AGENT ENGINE
                    |
       +------------+-------------+
       |            |             |
   READ-ONLY       RAG        INCIDENT
     TOOLS       RUNBOOKS      MEMORY
       |            |             |
       +------------+-------------+
                    |
              LLM INTEGRATION
                    |
             INVESTIGATION
                    |
       +------------+-------------+
       |            |             |
     FINDINGS   HYPOTHESES   RECOMMENDATIONS
       |            |             |
       +------------+-------------+
                    |
             HUMAN APPROVAL
                    |
             OPERATIONS UI
```

## 6. Technology Stack

| Component | Technology |
|---|---|
| Backend | Python, FastAPI |
| AI Integration | Groq LLM API |
| Agent Architecture | Tool-assisted AI orchestration |
| RAG | TF-IDF, scikit-learn |
| Data Processing | Pandas, NumPy |
| Database | SQLite |
| Integration | REST APIs, Google Sheets |
| Frontend | HTML, CSS, JavaScript |
| API Documentation | Swagger / OpenAPI |
| Deployment | Render, GitHub Pages |

## 7. Example: Operational Incident Investigation

**Scenario: Potential duplicate or excessive dispatch**

Consider an order with the following records:

| Operational Parameter | Value |
|---|---:|
| Order ID | ORD-1002 |
| Ordered Quantity | 50 |
| Available Inventory | 50 |
| Dispatch Records | 2 |
| Total Dispatched | 100 |
| Potential Excess | 50 |

The AI Agent:

1. Retrieves the order details.
2. Checks inventory availability.
3. Examines dispatch history.
4. Identifies the quantity discrepancy.
5. Searches for relevant operational runbooks.
6. Generates investigation findings.
7. Recommends verification of dispatch references, transaction IDs and timestamps.

**Investigation principle:** Multiple dispatch records do not automatically prove duplicate dispatch. The agent must distinguish verified facts from hypotheses and identify the additional evidence needed to confirm the cause.

## 8. Agent Tools

The investigation engine uses read-only operational tools, including:

| Tool | Responsibility |
|---|---|
| `get_order_details` | Retrieves order information |
| `get_inventory_status` | Checks inventory availability |
| `get_dispatch_history` | Retrieves dispatch records |
| `search_runbooks` | Finds relevant troubleshooting guidance |
| `get_runbook_details` | Retrieves runbook information |

These tools allow the agent to gather operational context before generating recommendations.

## 9. API Endpoints

| Endpoint | Purpose |
|---|---|
| `GET /health` | Backend health check |
| `GET /incidents` | Retrieve operational incidents |
| `GET /runbooks` | Retrieve available runbooks |
| `POST /chat` | Submit an investigation request |
| `POST /agent/investigate/{exception_id}` | Investigate a specific exception |
| `POST /datasets/upload` | Upload operational datasets |
| `GET /datasets` | Retrieve dataset information |
| `POST /datasets/analyze` | Analyze uploaded datasets |

Explore the complete API specification through [Swagger UI](https://opsbridgeai.onrender.com/docs).

## 10. Local Setup

### Prerequisites

- Python 3.10 or later.
- Git.
- Groq API key for LLM-powered investigation (optional when using local fallback).

### Clone the repository

```bash
git clone https://github.com/nitika145/OpsBridgeAI.git
cd OpsBridgeAI
```

### Create a virtual environment

```bash
python -m venv venv
```

Activate on Windows:

```bash
venv\Scripts\activate
```

### Install dependencies

```bash
pip install -r requirements.txt
```

### Configure environment variables

Configure the backend environment according to the application settings.

Example:

```env
GROQ_API_KEY=your_groq_api_key
AI_MODEL=openai/gpt-oss-20b
```

Never commit API keys or credentials to GitHub.

### Start the backend

From the backend directory:

```bash
uvicorn main:app --reload
```

Open:

```text
http://127.0.0.1:8000/docs
```

## 11. Engineering Principles

- **Agent-centric design:** The AI Agent coordinates investigation and evidence gathering.
- **Evidence-based reasoning:** Findings should be traceable to available operational records.
- **Human oversight:** Consequential actions require approval.
- **Resilient execution:** Local rule-based processing provides an alternative when LLM services are unavailable.
- **Modular architecture:** Data ingestion, exception detection, knowledge retrieval and investigation are separated.
- **Integration readiness:** Designed to connect with additional operational and industrial data sources.

## 12. Roadmap

| Capability | Status |
|---|---|
| AI Agent investigation | Implemented |
| Operational exception detection | Implemented |
| Read-only investigation tools | Implemented |
| RAG runbook retrieval | Implemented |
| LLM integration | Implemented |
| Rule-based fallback | Implemented |
| Dataset upload and analysis | Implemented |
| Google Sheets integration | Implemented |
| Cross-order impact investigation | Planned |
| Stronger evidence validation | Planned enhancement |
| Persistent incident memory | Planned enhancement |
| MQTT / Node-RED integration | Planned |
| Grafana integration | Planned |
| Predictive operational analytics | Future enhancement |
| Role-based access control | Future enhancement |

*Roadmap items are not claims of completed functionality.*

## 13. Live Demonstration

| Component | Link |
|---|---|
| Frontend Application | [Open OpsBridge AI](https://nitika145.github.io/OpsBridgeAI/) |
| Backend Service | [Backend](https://opsbridgeai.onrender.com/) |
| API Documentation | [Swagger UI](https://opsbridgeai.onrender.com/docs) |
| Health Check | [Backend Health](https://opsbridgeai.onrender.com/health) |

## 14. About the Developer

**Nitika Khurana**  
Industrial IoT | Application Support | AI Integration

This project demonstrates practical engineering work and exploration across:

- Python backend development.
- AI and LLM API integration.
- AI Agent design and tool orchestration.
- Retrieval-Augmented Generation.
- Operational data processing.
- REST API integration.
- Industrial and enterprise





## Real-World Scenario Testing & AI Agent Validation

OpsBridge AI is tested against simulated industrial and warehouse operations scenarios to evaluate exception detection, evidence retrieval, investigation accuracy, and recommendation quality.

### Test Scenarios

| Scenario | Test Data | Expected Detection | Validation |
|---|---|---|---|
| Normal Order Fulfilment | Ordered: 100, Dispatched: 100 | No exception | Passed |
| Partial Dispatch | Ordered: 120, Dispatched: 75 | Quantity mismatch | Tested |
| Insufficient Inventory | Ordered: 80, Available: 35 | Inventory shortage | Tested |
| Over-Dispatch | Ordered: 50, Dispatched: 70 | Over-dispatch | Passed |
| Missing Inventory | Order exists, inventory record missing | Missing inventory | Tested |
| Unknown Order Dispatch | Dispatch: 10, no matching order | Unknown order | Improvement identified |

### AI Investigation Validation – ORD-3004

The AI agent successfully investigated an over-dispatch scenario:

- Ordered quantity: 50 units
- Available inventory: 70 units
- Dispatch records: 50 + 20 units
- Total dispatched: 70 units
- Detected discrepancy: 20 units

The agent retrieved operational evidence, identified the over-dispatch, consulted the relevant runbook, and recommended transaction-level verification before corrective action.

### Edge Case – ORD-9998

A dispatch record existed for 10 units without a corresponding order or inventory record.

Initial testing revealed that the agent reported the missing order but did not retrieve the independent dispatch evidence.

**Improvement identified:** Strengthen multi-source investigation so the agent checks order, inventory, and dispatch records independently, even when one data source returns no result.

### Engineering Focus

- Evidence-based AI investigation
- Multi-source data correlation
- RAG and operational runbook retrieval
- Exception classification and validation
- Root-cause hypothesis vs. verified facts
- Human approval before corrective actions
- Continuous testing and agent reliability improvement

*Test scenarios use synthetic operational data. Results represent controlled prototype validation, not production deployment outcomes.*
<img width="1905" height="702" alt="image" src="https://github.com/user-attachments/assets/3e3204e2-be24-4aad-b2ab-c653f4ef1e6d" />


<img width="1897" height="902" alt="image" src="https://github.com/user-attachments/assets/7f871fd9-701e-4aa8-886a-2810266a014f" />

