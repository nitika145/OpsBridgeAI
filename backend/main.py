
"""
OpsBridge AI
Industrial Operations Intelligence Backend

Features:
- Order, inventory and dispatch data ingestion
- Operational exception detection
- Evidence-based incident investigation
- TF-IDF RAG runbook retrieval
- Groq LLM integration
- Read-only AI agent tools
- Incident memory
- CSV, Excel and JSON uploads
- Google Sheets integration
- Operations Engine order management
- FastAPI REST API

Run locally:
uvicorn main:app --reload
"""

import os
import json
import uuid
import sqlite3
from io import BytesIO
from pathlib import Path
from datetime import datetime, timezone

import pandas as pd
import numpy as np
import gspread

from fastapi import (
    FastAPI,
    HTTPException,
    UploadFile,
    File,
    Form
)
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity


# ---------------------------------------------------------
# 1. CONFIGURATION
# ---------------------------------------------------------

APP_NAME = "OpsBridge AI"
APP_VERSION = "1.2.0"

BASE_DIR = Path(__file__).resolve().parent

DB_PATH = os.getenv(
    "OPSBRIDGE_DB_PATH",
    str(BASE_DIR / "opsbridge_data.db")
)

MAX_UPLOAD_SIZE = 15 * 1024 * 1024

GROQ_API_KEY = os.getenv("GROQ_API_KEY", "").strip()
AI_MODEL = os.getenv("GROQ_MODEL", "openai/gpt-oss-20b")

GOOGLE_SPREADSHEET_ID = os.getenv(
    "GOOGLE_SPREADSHEET_ID", ""
).strip()

GOOGLE_SERVICE_ACCOUNT_JSON = os.getenv(
    "GOOGLE_SERVICE_ACCOUNT_JSON", ""
).strip()

client = None

if GROQ_API_KEY:
    try:
        from groq import Groq
        client = Groq(api_key=GROQ_API_KEY)
        print("Groq AI configured.")
    except Exception as exc:
        print("Groq configuration failed:", str(exc))


# ---------------------------------------------------------
# 2. DATABASE
# ---------------------------------------------------------

def get_db():
    conn = sqlite3.connect(DB_PATH, timeout=30)
    conn.execute("PRAGMA busy_timeout = 30000")
    return conn


def init_db():
    with get_db() as conn:
        conn.execute("""
            CREATE TABLE IF NOT EXISTS uploaded_datasets (
                dataset_id TEXT PRIMARY KEY,
                dataset_type TEXT NOT NULL,
                filename TEXT NOT NULL,
                records_json TEXT NOT NULL,
                uploaded_at TEXT NOT NULL
            )
        """)


init_db()


# ---------------------------------------------------------
# 3. OPERATIONAL SAMPLE DATA
# ---------------------------------------------------------

orders = pd.DataFrame([
    {"order_id": "ORD-1001", "quantity": 100},
    {"order_id": "ORD-1002", "quantity": 50},
    {"order_id": "ORD-1003", "quantity": 75},
    {"order_id": "ORD-1004", "quantity": 30},
    {"order_id": "ORD-1005", "quantity": 60},
])

inventory = pd.DataFrame([
    {"order_id": "ORD-1001", "available_quantity": 100},
    {"order_id": "ORD-1002", "available_quantity": 50},
    {"order_id": "ORD-1003", "available_quantity": 75},
    {"order_id": "ORD-1004", "available_quantity": 30},
    {"order_id": "ORD-1005", "available_quantity": 60},
])

dispatch = pd.DataFrame([
    {"order_id": "ORD-1001", "dispatched_quantity": 80},
    {"order_id": "ORD-1002", "dispatched_quantity": 50},
    {"order_id": "ORD-1002", "dispatched_quantity": 50},
    {"order_id": "ORD-1003", "dispatched_quantity": 75},
    {"order_id": "ORD-1004", "dispatched_quantity": 30},
    {"order_id": "ORD-9999", "dispatched_quantity": 20},
])


