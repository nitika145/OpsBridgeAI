"""
OpsBridge AI
Industrial Operations Intelligence Backend

Features:
- Order, inventory and dispatch ingestion
- Operational exception detection
- Evidence-based incident investigation
- TF-IDF RAG runbook retrieval
- Optional Groq LLM integration
- Automatic rule-based fallback
- Read-only AI agent tools
- Incident memory
- Investigation caching
- CSV, Excel and JSON uploads
- Google Sheets integration
- Operations Engine routers
- FastAPI REST API

Run:
uvicorn main:app --reload
"""

import os
import json
import uuid
import sqlite3
import hashlib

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


# =========================================================
# 1. CONFIGURATION
# =========================================================

APP_NAME = "OpsBridge AI"
APP_VERSION = "1.4.0"

BASE_DIR = Path(__file__).resolve().parent

DB_PATH = os.getenv(
    "OPSBRIDGE_DB_PATH",
    str(BASE_DIR / "opsbridge_data.db")
)

MAX_UPLOAD_SIZE = 15 * 1024 * 1024

GROQ_API_KEY = os.getenv("GROQ_API_KEY", "").strip()

AI_MODEL = os.getenv(
    "GROQ_MODEL",
    "openai/gpt-oss-20b"
)

GOOGLE_SPREADSHEET_ID = os.getenv(
    "GOOGLE_SPREADSHEET_ID", ""
).strip()

GOOGLE_SERVICE_ACCOUNT_JSON = os.getenv(
    "GOOGLE_SERVICE_ACCOUNT_JSON", ""
).strip()

client = None
groq_available = False
groq_last_error = None

# Import Groq only if an API key is configured.
if GROQ_API_KEY:
    try:
        from groq import Groq

        client = Groq(api_key=GROQ_API_KEY)
        groq_available = True

        print("Groq client configured.")

    except Exception as exc:
        groq_last_error = str(exc)
        print("Groq unavailable:", groq_last_error)


# =========================================================
# 2. DATABASE
# =========================================================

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

        conn.execute("""
            CREATE TABLE IF NOT EXISTS investigation_cache (
                cache_key TEXT PRIMARY KEY,
                exception_id TEXT NOT NULL,
                result_json TEXT NOT NULL,
                created_at TEXT NOT NULL
            )
        """)


init_db()


# =========================================================
# 3. OPERATIONAL SAMPLE DATA
# =========================================================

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


# =========================================================
# 4. EXCEPTION DETECTION ENGINE
# =========================================================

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

    # Detect multiple dispatch records.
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
            "Multiple dispatch rows found for this order. "
            "These may be duplicate transactions or legitimate "
            "multiple shipments."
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


# =========================================================
# 5. INVESTIGATION ENGINE
# =========================================================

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


# =========================================================
# 6. RAG KNOWLEDGE BASE
# =========================================================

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

    retrieved = []

    for i in indices:

        if scores[i] <= 0:
            continue

        retrieved.append({
            "id": knowledge_base[i]["id"],
            "topic": knowledge_base[i]["topic"],
            "content": knowledge_base[i]["content"],
            "similarity": round(float(scores[i]), 3)
        })

    return retrieved


def get_runbook_details(runbook_id):

    for item in knowledge_base:

        if item["id"] == runbook_id:
            return item

    return {"error": "Runbook not found"}


# =========================================================
# 7. RULE-BASED AI FALLBACK
# =========================================================

