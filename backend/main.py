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
