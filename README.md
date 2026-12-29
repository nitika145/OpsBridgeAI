# OpsBridge AI

### AI-Powered Business Exception Investigation and Resolution Platform

[![Project Status](https://img.shields.io/badge/status-early%20development-orange)](https://github.com/)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Python](https://img.shields.io/badge/Python-3.10%2B-blue)](https://www.python.org/)
[![Node-RED](https://img.shields.io/badge/Integration-Node--RED-red)](https://nodered.org/)

**OpsBridge AI** is an open-source initiative to develop an intelligent operational exception management platform that helps businesses detect inconsistencies across connected systems, investigate their causes and recommend corrective actions.

Modern businesses operate across multiple applications, databases, APIs and operational platforms. When these systems exchange information, inconsistencies can occur due to failed integrations, delayed updates, missing records, duplicate transactions or incorrect data.

Identifying these problems is only part of the challenge. Understanding why they happened and deciding how to resolve them often requires manual investigation.

OpsBridge AI aims to bring these activities into one unified platform.

---

## 1. The Problem

Consider a business processing customer orders through separate order management, inventory and dispatch systems.

An order may contain:

| System | Order ID | Quantity | Status |
|---|---|---:|---|
| Order Management | ORD-1001 | 100 | Confirmed |
| Inventory | ORD-1001 | 100 | Available |
| Dispatch | ORD-1001 | 80 | Dispatched |

The systems contain inconsistent information.

A conventional validation process may identify the quantity mismatch, but an operations employee still needs to investigate:

- Why were only 80 units dispatched?
- Is the remaining quantity pending?
- Did an integration fail?
- Is there a missing dispatch transaction?
- Which records provide evidence of the issue?
- What action should be taken?

OpsBridge AI is designed to help answer these questions systematically.

## 2. Project Objectives

The platform aims to:

- Integrate data from multiple business applications.
- Continuously validate data consistency.
- Detect missing, duplicate and inconsistent records.
- Correlate related information across systems.
- Investigate operational exceptions using available evidence.
- Use AI to explain findings and suggest possible resolutions.
- Provide human-approved resolution workflows.
- Maintain traceable investigation and resolution records.

## 3. Proposed Architecture

OpsBridge AI follows a modular architecture in which integration, validation, investigation, AI and presentation are separate components.

```text
       BUSINESS DATA SOURCES
   ┌─────────┬──────────┬──────────┐
   │   CSV   │ REST API │ Database │
   └────┬────┴─────┬────┴────┬─────┘
        │          │         │
        └──────────┼─────────┘
                   │
             NODE-RED
       Integration and Automation
                   │
                   ▼
          PYTHON BACKEND
       Data Normalisation
       Validation Engine
       Exception Detection
                   │
                   ▼
       INVESTIGATION ENGINE
       Record Correlation
       Evidence Collection
       Root-Cause Analysis
                   │
                   ▼
             AI LAYER
       Explanation and Recommendations
                   │
                   ▼
         OPERATIONAL DASHBOARD
       Exception Monitoring
       Evidence and Resolution
       Human Approval
                   │
                   ▼
          AUDIT AND HISTORY
```

*This is the proposed architecture; individual components will be implemented and tested incrementally.*

## 4. Technology Stack

| Technology | Purpose |
|---|---|
| Python | Core application and investigation logic |
| FastAPI | Backend API services |
| Node-RED | Workflow automation and system integration |
| Pandas | Data processing and validation |
| PostgreSQL | Relational data storage |
| SQLite | Lightweight initial development database |
| Streamlit | Initial operational dashboard |
| Ollama / Open Models | Optional AI-assisted investigation |
| GitHub | Source control and open-source collaboration |

The project will prioritise free and open-source technologies and browser-based development wherever practical.

## 5. Core Functional Modules

### Module 1 — Data Integration

Connect and ingest business information from:

- CSV files
- JSON files
- REST APIs
- Relational databases
- Node-RED workflows
- Future custom connectors

### Module 2 — Data Validation Engine

Identify common data-quality and operational problems:

- Missing records
- Duplicate records
- Quantity mismatches
- Status inconsistencies
- Invalid values
- Delayed or incomplete updates
- Cross-system record mismatches

### Module 3 — Exception Management

Convert detected problems into structured exceptions.

Each exception should contain:

- Unique exception ID
- Related business record IDs
- Source systems
- Exception category
- Severity
- Detection timestamp
- Supporting evidence
- Investigation status
- Resolution status

### Module 4 — Investigation Engine

Correlate records across connected systems and gather supporting evidence.

The investigation engine will initially use deterministic rules and progressively support more advanced analysis.

### Module 5 — AI-Assisted Investigation

Use AI to:

- Summarise an exception.
- Explain the evidence.
- Suggest possible causes.
- Recommend investigation steps.
- Generate human-readable reports.

AI-generated explanations will be grounded in collected evidence. They will not be treated as verified root causes without supporting data.

### Module 6 — Human-in-the-Loop Resolution

Provide an interface for operators to:

- Review detected exceptions.
- Examine supporting evidence.
- Approve or reject recommendations.
- Record corrective actions.
- Track resolution progress.

Business-changing actions will require explicit approval.

### Module 7 — Operational Dashboard

Display:

- Total detected exceptions
- Open and resolved exceptions
- Exception categories
- Severity distribution
- Investigation details
- Recommended actions
- Resolution history

## 6. Initial MVP — Order-to-Dispatch Exception Investigation

The first implementation will focus on one practical business workflow.

**Objective:** Identify and investigate inconsistencies between order, inventory and dispatch records.

Initial capabilities:

1. Import three datasets.
2. Match records using order IDs.
3. Identify missing and duplicate records.
4. Compare quantities and statuses.
5. Generate structured exceptions.
6. Display supporting records.
7. Explain the discrepancy.
8. Recommend a next step.

Example expected output:

```json
{
  "exception_id": "EXC-1001",
  "order_id": "ORD-1001",
  "type": "QUANTITY_MISMATCH",
  "severity": "HIGH",
  "expected_quantity": 100,
  "dispatched_quantity": 80,
  "difference": 20,
  "status": "OPEN",
  "recommended_action": "Investigate the remaining 20 units and verify whether a partial dispatch is pending."
}
```

The first version will use generated datasets, allowing development and testing without access to real business systems.

## 7. Development Roadmap

| Phase | Deliverable | Status |
|---|---|---|
| 1 | Project foundation and sample datasets | Planned |
| 2 | Data validation and exception engine | Planned |
| 3 | Python backend APIs | Planned |
| 4 | Node-RED integration | Planned |
| 5 | Cross-system investigation engine | Planned |
| 6 | AI-assisted explanations | Planned |
| 7 | Operational dashboard | Planned |
| 8 | Human approval and audit trail | Planned |
| 9 | Additional business connectors | Future |

## 8. Development Principles

OpsBridge AI will follow these principles:

- **Evidence first:** Every exception should be supported by identifiable records.
- **Deterministic before AI:** Rules and validation should establish facts before AI explains them.
- **Human control:** Recommendations should not automatically modify business records.
- **Modular architecture:** Connectors and processing engines should be replaceable.
- **Vendor neutrality:** Avoid unnecessary dependency on one business platform.
- **Free-first development:** Prefer open-source software, public test APIs and free development tiers.
- **Traceability:** Record what was detected, investigated, recommended and approved.

## 9. Future Scope

Potential future extensions include:

- Supplier and procurement exception investigation.
- Invoice and payment discrepancy analysis.
- Inventory synchronisation monitoring.
- Manufacturing operations investigation.
- API and database integration failure analysis.
- Multi-system transaction tracking.
- AI-assisted incident investigation.
- Automated operational evidence generation.

These are future possibilities, not current capabilities.

## 10. Open-Source Contribution

OpsBridge AI is intended to grow as a community-driven project.

Contributions may include:

- New data connectors.
- Validation rules.
- Investigation strategies.
- Node-RED workflows.
- Dashboard improvements.
- Documentation.
- Test datasets.

Contribution guidelines will be added as the project matures.

## 11. Project Status

**Current status:** Early development.

**Current milestone:** Building the first Order-to-Dispatch Exception Investigation MVP.

The project is being developed incrementally, with emphasis on practical business workflows, testable functionality and reusable architecture.

---

### OpsBridge AI

**Detect the exception. Investigate the cause. Recommend the resolution.**

An open-source effort to make business operations more observable, explainable and easier to manage.
