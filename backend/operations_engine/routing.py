import json
import uuid
import gspread
import sqlite3
import os
from pathlib import Path
from datetime import datetime, timezone

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field


# ==========================================
# OPSBRIDGE AI — INTELLIGENT ROUTING ENGINE
# ==========================================

DB_PATH = os.getenv(
    "OPSBRIDGE_DB_PATH",
    str(Path(__file__).resolve().parents[1] / "opsbridge_data.db")
)

router = APIRouter(
    prefix="/operations/routing",
    tags=["Operations Engine - Intelligent Routing"]
)

# Simulated delivery estimates in hours.
# Replace later with real carrier / logistics APIs.
WAREHOUSE_DELIVERY_HOURS = {
    "WH-CHD": 3,
    "WH-GGN": 5,
    "WH-DEL": 7
}


def get_connection():
    conn = sqlite3.connect(DB_PATH, timeout=30)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    return conn


class RoutingRequest(BaseModel):
    product_id: str
    quantity: int = Field(gt=0)
    destination_city: str = "Chandigarh"
    max_delivery_hours: int = Field(default=24, gt=0)


def get_warehouse_options(product_id, quantity, max_delivery_hours):
    with get_connection() as conn:
        rows = conn.execute("""
            SELECT
                w.warehouse_id,
                w.warehouse_name,
                w.city,
                i.available_quantity,
                i.reserved_quantity,
                (i.available_quantity - i.reserved_quantity)
                    AS sellable_quantity
            FROM warehouse_inventory i
            JOIN warehouses w
                ON w.warehouse_id = i.warehouse_id
            WHERE i.product_id = ?
              AND w.active = 1
            ORDER BY sellable_quantity DESC
        """, (product_id,)).fetchall()

    options = []

    for row in rows:
        warehouse_id = row["warehouse_id"]
        delivery_hours = WAREHOUSE_DELIVERY_HOURS.get(
            warehouse_id, 24
        )

        available = row["sellable_quantity"]
        can_fulfil = available >= quantity
        meets_sla = delivery_hours <= max_delivery_hours

        options.append({
            "warehouse_id": warehouse_id,
            "warehouse_name": row["warehouse_name"],
            "city": row["city"],
            "sellable_quantity": available,
            "required_quantity": quantity,
            "delivery_hours": delivery_hours,
            "can_fulfil_entire_order": can_fulfil,
            "meets_sla": meets_sla,
            "eligible": can_fulfil and meets_sla
        })

    return options


def build_split_recommendation(options, quantity, max_delivery_hours):
    eligible = [
        option for option in options
        if option["meets_sla"] and option["sellable_quantity"] > 0
    ]

    # Prioritise faster warehouses, then larger stock.
    eligible.sort(
        key=lambda item: (
            item["delivery_hours"],
            -item["sellable_quantity"]
        )
    )

    remaining = quantity
    allocations = []

    for warehouse in eligible:
        if remaining <= 0:
            break

        allocation = min(
            remaining,
            warehouse["sellable_quantity"]
        )

        allocations.append({
            "warehouse_id": warehouse["warehouse_id"],
            "warehouse_name": warehouse["warehouse_name"],
            "city": warehouse["city"],
            "allocated_quantity": allocation,
            "delivery_hours": warehouse["delivery_hours"]
        })

        remaining -= allocation

    return {
        "can_fulfil": remaining == 0,
        "remaining_quantity": remaining,
        "allocations": allocations,
        "split_required": len(allocations) > 1
    }


@router.post("/recommend")
def recommend_warehouse(request: RoutingRequest):
    options = get_warehouse_options(
        request.product_id,
        request.quantity,
        request.max_delivery_hours
    )

    if not options:
        raise HTTPException(
            status_code=404,
            detail="Product not found in any active warehouse"
        )

    # Prefer a single warehouse that can meet the full order.
    single_warehouse = [
        option for option in options if option["eligible"]
    ]

    if single_warehouse:
        selected = min(
            single_warehouse,
            key=lambda item: (
                item["delivery_hours"],
                -item["sellable_quantity"]
            )
        )

        return {
            "status": "RECOMMENDATION_AVAILABLE",
            "environment": "SIMULATED",
            "product_id": request.product_id,
            "required_quantity": request.quantity,
            "destination_city": request.destination_city,
            "max_delivery_hours": request.max_delivery_hours,
            "decision": "SINGLE_WAREHOUSE",
            "recommended_warehouse": selected,
            "allocations": [{
                "warehouse_id": selected["warehouse_id"],
                "warehouse_name": selected["warehouse_name"],
                "city": selected["city"],
                "allocated_quantity": request.quantity,
                "delivery_hours": selected["delivery_hours"]
            }],
            "warehouse_options": options,
            "execution_status": "NOT_EXECUTED"
        }

    # If no single warehouse can fulfil, try split fulfilment.
    split = build_split_recommendation(
        options,
        request.quantity,
        request.max_delivery_hours
    )

    if split["can_fulfil"]:
        return {
            "status": "RECOMMENDATION_AVAILABLE",
            "environment": "SIMULATED",
            "product_id": request.product_id,
            "required_quantity": request.quantity,
            "destination_city": request.destination_city,
            "max_delivery_hours": request.max_delivery_hours,
            "decision": "SPLIT_FULFILMENT",
            "recommended_warehouse": None,
            "allocations": split["allocations"],
            "split_required": split["split_required"],
            "warehouse_options": options,
            "execution_status": "NOT_EXECUTED"
        }

    return {
        "status": "NO_FULFILMENT_OPTION",
        "environment": "SIMULATED",
        "product_id": request.product_id,
        "required_quantity": request.quantity,
        "destination_city": request.destination_city,
        "max_delivery_hours": request.max_delivery_hours,
        "decision": "MANUAL_REVIEW_REQUIRED",
        "recommended_warehouse": None,
        "allocations": split["allocations"],
        "unfulfilled_quantity": split["remaining_quantity"],
        "warehouse_options": options,
        "execution_status": "NOT_EXECUTED"
    }


@router.get("/delivery-estimates")
def get_delivery_estimates():
    return {
        "environment": "SIMULATED",
        "estimates": [
            {
                "warehouse_id": warehouse_id,
                "estimated_delivery_hours": hours
            }
            for warehouse_id, hours
            in WAREHOUSE_DELIVERY_HOURS.items()
        ]
    }
