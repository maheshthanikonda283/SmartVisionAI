"""
Webhook Alert Dispatcher
Dispatches security breach incidents to external webhook endpoints (Discord, Slack, or generic HTTP POST)
asynchronously in a background worker thread.
"""
import json
import logging
import threading
import urllib.request
import urllib.error
from typing import Optional, Dict, Any

logger = logging.getLogger("webhook_dispatcher")

def _send_payload_worker(url: str, payload: Dict[str, Any]):
    try:
        data = json.dumps(payload).encode("utf-8")
        req = urllib.request.Request(
            url,
            data=data,
            headers={
                "Content-Type": "application/json",
                "User-Agent": "SmartVisionAI-IncidentNotifier/1.0"
            },
            method="POST"
        )
        with urllib.request.urlopen(req, timeout=5) as res:
            logger.info(f"Webhook alert successfully dispatched to {url} (HTTP {res.status})")
    except Exception as e:
        logger.warning(f"Webhook dispatch failed to {url}: {e}")

def dispatch_webhook_alert(
    webhook_url: Optional[str],
    event_id: str,
    event_type: str,
    severity: str,
    description: str,
    camera_id: str,
    confidence: float,
    object_class: Optional[str] = None,
    object_id: Optional[int] = None,
    snapshot_path: Optional[str] = None
):
    if not webhook_url or not webhook_url.startswith("http"):
        return

    # Payload structured with generic, Discord, and Slack compatibility
    severity_color = 15548997 if severity == "critical" else 15105570 # Red vs Amber
    payload = {
        # Generic webhook format
        "source": "Smart Vision AI Platform",
        "event_id": event_id,
        "event_type": event_type,
        "severity": severity,
        "camera_id": camera_id,
        "description": description,
        "confidence": round(confidence, 3),
        "target": f"{object_class or 'Object'} #{object_id or 'N/A'}",
        "snapshot_path": snapshot_path,

        # Discord webhook compatibility (embed format)
        "content": f":rotating_light: **[SECURITY ALERT]** {description}",
        "embeds": [
            {
                "title": f"Incident Report: {event_type.replace('_', ' ').upper()}",
                "description": description,
                "color": severity_color,
                "fields": [
                    {"name": "Camera", "value": camera_id, "inline": True},
                    {"name": "Severity", "value": severity.upper(), "inline": True},
                    {"name": "Confidence", "value": f"{round(confidence * 100)}%", "inline": True},
                    {"name": "Target", "value": f"{object_class or 'Object'} #{object_id or 'N/A'}", "inline": True},
                    {"name": "Event ID", "value": event_id, "inline": True}
                ],
                "footer": {"text": "Smart Vision AI — Autonomous Threat Detection"}
            }
        ]
    }

    # Dispatch in background daemon thread
    thread = threading.Thread(target=_send_payload_worker, args=(webhook_url, payload), daemon=True)
    thread.start()
