# OpsBridge AI
### AI-Powered Industrial & E-Commerce Operations Intelligence Platform

**Detect. Investigate. Decide. Resolve. Verify.**


OpsBridge AI is an AI-powered operations intelligence platform designed to monitor business operations, detect operational exceptions, investigate incidents using evidence and knowledge retrieval, and recommend intelligent resolutions.

The platform combines Python, FastAPI, database-driven workflows, Google Sheets integration, Retrieval-Augmented Generation (RAG), and LLM-powered investigation to demonstrate how AI can enhance real-world operational support and fulfilment processes.

**Project Status:** Active Development  
**Environment:** Cloud-deployed backend with web frontend  
**Deployment Model:** Modular, API-first architecture

---

## 1. Project Overview

Modern e-commerce and industrial operations involve multiple interconnected systems:

- Order management
- Inventory management
- Warehouse operations
- Dispatch and fulfilment
- Data integration
- Incident monitoring
- Customer communication

Operational issues such as duplicate dispatches, insufficient inventory, quantity mismatches and missing records can affect fulfilment, customer experience and business performance.

OpsBridge AI aims to provide a unified intelligence layer that can identify these problems, investigate their causes and support controlled operational resolution.

---

## 2. Key Capabilities

### AI-Powered Incident Investigation

- Detect operational exceptions across order, inventory and dispatch datasets.
- Investigate incidents using available operational evidence.
- Retrieve relevant operational runbooks using TF-IDF-based retrieval.
- Integrate Groq-hosted LLMs for AI-assisted investigation.
- Generate possible causes and recommended corrective actions.
- Maintain incident investigation memory.

### Operational Data Integration

- Upload CSV, Excel and JSON datasets.
- Integrate Google Sheets as an operational data source.
- Process Orders, Inventory and Dispatch records.
- Validate incoming records and identify data-quality issues.
- Maintain separate operational transaction data and imported datasets.

### Multi-Warehouse Inventory Engine

- Manage multiple warehouse records.
- Maintain warehouse-specific product stock.
- Track available and reserved quantities.
- Add stock through API operations.
- Maintain inventory movement history.
- Synchronize warehouse and stock records from Google Sheets.

### Intelligent Warehouse Routing

The routing engine is being developed to support:

- Cross-warehouse stock availability checks.
- Warehouse fulfilment recommendations.
- Simulated delivery SLA evaluation.
- Split-fulfilment recommendations.
- Alternative warehouse selection.

Routing currently produces recommendations; automated stock allocation and dispatch execution are future capabilities.

---

## 3. Architecture

```text
                 DATA SOURCES
                       |
          +------------+------------+
          |            |            |
       CSV/Excel    Google Sheets   JSON
          |            |            |
          +------------+------------+
                       |
                       v
              FASTAPI BACKEND
                       |
          +------------+------------+
          |            |            |
     Data Engine   Operations    AI Engine
          |         Engine          |
          |            |            |
          |      +-----+------+     |
          |      |            |     |
          |    Orders     Inventory |
          |      |            |     |
          |      +-----+------+     |
          |            |            |
          |       Routing Engine    |
          |                         |
          +------------+------------+
                       |
                       v
             INCIDENT DETECTION
                       |
                       v
              AI INVESTIGATION
                       |
              +--------+--------+
              |                 |
           RAG Engine        Groq LLM
              |                 |
              +--------+--------+
                       |
                       v
           OPERATIONAL INSIGHTS
                       |
                       v
             WEB DASHBOARD / API
```

---

## 4. Technology Stack

| Layer | Technologies |
|---|---|
| Backend | Python, FastAPI |
| Frontend | HTML, CSS, JavaScript |
| Database | SQLite |
| Data Processing | Pandas, NumPy |
| AI / LLM | Groq API |
| Retrieval | Scikit-learn, TF-IDF, Cosine Similarity |
| Integration | REST APIs, Google Sheets API |
| Deployment | Render |
| Source Control | Git, GitHub |

---

## 5. Operational Exception Detection

The platform currently identifies several operational exception types:

| Exception | Description |
|---|---|
| DUPLICATE_DISPATCH | Multiple dispatch records for an order |
| QUANTITY_MISMATCH | Order and dispatch quantities differ |
| OVER_DISPATCH | Dispatch exceeds ordered quantity |
| UNKNOWN_ORDER | Dispatch references an unknown order |
| MISSING_INVENTORY | Required inventory record is unavailable |
| INSUFFICIENT_INVENTORY | Available stock cannot fulfil demand |

Each detected incident can be investigated using operational evidence and relevant runbook information.

---

## 6. Multi-Warehouse Fulfilment Example

Consider a simulated customer order requiring 60 units of SKU-1001.

| Warehouse | Available Stock |
|---|---:|
| Chandigarh | 50 |
| Gurugram | 30 |
| Delhi | 25 |

No individual warehouse can fulfil the complete order.

OpsBridge AI evaluates warehouse availability and delivery estimates to recommend a suitable fulfilment strategy.

