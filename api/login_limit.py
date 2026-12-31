"""Stops password guessing: after MAX_ATTEMPTS failures, a username has to wait.

Kept in memory, which is enough for the single API process we run. A restart clears it.
"""
import math
import threading
import time

MAX_ATTEMPTS = 5
BLOCK_SECONDS = 5 * 60

clock = time.monotonic
_lock = threading.Lock()
_attempts = {}  # username -> (attempts so far, time of the latest one)


def start_attempt(username):
    """Returns 0 if the password may be checked, otherwise the seconds to wait.

    The attempt is counted here, before the check, so parallel guesses can't slip through.
    """
    with _lock:
        now = clock()
        for name, (_, last) in list(_attempts.items()):
            if now - last >= BLOCK_SECONDS:
                del _attempts[name]
        count, last = _attempts.get(username, (0, now))
        if count >= MAX_ATTEMPTS:
            return math.ceil(BLOCK_SECONDS - (now - last))  # refused tries don't extend the wait
        _attempts[username] = (count + 1, now)
        return 0


def succeeded(username):
    with _lock:
        _attempts.pop(username, None)


def reset():
    with _lock:
        _attempts.clear()
