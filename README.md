# OpsBridge AI
### AI-Powered Operations Investigation, Intelligence and Automation Platform

![Project Status](https://img.shields.io/badge/Status-Under%20Development-orange)
![Python](https://img.shields.io/badge/Python-3.10%2B-blue)
![AI](https://img.shields.io/badge/AI-LLM%20%7C%20RAG%20%7C%20Agents-purple)
![Node-RED](https://img.shields.io/badge/Automation-Node--RED-red)
![License](https://img.shields.io/badge/License-MIT-green)

**OpsBridge AI** is an open-source initiative to build an intelligent operations assistant that connects business applications, APIs, databases and IoT systems with Generative AI.

The platform aims to help operations and technical teams detect problems, investigate incidents, retrieve relevant technical knowledge, understand possible causes and recommend corrective actions through an AI-powered conversational interface.

Rather than functioning as a basic chatbot, OpsBridge AI combines application integration, LLMs, Retrieval-Augmented Generation (RAG), AI agents, tool calling and workflow automation to solve practical operational problems.

---

## 1. The Problem

Modern business and industrial environments depend on multiple interconnected systems:

- IoT devices and gateways
- REST APIs and databases
- Application and production support platforms
- MQTT and other communication protocols
- Monitoring and logging systems
- Business applications and operational workflows

When something fails, engineers often need to investigate multiple platforms manually.

For example:

- An IoT device stops sending telemetry.
- An MQTT connection is established but no messages arrive.
- An API integration starts returning errors.
- Data becomes inconsistent between applications.
- A production application experiences unexpected failures.
- Technical documentation and troubleshooting instructions are spread across different sources.

Traditional monitoring can identify failures, but it does not necessarily explain the issue or help engineers investigate it.

**OpsBridge AI aims to connect operational data with intelligent investigation and actionable assistance.**

---

## 2. Project Vision

Develop an AI-powered operations assistant capable of:

1. Connecting to different business and industrial systems.
2. Collecting operational data, events, logs and application information.
3. Detecting anomalies and operational exceptions.
4. Retrieving relevant information from technical documentation.
5. Using LLMs to interpret findings and generate explanations.
6. Using AI agents to interact with approved application tools.
7. Recommending corrective actions.
8. Automating approved operational workflows.
9. Maintaining investigation history and supporting evidence.

---

## 3. Proposed System Architecture

```text
                DATA SOURCES
    ┌───────────┬───────────┬────────────┐
    │ IoT       │ REST APIs │ Databases  │
    │ MQTT      │ CSV/JSON  │ Logs       │
    └───────────┴───────────┴────────────┘
                    |
                    v
             NODE-RED LAYER
        Integration and Automation
                    |
                    v
            PYTHON BACKEND
               FastAPI
                    |
          ┌─────────┴──────────┐
          |                    |
          v                    v
    EXCEPTION ENGINE      KNOWLEDGE BASE
    Validation            Documents
    Data Analysis         Manuals
    Incident Detection    Runbooks
          |                    |
          |                    v
          |              RAG PIPELINE
          |              Embeddings
          |              Vector Search
          |              Context Retrieval
          |                    |
          └─────────┬──────────┘
                    |
                    v
             LLM INTEGRATION
          Generative AI Models
                    |
                    v
               AI AGENT
          Tool Calling / Reasoning
                    |
                    v
            OPSBRIDGE COPILOT
          Conversational Assistant
                    |
                    v
           OPERATIONAL DASHBOARD
          Investigation / Evidence
          Recommendations / Approval
                    |
                    v
          CONTROLLED AUTOMATION
```

*This represents the target architecture. Components will be implemented and verified progressively.*

---

## 4. Core Capabilities

### 4.1 LLM and Generative AI Integration

Integrate Large Language Models into existing application workflows.

Planned capabilities:

- Integrate OpenAI and compatible LLM APIs.
- Support configurable model providers.
- Generate operational incident summaries.
- Explain technical errors and system failures.
- Convert structured operational data into natural-language explanations.
- Generate investigation reports.
- Produce context-aware recommendations.

The application will support alternative open-source models where practical.

### 4.2 AI Chatbot and Virtual Assistant — OpsBridge Copilot

A conversational assistant for technical and operational teams.

Example questions:

- Why is this device not sending telemetry?
- Why is this API integration failing?
- Show unresolved operational exceptions.
- Explain this application error.
- What should I check next?
- Find the relevant troubleshooting instructions.

The assistant will use actual system information and retrieved knowledge rather than relying only on general LLM knowledge.

### 4.3 Retrieval-Augmented Generation (RAG)

Build a knowledge retrieval pipeline using technical and operational documents.

Potential knowledge sources:

- PDF manuals
- API documentation
- Troubleshooting guides
- Standard Operating Procedures (SOPs)
- Historical incident reports
- Application documentation
- Integration specifications

Proposed pipeline:

```text
Documents
    |
Document Processing
    |
Text Extraction
    |
Chunking
    |
Embedding Generation
    |
Vector Database
    |
Relevant Context Retrieval
    |
LLM
    |
Contextual Answer with Sources
```

The objective is to provide answers grounded in the available documentation and operational evidence.

### 4.4 AI Agents and Tool Calling

Develop an AI agent that can use approved application tools to investigate operational problems.

Planned tools:

| Tool | Purpose |
|---|---|
| get_device_status | Retrieve device connectivity |
| get_latest_telemetry | Retrieve recent telemetry |
| get_open_exceptions | Retrieve unresolved exceptions |
| check_mqtt_status | Inspect MQTT connection and message status |
| get_api_health | Check API health information |
| search_runbooks | Search technical documentation |
| analyse_error_logs | Investigate available error logs |
| generate_report | Generate investigation reports |

Example workflow:

1. Operator asks why a device is offline.
2. Agent identifies relevant investigation tools.
3. Agent retrieves device and connectivity information.
4. Agent checks recent telemetry.
5. Agent searches relevant troubleshooting documentation.
6. Agent combines the evidence.
7. LLM generates a clear investigation summary.
8. Agent recommends next steps.

Tools that change external systems will require explicit human approval.

### 4.5 Intelligent Automation with Node-RED

Node-RED will provide the integration and automation layer.

Planned capabilities:

- REST API integration.
- MQTT event ingestion.
- Webhook processing.
- Data transformation.
- Event-driven workflows.
- Backend communication.
- Notification workflows.
- Triggering approved operational actions.

Node-RED will work alongside Python services rather than replacing the application backend.

### 4.6 Exception Detection and Investigation Engine

Identify operational and business data problems.

Initial detection capabilities:

- Missing records.
- Duplicate records.
- Quantity mismatches.
- Inconsistent statuses.
- Missing telemetry.
- Delayed updates.
- API integration failures.
- Data validation errors.

Each detected exception will include relevant evidence, classification, severity and investigation status.

---

## 5. Initial Real-World Use Case

### AI-Powered IoT and Application Troubleshooting Assistant

The first demonstration will focus on an operational problem familiar to IoT and application support engineers.

**Scenario:** An IoT device is connected, but telemetry is not being received.

The platform will investigate:

- Device connectivity status.
- MQTT connection information.
- Topic configuration.
- Latest telemetry timestamp.
- Message reception statistics.
- Available error information.
- Relevant troubleshooting documentation.

Expected assistant response:

```text
Incident: Missing Device Telemetry

Device: DEV-102
Connection Status: Connected
Telemetry Status: No recent messages

Investigation:
1. Device connection is active.
2. No telemetry has been received within
   the expected reporting interval.
3. Topic configuration requires verification.

Recommendation:
Verify the configured MQTT topic and inspect
the device publishing workflow.

Status: Investigation Required
```

This is an illustrative target output. Actual findings will be generated from connected test data after implementation.

---

## 6. Technology Stack

| Technology | Role |
|---|---|
| Python | Core application development |
| FastAPI | Backend APIs |
| Node-RED | Integration and workflow automation |
| OpenAI API | Optional LLM integration |
| Open-source LLMs | Alternative AI model integration |
| LangChain / LlamaIndex | Optional RAG and agent framework evaluation |
| Embeddings | Semantic document retrieval |
| Vector database | Knowledge storage and retrieval |
| PostgreSQL | Application and investigation data |
| SQLite | Initial lightweight development |
| Streamlit | Initial dashboard |
| GitHub | Source control and collaboration |

Specific frameworks and services will be selected based on functionality, simplicity and free-tier availability.

---

## 7. Development Roadmap

| Phase | Deliverable | Status |
|---|---|---|
| 1 | Project foundation and data structures | Planned |
| 2 | Python exception detection engine | Planned |
| 3 | FastAPI backend and integration endpoints | Planned |
| 4 | Node-RED workflows | Planned |
| 5 | LLM API integration | Planned |
| 6 | OpsBridge conversational assistant | Planned |
| 7 | RAG document processing and retrieval | Planned |
| 8 | AI agent and tool calling | Planned |
| 9 | Operational dashboard | Planned |
| 10 | Testing, evaluation and documentation | Planned |

---

## 8. Development Environment and Cost Strategy

The project will prioritise free and open-source development tools.

Potential development resources:

- GitHub for source control.
- Google Colab for browser-based Python development.
- Open-source Python libraries.
- Node-RED for workflow development.
- Public test APIs and simulated datasets.
- Free-tier hosting and database services where available.
- Open-source or locally runnable AI models.

OpenAI Codex may be used as a development assistant for code generation, debugging, refactoring and testing.

**Important distinction:** Codex is an optional development tool. It is not a runtime dependency of OpsBridge AI. OpenAI API integration is also optional, and any paid API usage will be clearly identified.

---

## 9. Engineering Principles

- Modular and extensible architecture.
- API-first application design.
- Vendor-neutral integration.
- Evidence-based AI responses.
- Deterministic validation before AI interpretation.
- Human approval for external actions.
- Secure handling of credentials and operational data.
- Clear separation of data, AI and automation layers.
- Testable and documented components.

---

## 10. Future Scope

Potential extensions include:

- AI-powered production support assistant.
- Industrial IoT troubleshooting.
- Application incident investigation.
- Automated integration health monitoring.
- AI-assisted log analysis.
- Business exception resolution.
- Intelligent operational reporting.
- Multi-agent investigation workflows.
- Integration with additional enterprise platforms.

---

## 11. Project Status

**Development stage:** Initial development.

**First milestone:** Build a working operational exception detection engine and establish the Python backend.

The project will progress through working, testable milestones. Planned capabilities will be marked as implemented only after development and validation.

---

## 12. Contributing

Contributions, suggestions and improvements are welcome.

Potential contribution areas include:

- New system integrations.
- Node-RED workflows.
- AI tools and agents.
- RAG pipelines.
- Validation and investigation rules.
- Dashboard components.
- Documentation and test cases.

---

## Project Goal

OpsBridge AI aims to demonstrate how Generative AI, LLM integration, RAG, AI agents, APIs and intelligent automation can work together to solve practical operational problems.

**Connect systems. Understand problems. Investigate intelligently. Automate responsibly.**