# ---------------------------------------------------------
# 4. EXCEPTION DETECTION ENGINE
# ---------------------------------------------------------

def detect_exceptions(orders_df, inventory_df, dispatch_df):

    required = {
        "orders": {"order_id", "quantity"},
        "inventory": {"order_id", "available_quantity"},
        "dispatch": {"order_id", "dispatched_quantity"},
    }

    datasets = {
        "orders": orders_df,
        "inventory": inventory_df,
        "dispatch": dispatch_df
    }

    for name, frame in datasets.items():
        missing = required[name] - set(frame.columns)

        if missing:
            raise ValueError(
                f"{name} is missing columns: {sorted(missing)}"
            )

    exceptions = []
    counter = 1

    def add(order_id, kind, severity, details):
        nonlocal counter

        exceptions.append({
            "exception_id": f"EXC-{counter:04d}",
            "order_id": str(order_id),
            "type": kind,
            "severity": severity,
            "details": details
        })

        counter += 1

    duplicate_rows = dispatch_df[
        dispatch_df.duplicated(
            subset=["order_id"],
            keep=False
        )
    ]

    for oid in duplicate_rows["order_id"].astype(str).unique():
        add(
            oid,
            "DUPLICATE_DISPATCH",
            "HIGH",
            "Multiple dispatch rows found for this order."
        )

    dispatch_totals = dispatch_df.groupby(
        dispatch_df["order_id"].astype(str)
    )["dispatched_quantity"].sum()

    for _, order in orders_df.iterrows():

        oid = str(order["order_id"])
        ordered = float(order["quantity"])

        stock = inventory_df[
            inventory_df["order_id"].astype(str) == oid
        ]

        sent = float(dispatch_totals.get(oid, 0))

        if stock.empty:
            add(
                oid,
                "MISSING_INVENTORY",
                "HIGH",
                "No inventory record found."
            )

        elif float(stock["available_quantity"].sum()) < ordered:
            add(
                oid,
                "INSUFFICIENT_INVENTORY",
                "HIGH",
                "Available inventory is below ordered quantity."
            )

        if sent < ordered:
            add(
                oid,
                "QUANTITY_MISMATCH",
                "HIGH",
                f"Ordered: {ordered}; dispatched: {sent}; "
                f"shortfall: {ordered - sent}."
            )

        elif sent > ordered:
            add(
                oid,
                "OVER_DISPATCH",
                "CRITICAL",
                f"Ordered: {ordered}; dispatched: {sent}; "
                f"excess: {sent - ordered}."
            )

    known_orders = set(
        orders_df["order_id"].astype(str)
    )

    unknown = dispatch_df[
        ~dispatch_df["order_id"].astype(str).isin(known_orders)
    ]

    for oid in unknown["order_id"].astype(str).unique():
        add(
            oid,
            "UNKNOWN_ORDER",
            "CRITICAL",
            "Dispatch record has no matching order."
        )

    return pd.DataFrame(exceptions)


# ---------------------------------------------------------
# 5. INCIDENT INVESTIGATION ENGINE
# ---------------------------------------------------------

