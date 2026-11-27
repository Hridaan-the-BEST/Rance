#!/usr/bin/env python3
"""
Rance Polyglot Engine — Python 3 Mastery & Streak Calculator
Executes directly via Python 3 on the Rance server.
"""
import json
import sys


def compute_mastery_projection(scores, weekly_hours):
    if not scores:
        return {"average": 0, "projected_90d": 65, "grade": "Starter"}
    avg = round(sum(scores) / len(scores), 1)
    boost = min(22.0, weekly_hours * 1.15)
    projected = min(98, round(avg + boost))
    grade = (
        "Verified" if projected >= 88
        else "Strong" if projected >= 78
        else "Good" if projected >= 68
        else "Starter"
    )
    return {"average": avg, "projected_90d": projected, "grade": grade}


if __name__ == "__main__":
    payload = json.loads(sys.argv[1]) if len(sys.argv) > 1 else {"scores": [78, 86, 91], "weekly_hours": 14}
    result = compute_mastery_projection(payload.get("scores", []), payload.get("weekly_hours", 12))
    print(json.dumps(result))
