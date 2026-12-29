# OpsBridge AI

### AI-Powered Industrial Operations Intelligence Platform

**OpsBridge AI** is an AI-powered operations intelligence platform designed to assist engineering and operations teams in investigating operational exceptions, identifying potential root causes, and accelerating troubleshooting workflows.

The platform combines Large Language Models (LLMs), Retrieval-Augmented Generation (RAG), operational data analysis, and conversational AI to transform operational exceptions into structured investigation reports and actionable recommendations.

\<p align="center">   \<a href="[https://nitika145.github.io/OpsBridgeAI/](https://nitika145.github.io/OpsBridgeAI/)">     \<strong>🚀 View Live Dashboard\</strong>   \</a> \</p>

---

## 1. Overview

In industrial and enterprise environments, operational issues can involve multiple interconnected systems, inconsistent records, missing data, and complex troubleshooting procedures.

Engineers often spend considerable time collecting evidence, reviewing historical incidents, and searching technical documentation before identifying the source of a problem.

OpsBridge AI explores how AI can support this process through an intelligent investigation workflow.

The platform can:

- Detect operational data exceptions.
- Collect relevant evidence for investigation.
- Retrieve related troubleshooting procedures.
- Use an LLM to analyze incidents.
- Generate potential root causes and corrective recommendations.
- Answer operational questions through an AI assistant.
- Maintain incident context during an active session.

## 2. Key Features

### Automated Exception Detection

Identifies operational inconsistencies, including:

- Duplicate dispatch records.
- Order and dispatch quantity mismatches.
- Over-dispatch conditions.
- Missing dispatch records.
- Unknown order references.

### AI-Powered Incident Investigation

Uses an LLM to analyze operational evidence and generate structured investigation reports containing:

- Incident summary.
- Potential root cause.
- Supporting evidence.
- Recommended verification steps.
- Suggested corrective actions.

### Retrieval-Augmented Generation (RAG)

Retrieves relevant troubleshooting procedures from a knowledge base to provide additional context during incident investigation.

The current implementation uses TF-IDF vectorization and cosine similarity for document retrieval.

### AI Operations Assistant

Provides a conversational interface for operational queries.

The assistant uses available operational records, incident information, and troubleshooting knowledge to generate contextual responses.

### Incident Memory

Maintains incident-related context during the active backend session, enabling contextual follow-up questions.

### Operations Dashboard

A centralized web interface featuring:

- Operational overview.
- Incident monitoring.
- AI investigation reports.
- Knowledge base.
- Incident history.
- Conversational AI assistant.

## 3. System Architecture

```text
       Operational Data Sources
                  |
                  v
        Exception Detection
                  |
                  v
         Evidence Collection
                  |
          +-------+-------+
          |               |
          v               v
     RAG Knowledge   Operational
        Retrieval      Evidence
          |               |
          +-------+-------+
                  |
                  v
             Groq LLM API
                  |
                  v
        AI Incident Investigation
                  |
          +-------+-------+
          |               |
          v               v
     Incident Memory   AI Assistant
          |               |
          +-------+-------+
                  |
                  v
            FastAPI Backend
                  |
                  v
            Web Dashboard
```

## 4. Technology Stack

| Category                | Technology                |
| ----------------------- | ------------------------- |
| Programming Language    | Python                    |
| Frontend                | HTML5, CSS3, JavaScript   |
| Backend Framework       | FastAPI                   |
| LLM Integration         | Groq API                  |
| AI Model                | GPT-OSS-20B via Groq      |
| RAG Implementation      | Scikit-learn              |
| Information Retrieval   | TF-IDF, Cosine Similarity |
| API Communication       | REST APIs                 |
| Development Environment | Google Colab              |
| Frontend Hosting        | GitHub Pages              |

## 5. Project Structure

```text
OpsBridgeAI/
│
├── index.html       # Web dashboard
├── style.css        # Dashboard styling
├── script.js        # Frontend logic and API integration
└── README.md        # Project documentation
```

The Python backend is currently maintained and executed separately in Google Colab.

## 6. Backend API

The FastAPI backend exposes the following REST endpoints:

| Method | Endpoint             | Description                          |
| ------ | -------------------- | ------------------------------------ |
| GET    | `/`                  | Backend information                  |
| GET    | `/health`            | Backend health status                |
| GET    | `/incidents`         | Retrieve incident records            |
| GET    | `/runbooks`          | Retrieve troubleshooting runbooks    |
| GET    | `/memory/{order_id}` | Retrieve incident-related memory     |
| POST   | `/chat`              | Submit questions to the AI assistant |

## 7. Current Implementation

The current prototype demonstrates the end-to-end AI investigation workflow using simulated operational datasets.

**Implemented components:**

- Five simulated operational exceptions.
- Four troubleshooting runbooks.
- Automated exception detection.
- Operational evidence collection.
- AI-generated investigation reports.
- RAG-based knowledge retrieval.
- Conversational AI assistant.
- Session-based incident memory.
- FastAPI backend.
- GitHub Pages dashboard.

**Important:** The current version is a proof of concept. It uses simulated operational data and does not yet connect to live industrial devices or production systems.

## 8. Running the Project

### Frontend

Open the live dashboard:

[https://nitika145.github.io/OpsBridgeAI/](https://nitika145.github.io/OpsBridgeAI/)

### Backend

The Python backend is currently developed and executed in Google Colab.

To use the live AI and operational data features:

1. Open the backend development notebook.
2. Configure the Groq API key through Google Colab Secrets.
3. Run the backend setup and startup cell.
4. Keep the Colab runtime active while using the dashboard.

API credentials should never be committed to GitHub or exposed in frontend JavaScript.

## 9. Development Roadmap

| Capability                               | Status      |
| ---------------------------------------- | ----------- |
| Operational exception detection          | Completed   |
| AI-powered incident investigation        | Completed   |
| RAG-based knowledge retrieval            | Completed   |
| Incident memory                          | Completed   |
| FastAPI backend                          | Completed   |
| Web dashboard                            | Implemented |
| Frontend-backend integration             | Implemented |
| Real-time operational data integration   | Planned     |
| MQTT integration                         | Planned     |
| Industrial protocol adapters             | Planned     |
| PostgreSQL persistent storage            | Planned     |
| Advanced agentic investigation workflows | Planned     |
| Automated reporting and notifications    | Planned     |

## 10. Future Vision

The long-term vision is to evolve OpsBridge AI into a vendor-neutral operations intelligence platform capable of integrating with enterprise applications and industrial data systems.

Future development will focus on:

- Connecting real operational data sources.
- Integrating industrial IoT protocols such as MQTT and OPC-UA.
- Introducing persistent incident and investigation storage.
- Developing more advanced agentic investigation workflows.
- Supporting automated operational reporting and notifications.

The objective is to help engineering teams reduce manual investigation effort, improve incident visibility, and make troubleshooting workflows more consistent.

---

## Project Information

**Project:** OpsBridge AI
**Category:** AI Integration | Industrial Operations | Intelligent Automation
**Development:** Independent Engineering Project
**Developer:** Nitika

**Core Focus Areas:**

- LLM API Integration
- Retrieval-Augmented Generation
- AI-Powered Investigation
- Python Backend Development
- REST API Integration
- Industrial Operations Intelligence

---

\<p align="center">
&#x20; \<strong>Bridging Operational Data, Engineering Knowledge and Artificial Intelligence.\</strong>
\</p>