def investigate_exception(
    exception,
    orders_df,
    inventory_df,
    dispatch_df
):

    oid = str(exception["order_id"])

    order = orders_df[
        orders_df["order_id"].astype(str) == oid
    ]

    stock = inventory_df[
        inventory_df["order_id"].astype(str) == oid
    ]

    shipment = dispatch_df[
        dispatch_df["order_id"].astype(str) == oid
    ]

    ordered = (
        float(order["quantity"].sum())
        if not order.empty else None
    )

    available = (
        float(stock["available_quantity"].sum())
        if not stock.empty else None
    )

    sent = (
        float(shipment["dispatched_quantity"].sum())
        if not shipment.empty else 0.0
    )

    evidence = [
        f"Order rows: {len(order)}; ordered quantity: {ordered}",
        f"Inventory rows: {len(stock)}; available quantity: {available}",
        f"Dispatch rows: {len(shipment)}; dispatched quantity: {sent}",
        f"Detector details: {exception['details']}"
    ]

    guidance = {
        "DUPLICATE_DISPATCH": (
            "Repeated dispatch records may be duplicate transactions "
            "or multiple legitimate shipments.",
            "Compare transaction IDs and timestamps. "
            "Reconcile physical shipment records."
        ),
        "QUANTITY_MISMATCH": (
            "Partial shipment or missing dispatch transaction "
            "may explain the difference.",
            "Check pending and failed dispatch transactions."
        ),
        "OVER_DISPATCH": (
            "Recorded dispatch total exceeds the order quantity.",
            "Verify shipment documents and investigate "
            "duplicate or unauthorized dispatch records."
        ),
        "UNKNOWN_ORDER": (
            "Dispatch references an order absent from the dataset.",
            "Verify the order ID and check synchronization "
            "or archival status."
        ),
        "MISSING_INVENTORY": (
            "No inventory record was found for this order.",
            "Check inventory ingestion and retrieve the "
            "corresponding stock record."
        ),
        "INSUFFICIENT_INVENTORY": (
            "Available inventory is below the ordered quantity.",
            "Verify stock balances and allocation."
        )
    }

    possible_cause, action = guidance.get(
        exception["type"],
        ("Cause not established.", "Review source records.")
    )

    return {
        "exception_id": exception["exception_id"],
        "order_id": oid,
        "exception_type": exception["type"],
        "severity": exception["severity"],
        "explanation": exception["details"],
        "evidence": evidence,
        "possible_causes": [possible_cause],
        "recommended_actions": [action],
        "status": "INVESTIGATION_REQUIRED"
    }


def build_investigation_reports(
    orders_df,
    inventory_df,
    dispatch_df
):

    detected = detect_exceptions(
        orders_df,
        inventory_df,
        dispatch_df
    )

    reports = [
        investigate_exception(
            row,
            orders_df,
            inventory_df,
            dispatch_df
        )
        for row in detected.to_dict("records")
    ]

    return detected, reports


# ---------------------------------------------------------
# 6. RAG KNOWLEDGE BASE
# ---------------------------------------------------------

knowledge_base = [
    {
        "id": "KB001",
        "topic": "Duplicate Dispatch",
        "content": (
            "Check dispatch transaction IDs, timestamps and order IDs. "
            "Confirm whether repeated rows are actual shipments or "
            "duplicate database entries. Reconcile physical inventory "
            "and retain audit logs."
        )
    },
    {
        "id": "KB002",
        "topic": "Quantity Mismatch",
        "content": (
            "Compare ordered, available and dispatched quantities. "
            "Check partial shipment records, pending or failed "
            "dispatch transactions and inventory adjustments."
        )
    },
    {
        "id": "KB003",
        "topic": "Over Dispatch",
        "content": (
            "Verify approved order quantity and all dispatch "
            "transactions. Identify duplicate or unauthorized "
            "dispatches. Check inventory movement and approval logs."
        )
    },
    {
        "id": "KB004",
        "topic": "Unknown Order",
        "content": (
            "Verify the order ID. Check data synchronization, "
            "API ingestion failures, deleted or archived orders."
        )
    },
    {
        "id": "KB005",
        "topic": "Inventory Data Quality",
        "content": (
            "Check inventory source freshness, duplicate keys, "
            "missing order references and failed synchronization."
        )
    }
]

_runbook_texts = [
    item["topic"] + " " + item["content"]
    for item in knowledge_base
]

vectorizer = TfidfVectorizer(stop_words="english")
runbook_matrix = vectorizer.fit_transform(_runbook_texts)


def retrieve_knowledge(query, top_k=3):

    query_vector = vectorizer.transform([query])

    scores = cosine_similarity(
        query_vector,
        runbook_matrix
    )[0]

    indices = np.argsort(scores)[::-1][:top_k]

    return [
        {
            "id": knowledge_base[i]["id"],
            "topic": knowledge_base[i]["topic"],
            "content": knowledge_base[i]["content"],
            "similarity": round(float(scores[i]), 3)
        }
        for i in indices
    ]