def rule_based_investigation(report, retrieved=None):

    retrieved = retrieved or []

    return {
        "incident_summary": report["explanation"],

        "evidence_analysis": "\n".join(
            report["evidence"]
        ),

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


# =========================================================
# 8. GROQ AI INVESTIGATION WITH FALLBACK
# =========================================================

def groq_investigate(report, retrieved):

    global groq_available
    global groq_last_error

    if not client or not groq_available:

        return rule_based_investigation(
            report,
            retrieved
        )

    prompt = {
        "incident": report,
        "retrieved_runbooks": retrieved,

        "instructions": (
            "You are OpsBridge AI, an industrial operations "
            "investigation agent. Use only supplied evidence. "
            "Separate confirmed facts from hypotheses. "
            "Do not invent facts. Do not claim a root cause "
            "is confirmed without evidence. Treat available inventory "
            "as a point-in-time snapshot: do not claim it reconciles "
            "with dispatched quantity unless stock movement ledger "
            "evidence is supplied. Multiple dispatch rows are not "
            "proof of duplicate shipments. Do not execute actions or "
            "modify records. Return JSON with keys: "
            "incident_summary, evidence_analysis, "
            "likely_root_cause, recommended_actions, "
            "risk_level, referenced_runbooks, "
            "requires_human_approval."
        )
    }

    try:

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
            ],
            timeout=30
        )

        result = json.loads(
            response.choices[0].message.content
        )

        result["analysis_mode"] = "groq_rag"
        result["requires_human_approval"] = True

        groq_available = True
        groq_last_error = None

        return result

    except Exception as exc:

        groq_last_error = str(exc)

        # A rate limit, exhausted quota, timeout or other
        # provider error must not break the application.
        print("Groq investigation unavailable:", groq_last_error)

        if "429" in str(exc) or "rate_limit" in str(exc).lower():
            groq_available = False

        fallback = rule_based_investigation(
            report,
            retrieved
        )

        fallback["provider_error"] = groq_last_error

        return fallback


def rag_ai_investigate(report):

    query = " ".join([
        report.get("exception_type", ""),
        report.get("explanation", ""),
        *report.get("possible_causes", [])
    ])

    retrieved = retrieve_knowledge(query, top_k=2)

    # Routine analysis does not call Groq.
    return rule_based_investigation(
        report,
        retrieved
    )


# =========================================================
# 9. INCIDENT MEMORY
# =========================================================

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

            "summary": ai.get(
                "incident_summary",
                ""
            ),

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


# =========================================================
# 10. READ-ONLY AI AGENT TOOLS
# =========================================================

def get_order_details(order_id):

    rows = orders[
        orders["order_id"].astype(str) == str(order_id)
    ]

    return json.loads(
        rows.to_json(orient="records")
    )


def get_inventory_status(order_id):

    rows = inventory[
        inventory["order_id"].astype(str) == str(order_id)
    ]

    return json.loads(
        rows.to_json(orient="records")
    )


def get_dispatch_history(order_id):

    rows = dispatch[
        dispatch["order_id"].astype(str) == str(order_id)
    ]

    return json.loads(
        rows.to_json(orient="records")
    )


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


