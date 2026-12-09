from datetime import date

STAGES = ["new", "qualified", "proposal", "negotiation", "won", "lost"]
OPEN_STAGES = ["new", "qualified", "proposal", "negotiation"]
STAGE_LABELS = {
    "new": "New",
    "qualified": "Qualified",
    "proposal": "Proposal",
    "negotiation": "Negotiation",
    "won": "Won",
    "lost": "Lost",
}
STAGE_PROBABILITY = {
    "new": 5,
    "qualified": 15,
    "proposal": 35,
    "negotiation": 70,
    "won": 100,
    "lost": 0,
}


def is_open(stage: str) -> bool:
    return stage in OPEN_STAGES


def is_late(stage: str, close_date: date | None, today: date) -> bool:
    return is_open(stage) and close_date is not None and close_date < today


def stage_change_text(old: str, new: str) -> str:
    return f"Moved from {STAGE_LABELS[old]} to {STAGE_LABELS[new]}"