def get_runbook_details(runbook_id):

    for item in knowledge_base:
        if item["id"] == runbook_id:
            return item

    return {"error": "Runbook not found"}


# ---------------------------------------------------------
# 7. GROQ AI INVESTIGATION
# ---------------------------------------------------------

def rag_ai_investigate(report):

    query = " ".join([
        report.get("exception_type", ""),
        report.get("explanation", ""),
        *report.get("possible_causes", [])
    ])

    retrieved = retrieve_knowledge(query, top_k=2)

    if not client:

        return {
            "incident_summary": report["explanation"],
            "evidence_analysis": "\n".join(report["evidence"]),
            "likely_root_cause": (
                "Not confirmed. "
                + " ".join(report["possible_causes"])
            ),
            "recommended_actions": report["recommended_actions"],
            "risk_level": report["severity"],
            "referenced_runbooks": [
                item["id"] for item in retrieved
            ],
            "requires_human_approval": True,
            "analysis_mode": "rule_based_fallback"
        }

    prompt = {
        "incident": report,
        "retrieved_runbooks": retrieved,
        "instructions": (
            "Use only supplied evidence. Separate facts from "
            "hypotheses. Do not invent facts or claim root cause "
            "is confirmed without evidence. Do not execute actions. "
            "Return JSON with keys: incident_summary, "
            "evidence_analysis, likely_root_cause, "
            "recommended_actions, risk_level, "
            "referenced_runbooks, requires_human_approval."
        )
    }

    response = client.chat.completions.create(
        model=AI_MODEL,
        temperature=0.2,
        response_format={"type": "json_object"},
        messages=[
            {
                "role": "system",
                "content": (
                    "You are an evidence-based industrial "
                    "operations investigator."
                )
            },
            {
                "role": "user",
                "content": json.dumps(prompt, default=str)
            }
        ]
    )

    result = json.loads(
        response.choices[0].message.content
    )

    result["analysis_mode"] = "groq_rag"

    return result


# ---------------------------------------------------------
# 8. INCIDENT MEMORY
# ---------------------------------------------------------

incident_memory = {}


def build_incident_memory(reports):

    global incident_memory

    incident_memory = {}

    for report in reports:

        ai = report["ai_analysis"]

        incident_memory[report["exception_id"]] = {
            "order_id": report["order_id"],
            "exception_type": report["exception_type"],
            "severity": ai.get(
                "risk_level",
                report["severity"]
            ),
            "summary": ai.get("incident_summary", ""),
            "root_cause": ai.get(
                "likely_root_cause",
                "Not established"
            ),
            "recommendations": ai.get(
                "recommended_actions",
                []
            )
        }


def search_incident_memory(order_id):

    return [
        {
            "incident_id": key,
            **value
        }
        for key, value in incident_memory.items()
        if value["order_id"] == str(order_id)
    ]


# ---------------------------------------------------------
# 9. AI AGENT TOOLS
# ---------------------------------------------------------

def get_order_details(order_id):

    rows = orders[
        orders["order_id"].astype(str) == str(order_id)
    ]

    return json.loads(rows.to_json(orient="records"))


def get_inventory_status(order_id):

    rows = inventory[
        inventory["order_id"].astype(str) == str(order_id)
    ]

    return json.loads(rows.to_json(orient="records"))


def get_dispatch_history(order_id):

    rows = dispatch[
        dispatch["order_id"].astype(str) == str(order_id)
    ]

    return json.loads(rows.to_json(orient="records"))


def search_runbooks(query):
    return retrieve_knowledge(query, top_k=3)