def _build_local_agent_response(question):
    """Investigate operational questions using local data and RAG only."""

    question = str(question or "").strip()
    question_upper = question.upper()

    # Search all available operational datasets for an exact order ID.
    known_order_ids = set()
    for frame in (orders, inventory, dispatch):
        if isinstance(frame, pd.DataFrame) and "order_id" in frame.columns:
            known_order_ids.update(
                frame["order_id"].dropna().astype(str).str.strip().tolist()
            )

    order_id = next(
        (oid for oid in sorted(known_order_ids, key=len, reverse=True)
         if oid and oid.upper() in question_upper),
        None
    )

    retrieved = search_runbooks(question)

    if order_id:
        order_data = get_order_details(order_id)
        inventory_data = get_inventory_status(order_id)
        dispatch_data = get_dispatch_history(order_id)
        related_incidents = search_incident_memory(order_id)

        ordered = sum(float(row.get("quantity", 0) or 0) for row in order_data)
        available = sum(
            float(row.get("available_quantity", 0) or 0)
            for row in inventory_data
        )
        dispatched = sum(
            float(row.get("dispatched_quantity", 0) or 0)
            for row in dispatch_data
        )

        pending = max(ordered - dispatched, 0)
        excess = max(dispatched - ordered, 0)
        shortage = max(ordered - available, 0) if inventory_data else None

        evidence = {
            "order_records": order_data,
            "inventory_records": inventory_data,
            "dispatch_records": dispatch_data,
            "ordered_quantity": ordered if order_data else None,
            "available_quantity": available if inventory_data else None,
            "dispatched_quantity": dispatched,
            "pending_quantity": pending if order_data else None,
            "inventory_shortage": shortage,
            "excess_dispatch_quantity": excess if order_data else None
        }

        findings = []
        if not order_data:
            findings.append("No matching order record was found.")
        if not inventory_data:
            findings.append("No inventory record was found; inventory sufficiency cannot be verified.")
        elif shortage > 0:
            findings.append(f"Available inventory is short by {shortage:g} units against the ordered quantity.")
        if len(dispatch_data) > 1:
            findings.append(
                f"{len(dispatch_data)} dispatch records exist. Confirm whether these are separate shipments or duplicate transactions."
            )
        if order_data and excess > 0:
            findings.append(f"Recorded dispatch exceeds the order quantity by {excess:g} units.")
        elif order_data and pending > 0:
            findings.append(f"{pending:g} units remain undispatched based on the available records.")
        elif order_data and pending == 0 and excess == 0:
            findings.append("Recorded dispatch quantity matches the ordered quantity.")
        if not findings:
            findings.append("The available records do not establish a quantity discrepancy.")

        answer_lines = [
            f"Operational investigation: {order_id}",
            "",
            "EVIDENCE",
            f"- Order records: {len(order_data)}",
            f"- Inventory records: {len(inventory_data)}",
            f"- Dispatch records: {len(dispatch_data)}",
            f"- Ordered quantity: {ordered:g}" if order_data else "- Ordered quantity: unavailable",
            f"- Available inventory: {available:g}" if inventory_data else "- Available inventory: unavailable",
            f"- Dispatched quantity: {dispatched:g}",
            "",
            "FINDINGS"
        ]
        answer_lines.extend(f"- {item}" for item in findings)
        answer_lines.extend(["", "RELATED INCIDENT MEMORY"])
        answer_lines.append(
            json.dumps(related_incidents, indent=2, default=str)
            if related_incidents else "- No related incident memory found."
        )
        answer_lines.extend(["", "RELEVANT RUNBOOKS"])
        answer_lines.append(
            json.dumps(retrieved, indent=2, default=str)
            if retrieved else "- No matching runbook was retrieved."
        )
        answer_lines.extend([
            "",
            "The findings above are calculated from available records. They do not confirm the underlying root cause.",
            "No operational records were modified."
        ])

        return {
            "question": question,
            "answer": "\n".join(answer_lines),
            "order_id": order_id,
            "evidence": evidence,
            "findings": findings,
            "related_incidents": related_incidents,
            "runbooks": retrieved,
            "analysis_mode": "rule_based_investigation",
            "execution_policy": "READ_ONLY",
            "requires_human_approval": True,
            "reliability": _build_reliability_metadata({"evidence": evidence, "findings": findings})
        }

    recent_incidents = [
        {"incident_id": key, **value}
        for key, value in list(incident_memory.items())[-10:]
    ]
    answer = (
        "OpsBridge AI local operational context\n\n"
        f"Question: {question}\n\n"
        "I could not identify an order ID in the question. "
        "Here are the latest incidents and relevant runbooks available locally. "
        "Include an order ID (for example ORD-1002) for a targeted evidence check.\n\n"
        "RECENT INCIDENTS\n"
        + (json.dumps(recent_incidents, indent=2, default=str)
           if recent_incidents else "No incident memory is currently available.")
        + "\n\nRELEVANT RUNBOOKS\n"
        + (json.dumps(retrieved, indent=2, default=str)
           if retrieved else "No matching runbooks were retrieved.")
    )

    return {
        "question": question,
        "answer": answer,
        "runbooks": retrieved,
        "incident_memory": recent_incidents,
        "analysis_mode": "rule_based_fallback",
        "execution_policy": "READ_ONLY",
        "requires_human_approval": True,
        "reliability": {
            "verified_evidence": [], "calculated_findings": [], "hypotheses": [],
            "missing_evidence": ["A specific order ID was not identified; no order-level evidence was checked."],
            "confidence": {"level": "low", "scope": "no order-specific evidence retrieved", "root_cause_confidence": "low"},
            "recommended_next_steps": [],
            "guardrails": {"facts_must_be_traceable_to_retrieved_records": True,
                "hypotheses_are_not_confirmed_root_causes": True,
                "owners_and_deadlines_are_not_assigned_without_source_data": True,
                "no_operational_changes_executed": True}
        }
    }