Possible outcome:

- Allocate stock from multiple warehouses.
- Check delivery SLA constraints.
- Recommend split fulfilment.
- Present allocation details for further operational execution.

This demonstrates the foundation of an intelligent distributed fulfilment system.

---

## 7. API Endpoints

The following API groups are implemented or under development.

### Core APIs

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/health` | Backend health |
| GET | `/incidents` | Retrieve incidents |
| GET | `/runbooks` | Retrieve operational runbooks |
| POST | `/chat` | AI investigation |
| GET | `/datasets` | List datasets |
| POST | `/datasets/upload` | Upload operational data |
| POST | `/datasets/analyze` | Analyse datasets |
| POST | `/datasets/google-sheets/sync` | Sync existing operational datasets |

### Orders Engine

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/operations/orders/` | Create an order |
| GET | `/operations/orders/` | List orders |
| GET | `/operations/orders/{order_id}` | Retrieve order |
| GET | `/operations/orders/{order_id}/events` | View order history |
| PATCH | `/operations/orders/{order_id}/status` | Update order status |
| GET | `/operations/orders/analytics/summary` | Order analytics |

### Inventory Engine

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/operations/inventory/warehouses` | List warehouses |
| GET | `/operations/inventory/stock` | View stock |
| GET | `/operations/inventory/stock/{product_id}` | Product stock by warehouse |
| POST | `/operations/inventory/stock/add` | Add stock |
| POST | `/operations/inventory/stock/reserve` | Reserve stock |
| GET | `/operations/inventory/movements` | Inventory movement history |

### Intelligent Routing Engine

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/operations/routing/recommend` | Recommend warehouse fulfilment |
| GET | `/operations/routing/delivery-estimates` | View simulated delivery estimates |
| POST | `/operations/routing/sync-google-sheets` | Synchronize warehouse data |

---

## 8. Deployment

**Live Application**

- Frontend: https://nitika145.github.io/OpsBridgeAI/
- Backend API: https://opsbridgeai.onrender.com
- API Documentation: https://opsbridgeai.onrender.com/docs
- Health Check: https://opsbridgeai.onrender.com/health

The backend is deployed on Render and the frontend is hosted using GitHub Pages.

---

## 9. Local Development

### Clone the repository

```bash
git clone https://github.com/nitika145/OpsBridgeAI.git
cd OpsBridgeAI
```

### Install dependencies

```bash
pip install -r backend/requirements.txt
```

### Configure environment variables

Configure the following variables in your deployment environment or local environment:

```env
GROQ_API_KEY=your_groq_api_key
GROQ_MODEL=openai/gpt-oss-20b

GOOGLE_SPREADSHEET_ID=your_spreadsheet_id
GOOGLE_SERVICE_ACCOUNT_JSON=your_service_account_json
```

Never commit API keys or service account credentials to GitHub.

### Run the backend

```bash
cd backend
uvicorn main:app --reload
```

Open:

```text
http://127.0.0.1:8000/docs
```

---

## 10. Repository Structure

```text
OpsBridgeAI/
|
├── backend/
|   |
|   ├── main.py
|   ├── requirements.txt
|   |
|   └── operations_engine/
|       ├── __init__.py
|       ├── orders.py
|       ├── inventory.py
|       └── routing.py
|
├── index.html
├── style.css
├── script.js
|
└── README.md
```

---

## 11. Development Roadmap

| Phase | Planned Capability | Status |
|---|---|---|
| 1 | Multi-warehouse inventory management | Implemented |
| 2 | Intelligent warehouse routing and split recommendations | In development |
| 3 | Stock allocation and order-splitting execution | Planned |
| 4 | AI-powered autonomous resolution agent | Planned |
| 5 | Substitute product recommendations | Planned |
| 6 | WhatsApp customer communication | Planned |
| 7 | Refund and compensation workflows | Planned |
| 8 | Enterprise audit, monitoring and analytics | Planned |

Future integrations will follow an adapter-based architecture to support external OMS, WMS, payment and logistics systems.

---

## 12. Engineering Principles

OpsBridge AI is being developed around practical enterprise software engineering principles:

- Modular backend architecture.
- API-first integration.
- Evidence-based AI investigation.
- Separation of AI reasoning from deterministic business rules.
- Controlled execution of operational actions.
- Inventory reservation and auditability.
- Human approval for sensitive or irreversible actions.
- Extensible integration architecture.
- Secure configuration and credential management.

The initial environment uses simulated warehouse and delivery data. Real ERP, warehouse, logistics, payment and WhatsApp integrations are future development goals.

---

## 13. Project Objective

The objective of OpsBridge AI is to demonstrate how AI, backend engineering, operational data integration and intelligent automation can work together to build practical enterprise operations software.

Rather than functioning only as a monitoring dashboard, the long-term vision is to create an operations intelligence platform that can detect issues, understand their impact, recommend corrective actions and execute approved resolutions.

**Built as an independent engineering portfolio project.**

**GitHub:** https://github.com/nitika145/OpsBridgeAI
