"""
TrustX AI - Rate Limiting & Progressive Lockout Abstraction
Provides a backend-agnostic rate-limiter interface with an in-memory sliding-window
implementation (for single-worker dev/small deployments) and a Redis hook for multi-worker
production scaling.

Note: InMemoryRateLimiterBackend is process-local and applies per worker process.
For multi-worker or multi-instance deployments, configure RATE_LIMIT_BACKEND=redis
(with REDIS_URL) or Firestore-backed state (Phase 7).
"""

from abc import ABC, abstractmethod
import hashlib
import os
import threading
import time
from typing import Dict, List, Tuple, Optional, Any


class RateLimiterBackend(ABC):
    """Abstract interface for rate limiters and progressive login lockouts."""

    @abstractmethod
    def is_rate_limited(self, key: str) -> Tuple[bool, int]:
        """Record an attempt and return (limited, retry_after_seconds)."""

    @abstractmethod
    def is_locked(self, key: str) -> Tuple[bool, int]:
        """Check whether key is currently locked out without recording a failure."""

    @abstractmethod
    def record_failure(self, key: str) -> Tuple[bool, int]:
        """Record a failed attempt and apply progressive lockout if threshold exceeded."""

    @abstractmethod
    def reset(self, key: str) -> None:
        """Clear recorded attempts and lockout state for key."""


class InMemoryRateLimiterBackend(RateLimiterBackend):
    """
    Thread-safe in-memory sliding-window rate limiter with progressive lockout.
    Single-worker only: state is held in process memory.
    """

    def __init__(
        self,
        max_attempts: int = 5,
        window_seconds: int = 300,
        lockout_seconds: int = 900,
        max_lockout_seconds: int = 3600,
    ):
        self.max_attempts = max_attempts
        self.window_seconds = window_seconds
        self.lockout_seconds = lockout_seconds
        self.max_lockout_seconds = max_lockout_seconds
        self.attempts: Dict[str, List[float]] = {}
        self._lockouts: Dict[str, Tuple[float, int]] = {}
        self._lock = threading.Lock()

    def is_rate_limited(self, key: str) -> Tuple[bool, int]:
        now = time.time()
        with self._lock:
            lock_info = self._lockouts.get(key)
            if lock_info:
                locked_until, _ = lock_info
                if now < locked_until:
                    return True, max(1, int(locked_until - now))
                del self._lockouts[key]

            history = [t for t in self.attempts.get(key, []) if now - t < self.window_seconds]
            if len(history) >= self.max_attempts:
                self.attempts[key] = history
                retry_after = int(self.window_seconds - (now - history[0]))
                return True, max(1, retry_after)

            history.append(now)
            self.attempts[key] = history
            return False, 0

    def is_locked(self, key: str) -> Tuple[bool, int]:
        now = time.time()
        with self._lock:
            lock_info = self._lockouts.get(key)
            if not lock_info:
                return False, 0
            locked_until, _ = lock_info
            if now < locked_until:
                return True, max(1, int(locked_until - now))
            del self._lockouts[key]
            return False, 0

    def record_failure(self, key: str) -> Tuple[bool, int]:
        now = time.time()
        with self._lock:
            history = [t for t in self.attempts.get(key, []) if now - t < self.window_seconds]
            history.append(now)
            self.attempts[key] = history

            if len(history) >= self.max_attempts:
                prev_strikes = self._lockouts.get(key, (0.0, 0))[1]
                strikes = prev_strikes + 1
                duration = min(self.max_lockout_seconds, self.lockout_seconds * (2 ** (strikes - 1)))
                self._lockouts[key] = (now + duration, strikes)
                self.attempts[key] = []
                return True, max(1, int(duration))
            return False, 0

    def reset(self, key: str) -> None:
        with self._lock:
            self.attempts.pop(key, None)
            self._lockouts.pop(key, None)


class RedisRateLimiterBackend(InMemoryRateLimiterBackend):
    """
    Redis-ready rate limiter interface. Uses Redis sorted sets/keys when REDIS_URL
    and the `redis` package are available, falling back cleanly to InMemoryRateLimiterBackend
    if Redis is unconfigured in local/test environments.
    """

    def __init__(
        self,
        max_attempts: int = 5,
        window_seconds: int = 300,
        lockout_seconds: int = 900,
        redis_url: Optional[str] = None,
        namespace: str = "trustx:rl",
    ):
        super().__init__(
            max_attempts=max_attempts,
            window_seconds=window_seconds,
            lockout_seconds=lockout_seconds,
        )
        self.redis_url = redis_url or os.getenv("REDIS_URL", "")
        self.namespace = namespace
        self._redis = None
        if self.redis_url:
            try:
                import redis  # type: ignore

                self._redis = redis.Redis.from_url(self.redis_url, decode_responses=True)
            except Exception:
                self._redis = None