def _build_reliability_metadata(local_result):
    """Create deterministic risk and evidence-quality metadata.

    The score measures evidence coverage, not the probability that a
    hypothesis or root cause is correct.
    """
    evidence = local_result.get("evidence", {}) or {}
    order_rows = evidence.get("order_records", []) or []
    inventory_rows = evidence.get("inventory_records", []) or []
    dispatch_rows = evidence.get("dispatch_records", []) or []
    findings = local_result.get("findings", []) or []

    verified = []
    for rows, source, label in (
        (order_rows, "orders dataset", "Matching order records retrieved"),
        (inventory_rows, "inventory dataset", "Matching inventory records retrieved"),
        (dispatch_rows, "dispatch dataset", "Matching dispatch records retrieved")
    ):
        if rows:
            verified.append({"fact": label, "source": source, "record_count": len(rows)})

    for key, label in (
        ("ordered_quantity", "Ordered quantity"),
        ("available_quantity", "Available inventory snapshot"),
        ("dispatched_quantity", "Recorded dispatched quantity"),
        ("excess_dispatch_quantity", "Calculated excess dispatch quantity"),
        ("inventory_shortage", "Calculated inventory shortage")
    ):
        value = evidence.get(key)
        if value is not None:
            verified.append({
                "fact": f"{label}: {value}",
                "source": "calculation from retrieved dataset records",
                "value": value
            })

    missing = []
    if not order_rows:
        missing.append("A matching order record was not retrieved.")
    if not inventory_rows:
        missing.append("Inventory records were not retrieved; stock sufficiency is unverified.")
    if not dispatch_rows:
        missing.append("Dispatch records were not retrieved; shipment quantity is unverified.")

    timestamp_keys = {"timestamp", "dispatch_timestamp", "created_at", "dispatched_at", "date"}
    timestamp_present = any(
        any(k in row and row.get(k) not in (None, "") for k in timestamp_keys)
        for row in dispatch_rows
    )
    if dispatch_rows and not timestamp_present:
        missing.append("Dispatch timestamps are not present in the retrieved records.")

    missing.extend([
        "Shipment proof / carrier confirmation was not checked by the available tools.",
        "Inventory movement or stock-ledger transactions were not checked by the available tools."
    ])

    excess = evidence.get("excess_dispatch_quantity")
    shortage = evidence.get("inventory_shortage")
    ordered = evidence.get("ordered_quantity")

    hypotheses = []
    if excess not in (None, 0):
        hypotheses.append({
            "hypothesis": "The recorded dispatch quantity may include a duplicate or erroneous dispatch transaction.",
            "basis": "Recorded dispatch quantity exceeds the retrieved order quantity.",
            "status": "unconfirmed"
        })
    elif len(dispatch_rows) > 1:
        hypotheses.append({
            "hypothesis": "Multiple dispatch records may represent separate shipments or duplicate transactions.",
            "basis": f"{len(dispatch_rows)} dispatch records were retrieved.",
            "status": "unconfirmed"
        })

    # Deterministic severity: never let the LLM downgrade a hard-rule risk.
    if not order_rows and dispatch_rows:
        severity = "CRITICAL"
        severity_reason = "Dispatch evidence exists without a matching order record."
    elif excess not in (None, 0) and excess > 0:
        severity = "CRITICAL"
        severity_reason = "Recorded dispatch quantity exceeds the order quantity."
    elif (shortage is not None and shortage > 0) or (order_rows and not inventory_rows):
        severity = "HIGH"
        severity_reason = "Inventory is insufficient or cannot be verified for the order."
    elif ordered is not None and evidence.get("pending_quantity", 0) > 0:
        severity = "MEDIUM"
        severity_reason = "The available dispatch records do not yet fulfil the order quantity."
    elif len(dispatch_rows) > 1:
        severity = "MEDIUM"
        severity_reason = "Multiple dispatch records require duplicate-versus-split-shipment verification."
    else:
        severity = "LOW"
        severity_reason = "No critical quantity or missing-order condition was established by the available evidence."

    # Evidence coverage is an auditable completeness indicator, not an AI probability.
    evidence_score = 0
    evidence_score += 30 if order_rows else 0
    evidence_score += 30 if inventory_rows else 0
    evidence_score += 30 if dispatch_rows else 0
    evidence_score += 10 if timestamp_present else 0

    if evidence_score >= 80:
        confidence_level = "high"
    elif evidence_score >= 50:
        confidence_level = "moderate"
    else:
        confidence_level = "low"

    confidence = {
        "level": confidence_level,
        "evidence_completeness_score": evidence_score,
        "score_explanation": "Coverage of order, inventory and dispatch records plus dispatch timestamp availability; not a probability of correctness.",
        "scope": "confidence in the recorded evidence and calculated quantity comparison only",
        "root_cause_confidence": "low; shipment proof, transaction audit trail and stock-ledger movements have not been verified"
    }

    recommendations = []
    if severity == "CRITICAL":
        recommendations.append({
            "action": "Place the affected transaction under operational review and reconcile source records before any correction.",
            "purpose": "Prevent an unverified dispatch or quantity discrepancy from being treated as resolved.",
            "owner": None,
            "deadline": None,
            "approval_required": True
        })
    if excess not in (None, 0) and excess > 0:
        recommendations.append({
            "action": "Reconcile each dispatch record against shipment / carrier proof and the warehouse stock ledger.",
            "purpose": "Determine whether the excess is a real shipment or a duplicate record.",
            "owner": None,
            "deadline": None,
            "approval_required": True
        })
    if missing:
        recommendations.append({
            "action": "Collect missing timestamps, shipment confirmations and inventory movement records before confirming root cause.",
            "purpose": "Close the evidence gaps.",
            "owner": None,
            "deadline": None,
            "approval_required": True
        })

    return {
        "severity": severity,
        "severity_reason": severity_reason,
        "verified_evidence": verified,
        "calculated_findings": findings,
        "hypotheses": hypotheses,
        "missing_evidence": missing,
        "confidence": confidence,
        "recommended_next_steps": recommendations,
        "guardrails": {
            "facts_must_be_traceable_to_retrieved_records": True,
            "hypotheses_are_not_confirmed_root_causes": True,
            "available_inventory_is_a_snapshot_not_a_stock_movement_ledger": True,
            "owners_and_deadlines_are_not_assigned_without_source_data": True,
            "no_operational_changes_executed": True
        }
    }