agent_tools = [
    {
        "type": "function",
        "function": {
            "name": "get_order_details",
            "description": "Get order rows by order ID.",
            "parameters": {
                "type": "object",
                "properties": {
                    "order_id": {"type": "string"}
                },
                "required": ["order_id"]
            }
        }
    },
    {
        "type": "function",
        "function": {
            "name": "get_inventory_status",
            "description": "Get inventory rows by order ID.",
            "parameters": {
                "type": "object",
                "properties": {
                    "order_id": {"type": "string"}
                },
                "required": ["order_id"]
            }
        }
    },
    {
        "type": "function",
        "function": {
            "name": "get_dispatch_history",
            "description": "Get dispatch history by order ID.",
            "parameters": {
                "type": "object",
                "properties": {
                    "order_id": {"type": "string"}
                },
                "required": ["order_id"]
            }
        }
    },
    {
        "type": "function",
        "function": {
            "name": "search_runbooks",
            "description": "Search operational runbooks.",
            "parameters": {
                "type": "object",
                "properties": {
                    "query": {"type": "string"}
                },
                "required": ["query"]
            }
        }
    },
    {
        "type": "function",
        "function": {
            "name": "get_runbook_details",
            "description": "Retrieve a runbook using its ID.",
            "parameters": {
                "type": "object",
                "properties": {
                    "runbook_id": {"type": "string"}
                },
                "required": ["runbook_id"]
            }
        }
    }
]

tool_functions = {
    "get_order_details": get_order_details,
    "get_inventory_status": get_inventory_status,
    "get_dispatch_history": get_dispatch_history,
    "search_runbooks": search_runbooks,
    "get_runbook_details": get_runbook_details
}


def opsbridge_agent(question):

    if not client:
        return json.dumps({
            "question": question,
            "runbooks": search_runbooks(question),
            "incident_memory": list(
                incident_memory.values()
            )[-10:]
        }, indent=2)

    messages = [
        {
            "role": "system",
            "content": (
                "You are OpsBridge AI, an evidence-based "
                "industrial operations investigation agent. "
                "Use read-only tools to retrieve operational "
                "evidence. Never invent facts. Separate facts "
                "from hypotheses. Never modify records. "
                "State when evidence is insufficient."
            )
        },
        {
            "role": "user",
            "content": question
        }
    ]

    for step in range(6):

        response = client.chat.completions.create(
            model=AI_MODEL,
            messages=messages,
            tools=agent_tools,
            tool_choice="auto",
            temperature=0.2
        )

        assistant_message = response.choices[0].message

        messages.append(assistant_message)

        if not assistant_message.tool_calls:
            return assistant_message.content or "No response returned."

        for call in assistant_message.tool_calls:

            name = call.function.name

            try:
                args = json.loads(
                    call.function.arguments or "{}"
                )

                if name not in tool_functions:
                    raise ValueError("Tool is not allowed.")

                tool_result = tool_functions[name](**args)

            except Exception as exc:
                tool_result = {"error": str(exc)}

            messages.append({
                "role": "tool",
                "tool_call_id": call.id,
                "name": name,
                "content": json.dumps(
                    tool_result,
                    default=str
                )
            })

    return "Agent stopped after reaching its tool-call limit."


# ---------------------------------------------------------
# 10. DATASET UPLOAD AND VALIDATION
# ---------------------------------------------------------

REQUIRED = {
    "orders": {"order_id", "quantity"},
    "inventory": {"order_id", "available_quantity"},
    "dispatch": {"order_id", "dispatched_quantity"}
}

ALIASES = {
    "orderid": "order_id",
    "order": "order_id",
    "ordered_quantity": "quantity",
    "order_quantity": "quantity",
    "qty": "quantity",
    "available_qty": "available_quantity",
    "stock_quantity": "available_quantity",
    "inventory_quantity": "available_quantity",
    "dispatch_quantity": "dispatched_quantity",
    "shipped_quantity": "dispatched_quantity",
    "shipped_qty": "dispatched_quantity",
    "dispatch_qty": "dispatched_quantity"
}


def normalize_frame(frame):

    frame = frame.copy()

    frame.columns = [
        str(column).strip().lower()
        .replace(" ", "_")
        .replace("-", "_")
        for column in frame.columns
    ]

    return frame.rename(columns={
        column: ALIASES[column]
        for column in frame.columns
        if column in ALIASES
    })