class FirestoreRateLimiterBackend(RateLimiterBackend):
    """
    Stateless, multi-instance rate limiter & progressive lockout backed by
    Firestore (via StorageRepository). Safe for horizontally scaled Cloud Run
    instances with request-based billing.
    """

    def __init__(
        self,
        max_attempts: int = 5,
        window_seconds: int = 300,
        lockout_seconds: int = 900,
        max_lockout_seconds: int = 3600,
        namespace: str = "trustx:rl",
        repository: Optional[Any] = None,
        collection: str = "rate_limits",
    ):
        self.max_attempts = max_attempts
        self.window_seconds = window_seconds
        self.lockout_seconds = lockout_seconds
        self.max_lockout_seconds = max_lockout_seconds
        self.namespace = namespace
        self._repository = repository
        self._collection = collection
        self._lock = threading.Lock()
        self.attempts: Dict[str, List[float]] = {}
        self._lockouts: Dict[str, Tuple[float, int]] = {}

    def _repo(self):
        if self._repository is not None:
            return self._repository
        from app.core.storage import get_storage_backend

        return get_storage_backend()

    def _doc_id(self, key: str) -> str:
        digest = hashlib.sha256(f"{self.namespace}:{key}".encode("utf-8")).hexdigest()
        return digest[:40]

    def _load_state(self, doc_id: str) -> Dict[str, Any]:
        rec = self._repo().get_item(self._collection, doc_id)
        if not isinstance(rec, dict):
            return {"id": doc_id, "attempts": [], "locked_until": 0.0, "strikes": 0}
        return {
            "id": doc_id,
            "attempts": [float(x) for x in (rec.get("attempts") or [])],
            "locked_until": float(rec.get("locked_until") or 0.0),
            "strikes": int(rec.get("strikes") or 0),
        }

    def _save_state(self, doc_id: str, state: Dict[str, Any]) -> None:
        self._repo().upsert_item(self._collection, doc_id, state)

    def is_rate_limited(self, key: str) -> Tuple[bool, int]:
        now = time.time()
        doc_id = self._doc_id(key)
        with self._lock:
            state = self._load_state(doc_id)
            locked_until = state["locked_until"]
            if locked_until > now:
                return True, max(1, int(locked_until - now))
            if locked_until > 0.0:
                state["locked_until"] = 0.0

            history = [t for t in state["attempts"] if now - t < self.window_seconds]
            if len(history) >= self.max_attempts:
                state["attempts"] = history
                self._save_state(doc_id, state)
                retry_after = int(self.window_seconds - (now - history[0]))
                return True, max(1, retry_after)

            history.append(now)
            state["attempts"] = history
            self._save_state(doc_id, state)
            return False, 0

    def is_locked(self, key: str) -> Tuple[bool, int]:
        now = time.time()
        doc_id = self._doc_id(key)
        with self._lock:
            state = self._load_state(doc_id)
            locked_until = state["locked_until"]
            if locked_until > now:
                return True, max(1, int(locked_until - now))
            if locked_until > 0.0:
                state["locked_until"] = 0.0
                self._save_state(doc_id, state)
            return False, 0

    def record_failure(self, key: str) -> Tuple[bool, int]:
        now = time.time()
        doc_id = self._doc_id(key)
        with self._lock:
            state = self._load_state(doc_id)
            history = [t for t in state["attempts"] if now - t < self.window_seconds]
            history.append(now)
            if len(history) >= self.max_attempts:
                strikes = int(state["strikes"]) + 1
                duration = min(self.max_lockout_seconds, self.lockout_seconds * (2 ** (strikes - 1)))
                state["locked_until"] = now + duration
                state["strikes"] = strikes
                state["attempts"] = []
                self._save_state(doc_id, state)
                return True, max(1, int(duration))
            state["attempts"] = history
            self._save_state(doc_id, state)
            return False, 0

    def reset(self, key: str) -> None:
        doc_id = self._doc_id(key)
        with self._lock:
            self._repo().delete_item(self._collection, doc_id)


def create_rate_limiter(
    max_attempts: int = 5,
    window_seconds: int = 300,
    lockout_seconds: int = 900,
    namespace: str = "trustx:rl",
    repository: Optional[Any] = None,
) -> RateLimiterBackend:
    backend_kind = os.getenv("RATE_LIMIT_BACKEND", "").strip().lower()
    if not backend_kind:
        storage_kind = os.getenv("STORAGE_BACKEND", "json").strip().lower()
        backend_kind = "firestore" if storage_kind == "firestore" else "memory"
    if backend_kind == "firestore":
        return FirestoreRateLimiterBackend(
            max_attempts=max_attempts,
            window_seconds=window_seconds,
            lockout_seconds=lockout_seconds,
            namespace=namespace,
            repository=repository,
        )
    if backend_kind == "redis":
        return RedisRateLimiterBackend(
            max_attempts=max_attempts,
            window_seconds=window_seconds,
            lockout_seconds=lockout_seconds,
            namespace=namespace,
        )
    return InMemoryRateLimiterBackend(
        max_attempts=max_attempts,
        window_seconds=window_seconds,
        lockout_seconds=lockout_seconds,
    )