def opsbridge_agent(question):

    global groq_available
    global groq_last_error

    # Local evidence-based investigation remains available without Groq.
    if not client or not groq_available:
        result = _build_local_agent_response(question)
        if groq_last_error:
            result["provider_error"] = groq_last_error
        return result

    messages = [
        {
            "role": "system",
            "content": (
                "You are OpsBridge AI, an evidence-based industrial operations "
                "investigation agent. Use read-only tools to retrieve operational "
                "evidence. Never invent facts. Separate facts from hypotheses. "
                "Never modify records. State when evidence is insufficient. "
                "Never execute operational actions."
            )
        },
        {"role": "user", "content": str(question)}
    ]

    try:
        # Allow a little more room for multi-tool investigations without
        # letting the agent loop indefinitely.
        for step in range(8):
            response = client.chat.completions.create(
                model=AI_MODEL,
                messages=messages,
                tools=agent_tools,
                tool_choice="auto",
                temperature=0.2,
                timeout=30
            )

            assistant_message = response.choices[0].message
            messages.append(assistant_message.model_dump(exclude_none=True))

            if not assistant_message.tool_calls:
                local_evidence = _build_local_agent_response(question)
                reliability = local_evidence.get("reliability") or _build_reliability_metadata(local_evidence)
                answer_text = assistant_message.content or ""
                answer_text += (
                    "\n\n---\nEVIDENCE GOVERNANCE NOTE\n"
                    "The structured reliability section is generated from retrieved operational "
                    "records. Treat AI explanations as hypotheses unless supported by that evidence. "
                    "Available inventory is a snapshot, not proof of stock movement reconciliation. "
                    "Multiple dispatch rows are not proof of duplicate shipments. Owners and deadlines "
                    "are not assigned unless present in source data. Verify missing evidence before action."
                )
                return {
                    "question": question,
                    "answer": answer_text,
                    "analysis_mode": "groq_agent",
                    "execution_policy": "READ_ONLY",
                    "requires_human_approval": True,
                    "order_id": local_evidence.get("order_id"),
                    "evidence": local_evidence.get("evidence", {}),
                    "findings": local_evidence.get("findings", []),
                    "related_incidents": local_evidence.get("related_incidents", []),
                    "runbooks": local_evidence.get("runbooks", []),
                    "reliability": reliability,
                    "answer_review_required": True
                }

            for call in assistant_message.tool_calls:
                name = call.function.name
                try:
                    args = json.loads(call.function.arguments or "{}")
                    if name not in tool_functions:
                        raise ValueError("Tool is not allowed.")
                    tool_result = tool_functions[name](**args)
                except Exception as exc:
                    tool_result = {"error": str(exc)}

                messages.append({
                    "role": "tool",
                    "tool_call_id": call.id,
                    "name": name,
                    "content": json.dumps(tool_result, default=str)
                })

        # If the LLM keeps requesting tools without producing a final answer,
        # return the deterministic evidence-based investigation rather than
        # exposing an unhelpful tool-limit message to the user.
        fallback = _build_local_agent_response(question)
        fallback["analysis_mode"] = "rule_based_fallback_after_groq_limit"
        fallback["agent_note"] = (
            "The LLM investigation reached its tool-call limit. "
            "A local evidence-based investigation was returned instead."
        )
        fallback["groq_tool_call_limit_reached"] = True
        return fallback

    except Exception as exc:
        groq_last_error = str(exc)
        if "429" in str(exc) or "rate_limit" in str(exc).lower():
            groq_available = False

        fallback = _build_local_agent_response(question)
        fallback["provider_error"] = groq_last_error
        return fallback


