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

# ==========================================
# GOOGLE SHEETS INVENTORY SYNCHRONIZATION
# ==========================================

def get_google_sheets_client():
    credentials_json = os.getenv("GOOGLE_SERVICE_ACCOUNT_JSON")
    spreadsheet_id = os.getenv("GOOGLE_SPREADSHEET_ID")

    if not credentials_json or not spreadsheet_id:
        raise HTTPException(
            status_code=500,
            detail="Google Sheets credentials or spreadsheet ID not configured"
        )

    try:
        credentials = json.loads(credentials_json)
        client = gspread.service_account_from_dict(credentials)
        spreadsheet = client.open_by_key(spreadsheet_id)
        return spreadsheet
    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail=f"Google Sheets connection failed: {str(exc)}"
        )


@router.post("/sync-google-sheets")
def sync_inventory_from_google_sheets():

    spreadsheet = get_google_sheets_client()

    try:
        warehouse_rows = spreadsheet.worksheet(
            "Warehouses"
        ).get_all_records()

        inventory_rows = spreadsheet.worksheet(
            "WarehouseInventory"
        ).get_all_records()

    except Exception as exc:
        raise HTTPException(
            status_code=400,
            detail=f"Could not read Google Sheets tabs: {str(exc)}"
        )

    if not warehouse_rows:
        raise HTTPException(400, "Warehouses tab is empty")

    if not inventory_rows:
        raise HTTPException(400, "WarehouseInventory tab is empty")

    required_warehouse_columns = {
        "warehouse_id", "warehouse_name", "city", "active"
    }

    required_inventory_columns = {
        "warehouse_id", "product_id", "available_quantity"
    }

    if not required_warehouse_columns.issubset(
        set(warehouse_rows[0].keys())
    ):
        raise HTTPException(
            400,
            "Warehouses tab is missing required columns"
        )

    if not required_inventory_columns.issubset(
        set(inventory_rows[0].keys())
    ):
        raise HTTPException(
            400,
            "WarehouseInventory tab is missing required columns"
        )

    def parse_quantity(value):
        quantity = int(value)

        if quantity < 0:
            raise ValueError("Stock quantity cannot be negative")

        return quantity

    def parse_active(value):
        return str(value).strip().lower() in (
            "1", "true", "yes", "active"
        )

    # Validate all rows before changing the database.
    warehouses = []
    warehouse_ids = set()

    for row in warehouse_rows:
        warehouse_id = str(row["warehouse_id"]).strip()

        if not warehouse_id or warehouse_id in warehouse_ids:
            raise HTTPException(
                400,
                f"Missing or duplicate warehouse ID: {warehouse_id}"
            )

        warehouse_ids.add(warehouse_id)

        warehouses.append({
            "warehouse_id": warehouse_id,
            "warehouse_name": str(row["warehouse_name"]).strip(),
            "city": str(row["city"]).strip(),
            "active": int(parse_active(row["active"]))
        })

    inventory = []
    seen_products = set()

    try:
        for row in inventory_rows:
            warehouse_id = str(row["warehouse_id"]).strip()
            product_id = str(row["product_id"]).strip()

            if warehouse_id not in warehouse_ids:
                raise ValueError(
                    f"Unknown warehouse: {warehouse_id}"
                )

            if not product_id:
                raise ValueError("Product ID cannot be empty")

            key = (warehouse_id, product_id)

            if key in seen_products:
                raise ValueError(
                    f"Duplicate inventory row: {key}"
                )

            seen_products.add(key)

            inventory.append({
                "warehouse_id": warehouse_id,
                "product_id": product_id,
                "available_quantity": parse_quantity(
                    row["available_quantity"]
                )
            })

    except (ValueError, TypeError) as exc:
        raise HTTPException(400, str(exc))

    now = datetime.now(timezone.utc).isoformat()

    added = 0
    updated = 0
    unchanged = 0

    try:
        with get_connection() as conn:
            conn.execute("BEGIN IMMEDIATE")

            # Synchronize warehouse master records.
            for warehouse in warehouses:
                conn.execute("""
                    INSERT INTO warehouses (
                        warehouse_id,
                        warehouse_name,
                        city,
                        active,
                        created_at
                    )
                    VALUES (?, ?, ?, ?, ?)
                    ON CONFLICT(warehouse_id) DO UPDATE SET
                        warehouse_name = excluded.warehouse_name,
                        city = excluded.city,
                        active = excluded.active
                """, (
                    warehouse["warehouse_id"],
                    warehouse["warehouse_name"],
                    warehouse["city"],
                    warehouse["active"],
                    now
                ))

            # Synchronize physical stock.
            for item in inventory:
                existing = conn.execute("""
                    SELECT id, available_quantity, reserved_quantity
                    FROM warehouse_inventory
                    WHERE warehouse_id = ?
                      AND product_id = ?
                """, (
                    item["warehouse_id"],
                    item["product_id"]
                )).fetchone()

                new_quantity = item["available_quantity"]

                if existing:
                    old_quantity = existing["available_quantity"]
                    reserved_quantity = existing["reserved_quantity"]

                    if new_quantity < reserved_quantity:
                        raise ValueError(
                            f"Stock for {item['product_id']} at "
                            f"{item['warehouse_id']} cannot be reduced "
                            "below its reserved quantity"
                        )

                    if new_quantity == old_quantity:
                        unchanged += 1
                        continue

                    conn.execute("""
                        UPDATE warehouse_inventory
                        SET available_quantity = ?,
                            updated_at = ?
                        WHERE warehouse_id = ?
                          AND product_id = ?
                    """, (
                        new_quantity,
                        now,
                        item["warehouse_id"],
                        item["product_id"]
                    ))

                    movement_type = "STOCK_SYNC_UPDATED"
                    updated += 1

                else:
                    conn.execute("""
                        INSERT INTO warehouse_inventory (
                            id,
                            warehouse_id,
                            product_id,
                            available_quantity,
                            reserved_quantity,
                            updated_at
                        )
                        VALUES (?, ?, ?, ?, 0, ?)
                    """, (
                        str(uuid.uuid4()),
                        item["warehouse_id"],
                        item["product_id"],
                        new_quantity,
                        now
                    ))

                    old_quantity = 0
                    movement_type = "STOCK_SYNC_ADDED"
                    added += 1

                conn.execute("""
                    INSERT INTO inventory_movements (
                        movement_id,
                        warehouse_id,
                        product_id,
                        movement_type,
                        quantity,
                        description,
                        created_at
                    )
                    VALUES (?, ?, ?, ?, ?, ?, ?)
                """, (
                    str(uuid.uuid4()),
                    item["warehouse_id"],
                    item["product_id"],
                    movement_type,
                    new_quantity - old_quantity,
                    "Inventory synchronized from Google Sheets",
                    now
                ))

    except ValueError as exc:
        raise HTTPException(409, str(exc))

    except sqlite3.Error as exc:
        raise HTTPException(
            500,
            f"Inventory synchronization failed: {str(exc)}"
        )

    return {
        "status": "success",
        "environment": "SIMULATED",
        "source": "Google Sheets",
        "warehouses_synced": len(warehouses),
        "inventory_records_processed": len(inventory),
        "records_added": added,
        "records_updated": updated,
        "records_unchanged": unchanged,
        "reservations_preserved": True,
        "synced_at": now
    }
