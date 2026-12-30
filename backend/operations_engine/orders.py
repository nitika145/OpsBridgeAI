
"""
OpsBridge AI - Operations Engine
Order Management Service
Version 1.0
"""

import os
import json
import sqlite3
import uuid

from pathlib import Path
from datetime import datetime, timezone
from typing import Optional

from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel, Field


router = APIRouter(
    prefix="/operations/orders",
    tags=["Operations Engine - Orders"]
)

DB_PATH = os.getenv(
    "OPSBRIDGE_DB_PATH",
    str(Path(__file__).resolve().parents[1] / "opsbridge_data.db")
)


# ---------------------------------------------------------
# DATABASE
# ---------------------------------------------------------

def get_connection():
    connection = sqlite3.connect(DB_PATH, timeout=30)
    connection.row_factory = sqlite3.Row
    connection.execute("PRAGMA busy_timeout = 30000")
    return connection


def initialize_database():
    with get_connection() as conn:

        conn.execute("""
            CREATE TABLE IF NOT EXISTS operational_orders (
                order_id TEXT PRIMARY KEY,
                customer_ref TEXT NOT NULL,
                items_json TEXT NOT NULL,
                total_quantity INTEGER NOT NULL,
                total_amount REAL NOT NULL,
                status TEXT NOT NULL,
                source TEXT NOT NULL DEFAULT 'operations_api',
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            )
        """)

        conn.execute("""
            CREATE TABLE IF NOT EXISTS operational_order_events (
                event_id TEXT PRIMARY KEY,
                order_id TEXT NOT NULL,
                event_type TEXT NOT NULL,
                description TEXT,
                event_data TEXT,
                created_at TEXT NOT NULL,
                FOREIGN KEY(order_id)
                    REFERENCES operational_orders(order_id)
            )
        """)


initialize_database()


# ---------------------------------------------------------
# REQUEST MODELS
# ---------------------------------------------------------

class OrderItem(BaseModel):
    product_id: str = Field(min_length=1, max_length=100)
    quantity: int = Field(gt=0, le=100000)
    unit_price: float = Field(ge=0)


class CreateOrderRequest(BaseModel):
    customer_ref: str = Field(
        default="WALK-IN",
        min_length=1,
        max_length=100
    )
    items: list[OrderItem] = Field(
        min_length=1,
        max_length=100
    )


class UpdateOrderStatusRequest(BaseModel):
    status: str


# ---------------------------------------------------------
# EVENT LOGGING
# ---------------------------------------------------------

def record_event(conn, order_id, event_type, description, data=None):

    conn.execute("""
        INSERT INTO operational_order_events (
            event_id,
            order_id,
            event_type,
            description,
            event_data,
            created_at
        )
        VALUES (?, ?, ?, ?, ?, ?)
    """, (
        "EVT-" + uuid.uuid4().hex[:12].upper(),
        order_id,
        event_type,
        description,
        json.dumps(data or {}),
        datetime.now(timezone.utc).isoformat()
    ))


# ---------------------------------------------------------
# CREATE ORDER
# ---------------------------------------------------------

@router.post("/", status_code=201)
def create_order(request: CreateOrderRequest):

    now = datetime.now(timezone.utc).isoformat()

    order_id = (
        "ORD-"
        + datetime.now(timezone.utc).strftime("%Y%m%d")
        + "-"
        + uuid.uuid4().hex[:6].upper()
    )

    items = [
        item.model_dump()
        for item in request.items
    ]

    total_quantity = sum(
        item["quantity"] for item in items
    )

    total_amount = round(
        sum(
            item["quantity"] * item["unit_price"]
            for item in items
        ),
        2
    )

    try:
        with get_connection() as conn:

            conn.execute("""
                INSERT INTO operational_orders (
                    order_id,
                    customer_ref,
                    items_json,
                    total_quantity,
                    total_amount,
                    status,
                    source,
                    created_at,
                    updated_at
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            """, (
                order_id,
                request.customer_ref,
                json.dumps(items),
                total_quantity,
                total_amount,
                "CREATED",
                "operations_api",
                now,
                now
            ))

            record_event(
                conn,
                order_id,
                "ORDER_CREATED",
                "New operational order created.",
                {
                    "customer_ref": request.customer_ref,
                    "total_quantity": total_quantity,
                    "total_amount": total_amount
                }
            )

    except sqlite3.Error as exc:
        raise HTTPException(
            status_code=500,
            detail=f"Could not save order: {str(exc)}"
        )

    return {
        "success": True,
        "message": "Order created successfully.",
        "order": {
            "order_id": order_id,
            "customer_ref": request.customer_ref,
            "items": items,
            "total_quantity": total_quantity,
            "total_amount": total_amount,
            "status": "CREATED",
            "source": "operations_api",
            "created_at": now
        }
    }


# ---------------------------------------------------------
# LIST ORDERS
# ---------------------------------------------------------

