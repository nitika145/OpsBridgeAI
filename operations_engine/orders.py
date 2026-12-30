
"""
OpsBridge AI - Order Management Module
Initial version: 1.0
"""

import os
import json
import sqlite3
import uuid

from datetime import datetime, timezone
from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel, Field


router = APIRouter(prefix="/operations/orders", tags=["Operations - Orders"])

DB_PATH = os.getenv(
    "OPSBRIDGE_DB_PATH",
    "opsbridge_operations.db"
)


# ------------------------------------------
# DATABASE
# ------------------------------------------

def get_connection():
    connection = sqlite3.connect(DB_PATH)
    connection.row_factory = sqlite3.Row
    return connection


def initialize_orders_database():
    with get_connection() as connection:
        connection.execute("""
            CREATE TABLE IF NOT EXISTS operational_orders (
                order_id TEXT PRIMARY KEY,
                customer_ref TEXT,
                items TEXT NOT NULL,
                total_quantity INTEGER NOT NULL,
                total_amount REAL NOT NULL,
                status TEXT NOT NULL,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            )
        """)


initialize_orders_database()


# ------------------------------------------
# REQUEST SCHEMAS
# ------------------------------------------

class OrderItem(BaseModel):
    product_id: str = Field(min_length=1, max_length=100)
    quantity: int = Field(gt=0, le=100000)
    unit_price: float = Field(ge=0)


class CreateOrderRequest(BaseModel):
    customer_ref: str = Field(default="WALK-IN", max_length=100)
    items: list[OrderItem] = Field(min_length=1, max_length=100)


# ------------------------------------------
# ORDER CREATION
# ------------------------------------------

@router.post("/")
def create_order(request: CreateOrderRequest):

    now = datetime.now(timezone.utc).isoformat()

    order_id = (
        "ORD-"
        + datetime.now(timezone.utc).strftime("%Y%m%d")
        + "-"
        + uuid.uuid4().hex[:6].upper()
    )

    total_quantity = sum(
        item.quantity for item in request.items
    )

    total_amount = round(
        sum(
            item.quantity * item.unit_price
            for item in request.items
        ),
        2
    )

    items_json = json.dumps([
        item.dict() for item in request.items
    ])

    with get_connection() as connection:

        connection.execute("""
            INSERT INTO operational_orders (
                order_id,
                customer_ref,
                items,
                total_quantity,
                total_amount,
                status,
                created_at,
                updated_at
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        """, (
            order_id,
            request.customer_ref,
            items_json,
            total_quantity,
            total_amount,
            "CREATED",
            now,
            now
        ))

    return {
        "success": True,
        "message": "Order created successfully",
        "order": {
            "order_id": order_id,
            "customer_ref": request.customer_ref,
            "items": json.loads(items_json),
            "total_quantity": total_quantity,
            "total_amount": total_amount,
            "status": "CREATED",
            "created_at": now
        }
    }


# ------------------------------------------
# LIST ORDERS
# ------------------------------------------

@router.get("/")
def get_orders(
    limit: int = Query(default=50, ge=1, le=500),
    status: str | None = None
):

    with get_connection() as connection:

        if status:
            records = connection.execute("""
                SELECT * FROM operational_orders
                WHERE status = ?
                ORDER BY created_at DESC
                LIMIT ?
            """, (status.upper(), limit)).fetchall()

        else:
            records = connection.execute("""
                SELECT * FROM operational_orders
                ORDER BY created_at DESC
                LIMIT ?
            """, (limit,)).fetchall()

    return {
        "success": True,
        "count": len(records),
        "orders": [
            {
                **dict(record),
                "items": json.loads(record["items"])
            }
            for record in records
        ]
    }


# ------------------------------------------
# GET SINGLE ORDER
# ------------------------------------------

@router.get("/{order_id}")
def get_order(order_id: str):

    with get_connection() as connection:

        record = connection.execute("""
            SELECT * FROM operational_orders
            WHERE order_id = ?
        """, (order_id,)).fetchone()

    if not record:
        raise HTTPException(
            status_code=404,
            detail="Order not found"
        )

    order = dict(record)
    order["items"] = json.loads(order["items"])

    return {
        "success": True,
        "order": order
    }


# ------------------------------------------
# UPDATE ORDER STATUS
# ------------------------------------------

@router.patch("/{order_id}/status")
def update_order_status(
    order_id: str,
    new_status: str
):

    allowed_statuses = {
        "CREATED",
        "CONFIRMED",
        "CANCELLED"
    }

    new_status = new_status.upper()

    if new_status not in allowed_statuses:
        raise HTTPException(
            status_code=400,
            detail=f"Allowed statuses: {sorted(allowed_statuses)}"
        )

    now = datetime.now(timezone.utc).isoformat()

    with get_connection() as connection:

        record = connection.execute("""
            SELECT status FROM operational_orders
            WHERE order_id = ?
        """, (order_id,)).fetchone()

        if not record:
            raise HTTPException(
                status_code=404,
                detail="Order not found"
            )

        if record["status"] in {"CANCELLED", "CONFIRMED"}:
            raise HTTPException(
                status_code=409,
                detail="Order cannot be changed from its current status"
            )

        connection.execute("""
            UPDATE operational_orders
            SET status = ?, updated_at = ?
            WHERE order_id = ?
        """, (new_status, now, order_id))

    return {
        "success": True,
        "order_id": order_id,
        "status": new_status,
        "updated_at": now
    }
