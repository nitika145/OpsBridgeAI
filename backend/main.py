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