# =========================================================
# 11. DATASET UPLOAD AND VALIDATION
# =========================================================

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

        data = json.loads(
            content.decode("utf-8-sig")
        )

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

    uploaded_at = datetime.now(
        timezone.utc
    ).isoformat()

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


# =========================================================
# 12. ANALYZE UPLOADED DATA
# =========================================================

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

    # Important: no Groq calls during routine analysis.
    # Local rules and RAG produce the initial reports.

    for report in reports:

        ai = rag_ai_investigate(report)

        rag_investigation_reports.append({
            **report,
            "ai_analysis": ai
        })

    build_incident_memory(
        rag_investigation_reports
    )

    return {
        "orders_checked": len(orders),
        "inventory_records": len(inventory),
        "dispatch_records": len(dispatch),
        "exceptions_detected": len(results),
        "incidents": rag_investigation_reports
    }


# =========================================================
# 13. INITIAL SAMPLE INVESTIGATION
# =========================================================

results, initial_reports = build_investigation_reports(
    orders,
    inventory,
    dispatch
)

rag_investigation_reports = []

for report in initial_reports:

    ai = rag_ai_investigate(report)

    rag_investigation_reports.append({
        **report,
        "ai_analysis": ai
    })

build_incident_memory(
    rag_investigation_reports
)


# =========================================================
# 14. AGENT-LED INCIDENT INVESTIGATION
# =========================================================

def get_cached_investigation(cache_key):

    with get_db() as conn:

        row = conn.execute(
            """
            SELECT result_json
            FROM investigation_cache
            WHERE cache_key = ?
            """,
            (cache_key,)
        ).fetchone()

    if row:
        return json.loads(row[0])

    return None


