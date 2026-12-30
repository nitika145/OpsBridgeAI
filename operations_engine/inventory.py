
import sqlite3
import os
import uuid
from pathlib import Path
from datetime import datetime, timezone

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field


# ==========================================
# OPSBRIDGE AI — MULTI-WAREHOUSE INVENTORY
# ==========================================

DB_PATH = os.getenv(
    "OPSBRIDGE_DB_PATH",
    str(Path(__file__).resolve().parents[1] / "opsbridge_data.db")
)

router = APIRouter(
    prefix="/operations/inventory",
    tags=["Operations Engine - Inventory"]
)


def get_connection():
    conn = sqlite3.connect(DB_PATH, timeout=30)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    return conn


def initialize_inventory_database():
    with get_connection() as conn:
        conn.execute("""
            CREATE TABLE IF NOT EXISTS warehouses (
                warehouse_id TEXT PRIMARY KEY,
                warehouse_name TEXT NOT NULL,
                city TEXT NOT NULL,
                active INTEGER DEFAULT 1,
                created_at TEXT NOT NULL
            )
        """)

        conn.execute("""
            CREATE TABLE IF NOT EXISTS warehouse_inventory (
                id TEXT PRIMARY KEY,
                warehouse_id TEXT NOT NULL,
                product_id TEXT NOT NULL,
                available_quantity INTEGER NOT NULL DEFAULT 0,
                reserved_quantity INTEGER NOT NULL DEFAULT 0,
                updated_at TEXT NOT NULL,
                UNIQUE(warehouse_id, product_id),
                FOREIGN KEY(warehouse_id)
                    REFERENCES warehouses(warehouse_id)
            )
        """)

        conn.execute("""
            CREATE TABLE IF NOT EXISTS inventory_movements (
                movement_id TEXT PRIMARY KEY,
                warehouse_id TEXT NOT NULL,
                product_id TEXT NOT NULL,
                movement_type TEXT NOT NULL,
                quantity INTEGER NOT NULL,
                reference_id TEXT,
                description TEXT,
                created_at TEXT NOT NULL,
                FOREIGN KEY(warehouse_id)
                    REFERENCES warehouses(warehouse_id)
            )
        """)

        # Demo warehouses are clearly identified as simulated.
        demo_warehouses = [
            ("WH-CHD", "Chandigarh Demo Warehouse", "Chandigarh"),
            ("WH-GGN", "Gurugram Demo Warehouse", "Gurugram"),
            ("WH-DEL", "Delhi Demo Warehouse", "Delhi")
        ]

        for warehouse_id, name, city in demo_warehouses:
            conn.execute("""
                INSERT OR IGNORE INTO warehouses
                (warehouse_id, warehouse_name, city, created_at)
                VALUES (?, ?, ?, ?)
            """, (
                warehouse_id,
                name,
                city,
                datetime.now(timezone.utc).isoformat()
            ))

        demo_stock = [
            ("WH-CHD", "SKU-1001", 50),
            ("WH-CHD", "SKU-1002", 20),
            ("WH-CHD", "SKU-1003", 10),
            ("WH-GGN", "SKU-1001", 30),
            ("WH-GGN", "SKU-1002", 40),
            ("WH-GGN", "SKU-1003", 0),
            ("WH-DEL", "SKU-1001", 25),
            ("WH-DEL", "SKU-1002", 15),
            ("WH-DEL", "SKU-1003", 35)
        ]

        for warehouse_id, product_id, quantity in demo_stock:
            conn.execute("""
                INSERT OR IGNORE INTO warehouse_inventory
                (id, warehouse_id, product_id,
                 available_quantity, reserved_quantity, updated_at)
                VALUES (?, ?, ?, ?, 0, ?)
            """, (
                str(uuid.uuid4()),
                warehouse_id,
                product_id,
                quantity,
                datetime.now(timezone.utc).isoformat()
            ))


initialize_inventory_database()


# ==========================================
# REQUEST MODELS
# ==========================================

class StockUpdateRequest(BaseModel):
    warehouse_id: str
    product_id: str
    quantity: int = Field(gt=0)
    description: str = "Manual stock addition"


class StockReservationRequest(BaseModel):
    warehouse_id: str
    product_id: str
    quantity: int = Field(gt=0)
    reference_id: str


# ==========================================
# WAREHOUSE APIs
# ==========================================

@router.get("/warehouses")
def get_warehouses():
    with get_connection() as conn:
        rows = conn.execute("""
            SELECT * FROM warehouses
            ORDER BY city
        """).fetchall()

    return {
        "environment": "SIMULATED",
        "warehouses": [dict(row) for row in rows]
    }


# ==========================================
# INVENTORY APIs
# ==========================================

@router.get("/stock")
def get_all_stock():
    with get_connection() as conn:
        rows = conn.execute("""
            SELECT
                w.warehouse_id,
                w.warehouse_name,
                w.city,
                i.product_id,
                i.available_quantity,
                i.reserved_quantity,
                (i.available_quantity - i.reserved_quantity)
                    AS sellable_quantity,
                i.updated_at
            FROM warehouse_inventory i
            JOIN warehouses w
                ON w.warehouse_id = i.warehouse_id
            ORDER BY w.city, i.product_id
        """).fetchall()

    return {
        "environment": "SIMULATED",
        "stock": [dict(row) for row in rows]
    }


