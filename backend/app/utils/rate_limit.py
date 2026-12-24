"""Lightweight in-memory sliding-window rate limiter per client key."""

import time
from collections import defaultdict, deque
from threading import Lock
from typing import Deque, Dict


class SlidingWindowRateLimiter:
    """Thread-safe in-memory per-IP rate limiter.

    # ponytail: in-memory single-process limiter; swap to Redis for multi-worker production.
    """

    def __init__(self, max_requests: int = 45, window_seconds: int = 60) -> None:
        self.max_requests = max_requests
        self.window_seconds = window_seconds
        self._buckets: Dict[str, Deque[float]] = defaultdict(deque)
        self._lock = Lock()

    def allow(self, key: str) -> bool:
        now = time.monotonic()
        cutoff = now - self.window_seconds
        with self._lock:
            bucket = self._buckets[key]
            while bucket and bucket[0] < cutoff:
                bucket.popleft()
            if len(bucket) >= self.max_requests:
                return False
            bucket.append(now)
            # Occasional cleanup of idle keys
            if len(self._buckets) > 500:
                stale_keys = [k for k, v in self._buckets.items() if not v or v[-1] < cutoff]
                for k in stale_keys:
                    self._buckets.pop(k, None)
            return True