def save_cached_investigation(
    cache_key,
    exception_id,
    result
):

    with get_db() as conn:

        conn.execute(
            """
            INSERT OR REPLACE INTO investigation_cache
            VALUES (?, ?, ?, ?)
            """,
            (
                cache_key,
                exception_id,
                json.dumps(result, default=str),
                datetime.now(timezone.utc).isoformat()
            )
        )


def investigate_incident_agent(exception_id):

    report = next(
        (
            item for item in rag_investigation_reports
            if item["exception_id"] == exception_id
        ),
        None
    )

    if report is None:

        raise ValueError(
            f"Incident {exception_id} was not found. "
            "Run dataset analysis first if you uploaded new data."
        )

    # Cache key changes when source evidence changes.
    cache_source = json.dumps(
        {
            "report": report,
            "orders": get_order_details(report["order_id"]),
            "inventory": get_inventory_status(report["order_id"]),
            "dispatch": get_dispatch_history(report["order_id"])
        },
        sort_keys=True,
        default=str
    )

    cache_key = hashlib.sha256(
        cache_source.encode("utf-8")
    ).hexdigest()

    cached = get_cached_investigation(cache_key)

    if cached:

        cached["cache_status"] = "HIT"

        return cached

    oid = report["order_id"]

    execution_log = []

    # Tool 1: order evidence.
    order_data = get_order_details(oid)

    execution_log.append({
        "tool": "get_order_details",
        "status": "completed",
        "records_found": len(order_data)
    })

    # Tool 2: inventory evidence.
    inventory_data = get_inventory_status(oid)

    execution_log.append({
        "tool": "get_inventory_status",
        "status": "completed",
        "records_found": len(inventory_data)
    })

    # Tool 3: dispatch evidence.
    dispatch_data = get_dispatch_history(oid)

    execution_log.append({
        "tool": "get_dispatch_history",
        "status": "completed",
        "records_found": len(dispatch_data)
    })

    ordered = sum(
        float(row["quantity"])
        for row in order_data
    )

    available = sum(
        float(row["available_quantity"])
        for row in inventory_data
    )

    dispatched = sum(
        float(row["dispatched_quantity"])
        for row in dispatch_data
    )

    pending = max(
        ordered - dispatched,
        0
    )

    excess = max(
        dispatched - ordered,
        0
    )

    shortage = max(
        ordered - available,
        0
    )

    fulfilment = (
        round((dispatched / ordered) * 100, 2)
        if ordered > 0 else 0
    )

    metrics = {
        "ordered_quantity": ordered,
        "available_quantity": available,
        "dispatched_quantity": dispatched,
        "pending_quantity": pending,
        "inventory_shortage": shortage,
        "excess_dispatch_quantity": excess,
        "fulfilment_percentage": fulfilment,
        "dispatch_record_count": len(dispatch_data),
        "multiple_dispatch_records": len(dispatch_data) > 1
    }

    query = (
        report["exception_type"]
        + " "
        + report["explanation"]
    )

    retrieved = retrieve_knowledge(
        query,
        top_k=3
    )

    execution_log.append({
        "tool": "search_runbooks",
        "status": "completed",
        "records_found": len(retrieved)
    })

    # Groq is called only for this explicit investigation.
    ai_result = groq_investigate(
        report,
        retrieved
    )

    execution_log.append({
        "tool": "groq_llm",
        "status": (
            "completed"
            if ai_result.get("analysis_mode") == "groq_rag"
            else "fallback_used"
        )
    })

    evidence = {
        "order_records": order_data,
        "inventory_records": inventory_data,
        "dispatch_records": dispatch_data,
        "detector_details": report["explanation"]
    }

    result = {
        "status": "investigation_complete",

        "incident": {
            "exception_id": exception_id,
            "order_id": oid,
            "type": report["exception_type"],
            "severity": report["severity"],
            "details": report["explanation"]
        },

        "analysis_mode": ai_result.get(
            "analysis_mode",
            "rule_based_fallback"
        ),

        "metrics": metrics,

        "evidence": evidence,

        "referenced_runbooks": retrieved,

        "ai_investigation": ai_result,

        "execution_log": execution_log,

        "requires_human_approval": True,

        "execution_policy": "READ_ONLY",

        "cache_status": "MISS",

        "investigated_at": datetime.now(
            timezone.utc
        ).isoformat()
    }

    save_cached_investigation(
        cache_key,
        exception_id,
        result
    )

    return result


