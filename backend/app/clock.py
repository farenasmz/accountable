import os
from datetime import date


def today() -> date:
    """Today's date. ACCOUNTABLE_TODAY (YYYY-MM-DD) overrides it, for tests."""
    override = os.environ.get("ACCOUNTABLE_TODAY")
    return date.fromisoformat(override) if override else date.today()
