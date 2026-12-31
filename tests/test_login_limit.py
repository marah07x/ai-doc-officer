from concurrent.futures import ThreadPoolExecutor

import pytest

import login_limit
from conftest import PASSWORD


@pytest.fixture(autouse=True)
def clock(monkeypatch):
    """A clean limiter and a clock the test can move."""
    time = [1000.0]
    monkeypatch.setattr(login_limit, "clock", lambda: time[0])
    login_limit.reset()
    yield time
    login_limit.reset()


def attempt(client, username="sami", password="wrong"):
    return client.post("/login", json={"username": username, "password": password})


def fail(client, times, username="sami"):
    return [attempt(client, username).status_code for _ in range(times)]


def test_blocked_after_five_failures_even_with_the_right_password(client, db):
    assert fail(client, 5) == [401] * 5
    reply = attempt(client, password=PASSWORD)
    assert reply.status_code == 429 and reply.headers["Retry-After"] == "300"
    assert db.execute("SELECT count(*) FROM audit_log WHERE action = 'login_blocked'").fetchone()[0] == 1


def test_block_ends_and_refused_tries_do_not_extend_it(client, clock):
    fail(client, 5)
    clock[0] += 299
    assert attempt(client, password=PASSWORD).status_code == 429
    clock[0] += 1
    assert attempt(client, password=PASSWORD).status_code == 200


def test_success_starts_the_count_again(client):
    fail(client, 4)
    assert attempt(client, password=PASSWORD).status_code == 200
    assert fail(client, 5) == [401] * 5


def test_other_users_are_not_blocked(client):
    fail(client, 5)
    assert attempt(client, "mona", PASSWORD).status_code == 200


def test_unknown_usernames_are_answered_the_same_way(client):
    assert fail(client, 6, "nobody") == fail(client, 6, "sami")


def test_parallel_guesses_cannot_pass_the_limit():
    with ThreadPoolExecutor(20) as pool:
        allowed = list(pool.map(lambda _: login_limit.start_attempt("sami") == 0, range(100)))
    assert sum(allowed) == login_limit.MAX_ATTEMPTS