def read_dataset_file(filename, content):

    extension = filename.lower().rsplit(".", 1)[-1]

    if extension == "csv":
        return pd.read_csv(BytesIO(content))

    if extension in ("xlsx", "xls"):
        return pd.read_excel(BytesIO(content))

    if extension == "json":

        data = json.loads(content.decode("utf-8-sig"))

        if isinstance(data, dict):
            data = data.get(
                "records",
                data.get("data", data)
            )

        if isinstance(data, dict):
            data = [data]

        if not isinstance(data, list):
            raise ValueError(
                "JSON must contain an array of records."
            )

        return pd.DataFrame(data)

    raise ValueError(
        "Supported formats: CSV, XLSX, XLS and JSON."
    )


def save_uploaded_dataset(dataset_type, filename, content):

    if dataset_type not in REQUIRED:
        raise ValueError(
            "dataset_type must be orders, inventory or dispatch."
        )

    frame = normalize_frame(
        read_dataset_file(filename, content)
    )

    missing = REQUIRED[dataset_type] - set(frame.columns)

    if missing:
        raise ValueError(
            f"Missing columns: {sorted(missing)}. "
            f"Found: {list(frame.columns)}"
        )

    if frame.empty:
        raise ValueError("The file contains no data rows.")

    numeric_column = {
        "orders": "quantity",
        "inventory": "available_quantity",
        "dispatch": "dispatched_quantity"
    }[dataset_type]

    frame["order_id"] = (
        frame["order_id"].astype(str).str.strip()
    )

    if (frame["order_id"] == "").any():
        raise ValueError("Order IDs cannot be blank.")

    frame[numeric_column] = pd.to_numeric(
        frame[numeric_column],
        errors="raise"
    )

    if not np.isfinite(frame[numeric_column]).all():
        raise ValueError("Quantities must be finite numbers.")

    if (frame[numeric_column] < 0).any():
        raise ValueError("Quantities cannot be negative.")

    records = json.loads(
        frame.to_json(
            orient="records",
            date_format="iso"
        )
    )

    dataset_id = str(uuid.uuid4())
    uploaded_at = datetime.now(timezone.utc).isoformat()

    with get_db() as conn:
        conn.execute(
            """
            INSERT INTO uploaded_datasets
            VALUES (?, ?, ?, ?, ?)
            """,
            (
                dataset_id,
                dataset_type,
                filename,
                json.dumps(records),
                uploaded_at
            )
        )

    return {
        "dataset_id": dataset_id,
        "dataset_type": dataset_type,
        "filename": filename,
        "rows": len(records),
        "uploaded_at": uploaded_at
    }


def load_latest_uploaded_frames():

    frames = {}

    with get_db() as conn:

        for dataset_type in REQUIRED:

            row = conn.execute(
                """
                SELECT records_json
                FROM uploaded_datasets
                WHERE dataset_type = ?
                ORDER BY uploaded_at DESC
                LIMIT 1
                """,
                (dataset_type,)
            ).fetchone()

            if row:
                frames[dataset_type] = pd.DataFrame(
                    json.loads(row[0])
                )

    return frames


# ---------------------------------------------------------
# 11. ANALYZE UPLOADED DATA
# ---------------------------------------------------------

results = pd.DataFrame()
rag_investigation_reports = []