@router.get("/stock/{product_id}")
def get_product_stock(product_id: str):
    with get_connection() as conn:
        rows = conn.execute("""
            SELECT
                w.warehouse_id,
                w.warehouse_name,
                w.city,
                i.product_id,
                i.available_quantity,
                i.reserved_quantity,
                (i.available_quantity - i.reserved_quantity)
                    AS sellable_quantity
            FROM warehouse_inventory i
            JOIN warehouses w
                ON w.warehouse_id = i.warehouse_id
            WHERE i.product_id = ?
            ORDER BY sellable_quantity DESC
        """, (product_id,)).fetchall()

    return {
        "product_id": product_id,
        "environment": "SIMULATED",
        "warehouses": [dict(row) for row in rows]
    }


# ==========================================
# ADD STOCK
# ==========================================

@router.post("/stock/add")
def add_stock(request: StockUpdateRequest):
    with get_connection() as conn:
        warehouse = conn.execute("""
            SELECT warehouse_id FROM warehouses
            WHERE warehouse_id = ? AND active = 1
        """, (request.warehouse_id,)).fetchone()

        if not warehouse:
            raise HTTPException(404, "Active warehouse not found")

        conn.execute("BEGIN IMMEDIATE")

        existing = conn.execute("""
            SELECT id FROM warehouse_inventory
            WHERE warehouse_id = ? AND product_id = ?
        """, (request.warehouse_id, request.product_id)).fetchone()

        now = datetime.now(timezone.utc).isoformat()

        if existing:
            conn.execute("""
                UPDATE warehouse_inventory
                SET available_quantity = available_quantity + ?,
                    updated_at = ?
                WHERE warehouse_id = ? AND product_id = ?
            """, (
                request.quantity, now,
                request.warehouse_id, request.product_id
            ))
        else:
            conn.execute("""
                INSERT INTO warehouse_inventory
                (id, warehouse_id, product_id,
                 available_quantity, reserved_quantity, updated_at)
                VALUES (?, ?, ?, ?, 0, ?)
            """, (
                str(uuid.uuid4()),
                request.warehouse_id,
                request.product_id,
                request.quantity,
                now
            ))

        conn.execute("""
            INSERT INTO inventory_movements
            (movement_id, warehouse_id, product_id,
             movement_type, quantity, description, created_at)
            VALUES (?, ?, ?, 'STOCK_ADDED', ?, ?, ?)
        """, (
            str(uuid.uuid4()),
            request.warehouse_id,
            request.product_id,
            request.quantity,
            request.description,
            now
        ))

    return {
        "status": "success",
        "message": "Stock added",
        "environment": "SIMULATED",
        "quantity_added": request.quantity
    }


# ==========================================
# RESERVE STOCK
# ==========================================

@router.post("/stock/reserve")
def reserve_stock(request: StockReservationRequest):
    with get_connection() as conn:
        conn.execute("BEGIN IMMEDIATE")

        stock = conn.execute("""
            SELECT available_quantity, reserved_quantity
            FROM warehouse_inventory
            WHERE warehouse_id = ? AND product_id = ?
        """, (
            request.warehouse_id,
            request.product_id
        )).fetchone()

        if not stock:
            raise HTTPException(404, "Product stock not found")

        sellable = (
            stock["available_quantity"] -
            stock["reserved_quantity"]
        )

        if sellable < request.quantity:
            raise HTTPException(
                409,
                f"Insufficient stock. Sellable quantity: {sellable}"
            )

        now = datetime.now(timezone.utc).isoformat()

        conn.execute("""
            UPDATE warehouse_inventory
            SET reserved_quantity = reserved_quantity + ?,
                updated_at = ?
            WHERE warehouse_id = ? AND product_id = ?
        """, (
            request.quantity,
            now,
            request.warehouse_id,
            request.product_id
        ))

        conn.execute("""
            INSERT INTO inventory_movements
            (movement_id, warehouse_id, product_id,
             movement_type, quantity, reference_id,
             description, created_at)
            VALUES (?, ?, ?, 'STOCK_RESERVED', ?, ?, ?, ?)
        """, (
            str(uuid.uuid4()),
            request.warehouse_id,
            request.product_id,
            request.quantity,
            request.reference_id,
            "Stock reserved for order",
            now
        ))

    return {
        "status": "success",
        "environment": "SIMULATED",
        "reserved_quantity": request.quantity,
        "reference_id": request.reference_id
    }


# ==========================================
# INVENTORY MOVEMENT HISTORY
# ==========================================

@router.get("/movements")
def get_inventory_movements(limit: int = 100):
    limit = max(1, min(limit, 500))

    with get_connection() as conn:
        rows = conn.execute("""
            SELECT
                m.*,
                w.warehouse_name,
                w.city
            FROM inventory_movements m
            JOIN warehouses w
                ON w.warehouse_id = m.warehouse_id
            ORDER BY m.created_at DESC
            LIMIT ?
        """, (limit,)).fetchall()

    return {
        "environment": "SIMULATED",
        "movements": [dict(row) for row in rows]
    }