# =========================================================
# 15. FASTAPI APPLICATION
# =========================================================

app = FastAPI(
    title=APP_NAME,
    description="Industrial Operations Intelligence API",
    version=APP_VERSION
)


# =========================================================
# 15A. OPERATIONS ENGINE ROUTERS
# =========================================================

from operations_engine.orders import router as orders_router
from operations_engine.inventory import router as inventory_router
from operations_engine.routing import router as routing_router

app.include_router(orders_router)
app.include_router(inventory_router)
app.include_router(routing_router)


# =========================================================
# 15B. CORS
# =========================================================

frontend_origin = os.getenv(
    "FRONTEND_ORIGIN",
    "https://nitika145.github.io"
).strip()

app.add_middleware(
    CORSMiddleware,
    allow_origins=[frontend_origin],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"]
)


# =========================================================
# 15C. REQUEST MODELS
# =========================================================

class ChatRequest(BaseModel):
    question: str


# =========================================================
# 16. CORE API ROUTES
# =========================================================

@app.get("/")
def home():

    return {
        "application": APP_NAME,
        "version": APP_VERSION,
        "status": "running",
        "agent": "available"
    }


@app.get("/health")
def health():

    return {
        "status": "healthy",
        "application": APP_NAME,
        "version": APP_VERSION,

        "groq": (
            "connected"
            if groq_available
            else "unavailable_or_not_configured"
        ),

        "groq_model": AI_MODEL,

        # Do not expose raw provider exception text through a public endpoint.
        "groq_error_present": bool(groq_last_error),

        "rag": "available",

        "agent": "available",

        "investigation_cache": "available",

        "google_sheets": (
            "configured"
            if GOOGLE_SPREADSHEET_ID
            and GOOGLE_SERVICE_ACCOUNT_JSON
            else "not_configured"
        ),

        "incident_count": len(
            rag_investigation_reports
        )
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
        return opsbridge_agent(request.question)

    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail=str(exc)
        )


# =========================================================
# 17. AGENT INVESTIGATION API
# =========================================================

@app.post("/agent/investigate/{exception_id}")
def investigate_incident(exception_id: str):

    try:

        return investigate_incident_agent(
            exception_id
        )

    except ValueError as exc:

        raise HTTPException(
            status_code=404,
            detail=str(exc)
        )

    except Exception as exc:

        raise HTTPException(
            status_code=500,
            detail=f"Agent investigation failed: {str(exc)}"
        )


# =========================================================
# 18. DATASET API ROUTES
# =========================================================

@app.post("/datasets/upload")
async def upload_dataset(
    dataset_type: str = Form(...),
    file: UploadFile = File(...)
):

    content = await file.read(
        MAX_UPLOAD_SIZE + 1
    )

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


# =========================================================
# 19. GOOGLE SHEETS INTEGRATION
# =========================================================

@app.post("/datasets/google-sheets/sync")
def sync_google_sheets():

    if (
        not GOOGLE_SPREADSHEET_ID
        or not GOOGLE_SERVICE_ACCOUNT_JSON
    ):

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

            worksheet = spreadsheet.worksheet(
                tab_name
            )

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


# =========================================================
# 20. APPLICATION STARTUP
# =========================================================

@app.on_event("startup")
def startup_event():

    init_db()

    print("------------------------------------")
    print("OpsBridge AI API started")
    print("Version:", APP_VERSION)

    print(
        "Groq:",
        "Connected" if groq_available else "Fallback mode"
    )

    print("RAG: Available")
    print("Incident Agent: Available")
    print("Investigation Cache: Available")

    print(
        "Google Sheets:",
        "Configured"
        if GOOGLE_SPREADSHEET_ID
        and GOOGLE_SERVICE_ACCOUNT_JSON
        else "Not configured"
    )

    print("Operations Engine: Routers loaded")
    print("Database:", DB_PATH)

    print("------------------------------------")