def analyze_uploaded_data():

    global orders, inventory, dispatch
    global results, rag_investigation_reports

    frames = load_latest_uploaded_frames()

    missing = set(REQUIRED) - set(frames)

    if missing:
        raise ValueError(
            "Upload all three datasets first. Missing: "
            + ", ".join(sorted(missing))
        )

    orders = frames["orders"]
    inventory = frames["inventory"]
    dispatch = frames["dispatch"]

    results, reports = build_investigation_reports(
        orders,
        inventory,
        dispatch
    )

    rag_investigation_reports = []

    for report in reports:

        try:
            ai = rag_ai_investigate(report)

        except Exception as exc:

            ai = {
                "incident_summary": "AI analysis unavailable.",
                "evidence_analysis": "\n".join(report["evidence"]),
                "likely_root_cause": "Not established",
                "recommended_actions": report["recommended_actions"],
                "risk_level": report["severity"],
                "referenced_runbooks": [],
                "requires_human_approval": True,
                "error": str(exc)
            }

        rag_investigation_reports.append({
            **report,
            "ai_analysis": ai
        })

    build_incident_memory(rag_investigation_reports)

    return {
        "orders_checked": len(orders),
        "inventory_records": len(inventory),
        "dispatch_records": len(dispatch),
        "exceptions_detected": len(results),
        "incidents": rag_investigation_reports
    }


# ---------------------------------------------------------
# 12. INITIAL SAMPLE INVESTIGATION
# ---------------------------------------------------------

results, initial_reports = build_investigation_reports(
    orders,
    inventory,
    dispatch
)

rag_investigation_reports = []

for report in initial_reports:

    try:
        ai = rag_ai_investigate(report)

    except Exception as exc:

        ai = {
            "incident_summary": "AI analysis unavailable.",
            "evidence_analysis": "\n".join(report["evidence"]),
            "likely_root_cause": "Not established",
            "recommended_actions": report["recommended_actions"],
            "risk_level": report["severity"],
            "referenced_runbooks": [],
            "requires_human_approval": True,
            "error": str(exc)
        }

    rag_investigation_reports.append({
        **report,
        "ai_analysis": ai
    })

build_incident_memory(rag_investigation_reports)


# ---------------------------------------------------------
# 13. FASTAPI APPLICATION
# ---------------------------------------------------------

app = FastAPI(
    title=APP_NAME,
    description="Industrial Operations Intelligence API",
    version=APP_VERSION
)


# ---------------------------------------------------------
# 13A. OPERATIONS ENGINE - ORDER MANAGEMENT
# ---------------------------------------------------------

from operations_engine.orders import router as orders_router
from operations_engine.inventory import router as inventory_router
from operations_engine.routing import router as routing_router

app.include_router(orders_router)
app.include_router(inventory_router)
app.include_router(routing_router)

# ---------------------------------------------------------
# 13B. CORS
# ---------------------------------------------------------

frontend_origin = os.getenv("FRONTEND_ORIGIN", "*")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[frontend_origin],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"]
)


# ---------------------------------------------------------
# 13C. REQUEST MODELS
# ---------------------------------------------------------

class ChatRequest(BaseModel):
    question: str


# ---------------------------------------------------------
# 14. CORE API ROUTES
# ---------------------------------------------------------

@app.get("/")
def home():

    return {
        "application": APP_NAME,
        "version": APP_VERSION,
        "status": "running"
    }


@app.get("/health")
def health():

    return {
        "status": "healthy",
        "application": APP_NAME,
        "version": APP_VERSION,
        "groq": "connected" if client else "not_configured",
        "rag": "available",
        "google_sheets": (
            "configured"
            if GOOGLE_SPREADSHEET_ID and GOOGLE_SERVICE_ACCOUNT_JSON
            else "not_configured"
        ),
        "incident_count": len(rag_investigation_reports)
    }


@app.get("/incidents")
def get_incidents():

    return {
        "total": len(rag_investigation_reports),
        "incidents": rag_investigation_reports
    }


@app.get("/runbooks")
def get_runbooks():

    return {
        "total": len(knowledge_base),
        "runbooks": knowledge_base
    }


@app.get("/memory/{order_id}")
def get_memory(order_id: str):

    return {
        "order_id": order_id,
        "incidents": search_incident_memory(order_id)
    }


@app.post("/chat")
def chat(request: ChatRequest):

    try:
        return {
            "answer": opsbridge_agent(request.question)
        }

    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail=str(exc)
        )


# ---------------------------------------------------------
# 15. DATASET API ROUTES
# ---------------------------------------------------------