@router.get("/")
def list_orders(
    limit: int = Query(default=50, ge=1, le=500),
    status: Optional[str] = None
):

    with get_connection() as conn:

        if status:
            rows = conn.execute("""
                SELECT * FROM operational_orders
                WHERE status = ?
                ORDER BY created_at DESC
                LIMIT ?
            """, (status.upper(), limit)).fetchall()

        else:
            rows = conn.execute("""
                SELECT * FROM operational_orders
                ORDER BY created_at DESC
                LIMIT ?
            """, (limit,)).fetchall()

    orders_list = []

    for row in rows:
        item = dict(row)
        item["items"] = json.loads(item.pop("items_json"))
        orders_list.append(item)

    return {
        "success": True,
        "count": len(orders_list),
        "orders": orders_list
    }


# ---------------------------------------------------------
# GET ORDER DETAILS
# ---------------------------------------------------------

@router.get("/{order_id}")
def get_order(order_id: str):

    with get_connection() as conn:

        row = conn.execute("""
            SELECT * FROM operational_orders
            WHERE order_id = ?
        """, (order_id,)).fetchone()

    if not row:
        raise HTTPException(
            status_code=404,
            detail="Order not found."
        )

    order = dict(row)
    order["items"] = json.loads(order.pop("items_json"))

    return {
        "success": True,
        "order": order
    }


# ---------------------------------------------------------
# ORDER EVENT HISTORY
# ---------------------------------------------------------

@router.get("/{order_id}/events")
def get_order_events(order_id: str):

    with get_connection() as conn:

        order = conn.execute("""
            SELECT order_id FROM operational_orders
            WHERE order_id = ?
        """, (order_id,)).fetchone()

        if not order:
            raise HTTPException(
                status_code=404,
                detail="Order not found."
            )

        rows = conn.execute("""
            SELECT *
            FROM operational_order_events
            WHERE order_id = ?
            ORDER BY created_at ASC
        """, (order_id,)).fetchall()

    events = []

    for row in rows:
        event = dict(row)
        event["event_data"] = json.loads(
            event["event_data"] or "{}"
        )
        events.append(event)

    return {
        "success": True,
        "order_id": order_id,
        "total_events": len(events),
        "events": events
    }


# ---------------------------------------------------------
# UPDATE ORDER STATUS
# ---------------------------------------------------------

@router.patch("/{order_id}/status")
def update_order_status(
    order_id: str,
    request: UpdateOrderStatusRequest
):

    new_status = request.status.strip().upper()

    allowed_transitions = {
        "CREATED": {"CONFIRMED", "CANCELLED"},
        "CONFIRMED": {"CANCELLED"},
        "CANCELLED": set()
    }

    if new_status not in {
        "CREATED", "CONFIRMED", "CANCELLED"
    }:
        raise HTTPException(
            status_code=400,
            detail="Invalid order status."
        )

    now = datetime.now(timezone.utc).isoformat()

    with get_connection() as conn:

        row = conn.execute("""
            SELECT status FROM operational_orders
            WHERE order_id = ?
        """, (order_id,)).fetchone()

        if not row:
            raise HTTPException(
                status_code=404,
                detail="Order not found."
            )

        current_status = row["status"]

        if new_status not in allowed_transitions.get(
            current_status, set()
        ):
            raise HTTPException(
                status_code=409,
                detail=(
                    f"Transition from {current_status} "
                    f"to {new_status} is not allowed."
                )
            )

        conn.execute("""
            UPDATE operational_orders
            SET status = ?, updated_at = ?
            WHERE order_id = ?
        """, (new_status, now, order_id))

        record_event(
            conn,
            order_id,
            "ORDER_STATUS_CHANGED",
            f"Order status changed from {current_status} to {new_status}.",
            {
                "previous_status": current_status,
                "new_status": new_status
            }
        )

    return {
        "success": True,
        "order_id": order_id,
        "previous_status": current_status,
        "status": new_status,
        "updated_at": now
    }


# ---------------------------------------------------------
# ORDER SUMMARY
# ---------------------------------------------------------

@router.get("/analytics/summary")
def order_summary():

    with get_connection() as conn:

        total = conn.execute("""
            SELECT COUNT(*) FROM operational_orders
        """).fetchone()[0]

        quantities = conn.execute("""
            SELECT COALESCE(SUM(total_quantity), 0)
            FROM operational_orders
        """).fetchone()[0]

        amounts = conn.execute("""
            SELECT COALESCE(SUM(total_amount), 0)
            FROM operational_orders
        """).fetchone()[0]

        status_rows = conn.execute("""
            SELECT status, COUNT(*) AS count
            FROM operational_orders
            GROUP BY status
        """).fetchall()

    return {
        "success": True,
        "total_orders": total,
        "total_quantity": quantities,
        "total_order_value": round(amounts, 2),
        "status_distribution": {
            row["status"]: row["count"]
            for row in status_rows
        }
    }