@app.post("/datasets/upload")
async def upload_dataset(
    dataset_type: str = Form(...),
    file: UploadFile = File(...)
):

    content = await file.read(MAX_UPLOAD_SIZE + 1)

    if len(content) > MAX_UPLOAD_SIZE:
        raise HTTPException(
            status_code=413,
            detail="File exceeds 15 MB limit."
        )

    try:
        return {
            "status": "uploaded",
            **save_uploaded_dataset(
                dataset_type,
                file.filename or "upload",
                content
            )
        }

    except Exception as exc:
        raise HTTPException(
            status_code=400,
            detail=str(exc)
        )


@app.get("/datasets")
def list_datasets():

    with get_db() as conn:

        rows = conn.execute(
            """
            SELECT dataset_id, dataset_type, filename, uploaded_at
            FROM uploaded_datasets
            ORDER BY uploaded_at DESC
            """
        ).fetchall()

    return {
        "total": len(rows),
        "datasets": [
            {
                "dataset_id": row[0],
                "dataset_type": row[1],
                "filename": row[2],
                "uploaded_at": row[3]
            }
            for row in rows
        ]
    }


@app.post("/datasets/analyze")
def analyze_datasets():

    try:
        return {
            "status": "analysis_complete",
            **analyze_uploaded_data()
        }

    except Exception as exc:
        raise HTTPException(
            status_code=400,
            detail=str(exc)
        )


# ---------------------------------------------------------
# 16. GOOGLE SHEETS INTEGRATION
# ---------------------------------------------------------

@app.post("/datasets/google-sheets/sync")
def sync_google_sheets():

    if not GOOGLE_SPREADSHEET_ID or not GOOGLE_SERVICE_ACCOUNT_JSON:
        raise HTTPException(
            status_code=500,
            detail="Google Sheets environment variables are missing."
        )

    try:

        credentials = json.loads(
            GOOGLE_SERVICE_ACCOUNT_JSON
        )

        google_client = gspread.service_account_from_dict(
            credentials
        )

        spreadsheet = google_client.open_by_key(
            GOOGLE_SPREADSHEET_ID
        )

        tabs = {
            "Orders": "orders",
            "Inventory": "inventory",
            "Dispatch": "dispatch"
        }

        imported_rows = {}

        for tab_name, dataset_type in tabs.items():

            worksheet = spreadsheet.worksheet(tab_name)

            records = worksheet.get_all_records()

            if not records:
                raise ValueError(
                    f"Google Sheet tab '{tab_name}' is empty."
                )

            dataframe = pd.DataFrame(records)

            csv_content = dataframe.to_csv(
                index=False
            ).encode("utf-8")

            saved = save_uploaded_dataset(
                dataset_type,
                f"google_sheets_{dataset_type}.csv",
                csv_content
            )

            imported_rows[tab_name] = saved["rows"]

        analysis_result = analyze_uploaded_data()

        return {
            "status": "success",
            "source": "Google Sheets",
            "imported_rows": imported_rows,
            "orders_checked": analysis_result["orders_checked"],
            "inventory_records": analysis_result["inventory_records"],
            "dispatch_records": analysis_result["dispatch_records"],
            "exceptions_detected": analysis_result["exceptions_detected"],
            "message": "Google Sheets sync and analysis completed."
        }

    except HTTPException:
        raise

    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail=f"Google Sheets sync failed: {str(exc)}"
        )


# ---------------------------------------------------------
# 17. APPLICATION STARTUP
# ---------------------------------------------------------

@app.on_event("startup")
def startup_event():

    init_db()

    print("------------------------------------")
    print("OpsBridge AI API started")
    print("Version:", APP_VERSION)
    print("Groq:", "Connected" if client else "Not configured")
    print(
        "Google Sheets:",
        "Configured"
        if GOOGLE_SPREADSHEET_ID and GOOGLE_SERVICE_ACCOUNT_JSON
        else "Not configured"
    )
    print("RAG: Available")
    print("Operations Engine: Orders router loaded")
    print("Database:", DB_PATH)
    print("------------------------------------")
