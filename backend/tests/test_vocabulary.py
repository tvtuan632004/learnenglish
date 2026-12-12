"""Vocabulary: vocab.txt import, review schedule, grading, recommendations, sessions and weekly cycle."""

import hashlib
import json
import os
import sqlite3
import subprocess
import sys
from contextlib import closing
from datetime import UTC, datetime, timedelta

import pytest
from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient

from app import vocabulary
from app.backup import BackupManager
from app.config import BACKEND_DIR, get_settings
from app.content_import import import_demo
from app.main import app
from app.vocab_import import SOURCE, entry_id, import_vocab, parse_source
from app.vocabulary import Rules, accepted_english, apply_answer, build_items, grade, learning_status, matches_english

PASSWORD = "Strong passphrase 123!"


@pytest.fixture
def settings(tmp_path, monkeypatch):
    monkeypatch.setenv("EW_DATABASE_PATH", str(tmp_path / "ssd" / "vocab.sqlite3"))
    monkeypatch.setenv("EW_BACKUP_PATH", str(tmp_path / "hdd" / "backups"))
    get_settings.cache_clear()
    command.upgrade(Config(str(BACKEND_DIR / "alembic.ini")), "head")
    yield get_settings()
    get_settings.cache_clear()


def _rows(settings, sql):
    with closing(sqlite3.connect(settings.resolved_database_path())) as connection:
        return connection.execute(sql).fetchall()


def test_source_parse_counts_merges_and_keeps_separate_meanings():
    digest = hashlib.sha256(SOURCE.read_bytes()).hexdigest()
    parsed = parse_source(SOURCE)
    assert parsed["stats"] == {
        "source_rows": 4064, "table_headers": 33, "topics": 33, "entries": 3825, "memberships": 4059, "merged_rows": 239,
        "repeated_in_same_topic": 5, "entries_with_ipa_variants": 120, "words_with_several_meanings": 148, "distinct_words": 3671,
    }
    topics = list(parsed["topics"].values())
    assert topics[0] == {"id": "vt-employment", "english": "Employment", "vietnamese": "Công việc", "ordinal": 1}
    assert topics[-1]["id"] == "vt-housing-and-architecture" and topics[-1]["ordinal"] == 33
    contract = parsed["entries"][entry_id("Contract", "Hợp đồng")]
    assert contract["ipa"] == "/ˈkɑːn.trækt/" and contract["ipa_variants"] == ["/ˈkɒntrækt/"]
    assert {topic for topic, entry in parsed["memberships"] if entry == contract["id"]} == {"vt-employment", "vt-music"}
    performance = sorted(entry["vietnamese"] for entry in parsed["entries"].values() if entry["english"] == "Performance")
    assert performance == ["Biểu diễn", "Buổi biểu diễn", "Hiệu suất, thành tích", "Thành tích"]
    assert all(not entry["english"].startswith("Từ vựng") for entry in parsed["entries"].values())
    assert hashlib.sha256(SOURCE.read_bytes()).hexdigest() == digest


def test_import_is_backed_up_idempotent_and_preserves_existing_data(settings):
    import_demo(settings)
    preview = import_vocab(settings, preview=True)
    assert preview["new_entries"] == 3825 and preview["backup"] is None
    assert _rows(settings, "SELECT COUNT(*) FROM vocab_entries")[0][0] == 0
    first = import_vocab(settings)
    assert first["backup"].startswith("pre-import-") and BackupManager(settings).validate_backup(first["backup"]).kind == "pre-import"
    assert _rows(settings, "SELECT COUNT(*), COUNT(DISTINCT status), MIN(status) FROM vocab_entries")[0] == (3825, 1, "needs_review")
    assert _rows(settings, "SELECT COUNT(*) FROM vocab_memberships")[0][0] == 4059
    assert _rows(settings, "SELECT COUNT(*) FROM content_items WHERE status = 'demo'")[0][0] == 26

    with closing(sqlite3.connect(settings.resolved_database_path())) as connection:
        connection.execute("UPDATE vocab_entries SET details = json_set(details, '$.part_of_speech', 'noun') WHERE id = ?", (entry_id("Contract", "Hợp đồng"),))
        connection.commit()
    second = import_vocab(settings)
    assert second["backup"] is None and second["new_entries"] == second["updated_entries"] == second["changed_memberships"] == 0
    details = json.loads(_rows(settings, f"SELECT details FROM vocab_entries WHERE id = '{entry_id('Contract', 'Hợp đồng')}'")[0][0])
    assert details == {"ipa_variants": ["/ˈkɒntrækt/"], "part_of_speech": "noun"}
    assert _rows(settings, "PRAGMA foreign_key_check") == []


def test_migration_downgrade_and_upgrade_keep_other_content(settings):
    import_demo(settings)
    import_vocab(settings)
    config = Config(str(BACKEND_DIR / "alembic.ini"))
    command.downgrade(config, "0004_knowledge_package")
    assert not _rows(settings, "SELECT name FROM sqlite_master WHERE name LIKE 'vocab_%'")
    assert _rows(settings, "SELECT COUNT(*) FROM content_items")[0][0] == 26
    command.upgrade(config, "head")
    assert import_vocab(settings)["new_entries"] == 3825


def test_typed_answers_accept_source_variants_only():
    assert accepted_english("Curriculum vitae (CV)") == {"curriculum vitae (cv)", "curriculum vitae", "cv"}
    assert accepted_english("a blue-collar worker") == {"a blue collar worker", "blue collar worker"}
    assert matches_english("Flowery/Floral", "floral") and matches_english("Co-working space", "coworking space")
    assert matches_english("Tech-savvy", "  TECH SAVVY. ") and matches_english("Don’t", "don't")
    assert not matches_english("Contract", "contrac") and not matches_english("Maternity/paternity leave", "maternity")


def test_review_schedule_needs_spaced_correct_answers_and_resets_on_mistake():
    rule = Rules((1, 3, 7, 14), 4)
    start = datetime(2026, 12, 1, 9, tzinfo=UTC)
    progress = apply_answer(None, True, start, rule)
    assert progress["stage"] == 1 and progress["next_review_at"] == "2026-12-02 09:00:00" and progress["last_reviewed_at"] is None
    progress = apply_answer(progress, True, start + timedelta(hours=1), rule)
    assert progress["stage"] == 1 and progress["correct"] == 2  # correct again before it is due: no stage change
    moment = start
    for days in (1, 3, 7):
        moment += timedelta(days=days)
        progress = apply_answer(progress, True, moment, rule)
    assert progress["stage"] == 4 and learning_status(progress["stage"], rule) == "mastered"
    progress = apply_answer(progress, False, moment + timedelta(days=1), rule)
    assert progress["stage"] == 0 and progress["next_review_at"] == progress["last_studied_at"] and progress["incorrect"] == 1
    assert learning_status(None, rule) == "new" and learning_status(2, rule) == "reviewing"


def test_questions_use_real_data_and_grade_equivalent_meanings():
    parsed = parse_source(SOURCE)
    memberships = {}
    for topic, entry in parsed["memberships"]:
        memberships.setdefault(entry, set()).add(topic)
    pool = {key: {**entry, "topics": memberships[key]} for key, entry in parsed["entries"].items()}
    targets = [pool[entry_id(word, meaning)] for word, meaning in
               [("Contract", "Hợp đồng"), ("Bonus", "Tiền thưởng"), ("Colleague", "Đồng nghiệp"), ("Career", "Sự nghiệp"), ("Commute", "Đi làm")]]
    items = build_items(targets, list(pool.values()), ["en_vi", "typing", "matching"], seed=7)
    assert [item["type"] for item in items] == ["en_vi", "typing", "matching"]
    choice = items[0]
    assert len(choice["options"]) == 4 and len({option["text"] for option in choice["options"]}) == 4
    assert all(option["id"] in pool for option in choice["options"])
    assert grade(choice, {"option": targets[0]["id"]}, pool)[0][1] is True
    wrong = next(option["id"] for option in choice["options"] if option["id"] != targets[0]["id"])
    assert grade(choice, {"option": wrong}, pool)[0][1] is False
    assert grade(items[1], {"text": "bonus"}, pool) == [(targets[1]["id"], True, "bonus")]
    pairs = {entry: entry for entry in items[2]["entries"]}
    pairs[items[2]["entries"][0]] = items[2]["entries"][1]
    assert [result[1] for result in grade(items[2], {"pairs": pairs}, pool)] == [False, True, True]


def _login(settings, username="vocab_admin"):
    environment = {**os.environ, "EW_DATABASE_PATH": str(settings.resolved_database_path())}
    result = subprocess.run([sys.executable, "-m", "app.cli", "create-admin", "--username", username, "--password-stdin"],
                            cwd=BACKEND_DIR, env=environment, input=PASSWORD + "\n", capture_output=True, text=True)
    assert result.returncode == 0, result.stderr
    client = TestClient(app)
    csrf = client.post("/api/auth/login", json={"username": username, "password": PASSWORD}).json()["csrf_token"]
    return client, {"X-CSRF-Token": csrf}


def test_learning_flow_through_api(settings, monkeypatch):
    import_vocab(settings)
    client, headers = _login(settings)
    now = [datetime(2026, 12, 7, 3, tzinfo=UTC)]
    monkeypatch.setattr(vocabulary, "clock", lambda: now[0])
    monkeypatch.setattr("app.vocab_api.clock", lambda: now[0])

    topics = client.get("/api/vocabulary/topics").json()
    assert len(topics) == 33 and topics[0]["english"] == "Employment" and topics[0]["studied"] == 0
    employment = topics[0]["id"]
    page = client.get(f"/api/vocabulary/words?topic={employment}&q=hop dong&limit=5").json()
    assert page["total"] >= 1 and any(item["english"] == "Contract" for item in page["items"])
    assert page["facets"] == {"part_of_speech": [], "difficulty": []}
    contract = entry_id("Contract", "Hợp đồng")
    word = client.get(f"/api/vocabulary/words/{contract}").json()
    assert {topic["id"] for topic in word["topics"]} == {"vt-employment", "vt-music"} and word["learning_status"] == "new"
    assert word["details"] == {"ipa_variants": ["/ˈkɒntrækt/"]} and word["grammar"] == [] and word["topics"][0]["source"] == "vocab.txt"

    # No history yet: recommendations favour the chosen topic and unseen words; refresh changes the set.
    assert client.post("/api/vocabulary/week", json={"goal": 15, "topic_ids": [employment]}, headers=headers).json()["current"]["goal"] == 15
    first = client.get("/api/vocabulary/recommendations?size=6&seed=a").json()["items"]
    assert len(first) == 6 and all(employment in item["topic_ids"] for item in first)
    assert all(item["reasons"] == ["Bạn chưa học từ này", "Thuộc chủ đề bạn đang học"] for item in first)
    second = client.get("/api/vocabulary/recommendations?size=6&seed=b").json()["items"]
    assert [item["id"] for item in first] != [item["id"] for item in second]
    replacement = client.get(f"/api/vocabulary/recommendations?size=1&seed=a&exclude={','.join(item['id'] for item in first)}").json()["items"]
    assert replacement[0]["id"] not in {item["id"] for item in first}

    # Practice: immediate feedback, retry does not count twice, progress survives reload.
    ids = [item["id"] for item in first[:4]]
    session = client.post("/api/vocabulary/sessions", json={"kind": "recommended", "mode": "practice", "entry_ids": ids,
                                                            "exercises": ["flashcard", "en_vi"]}, headers=headers).json()
    assert [item["type"] for item in session["items"]] == ["flashcard", "en_vi", "flashcard", "en_vi"]
    assert session["items"][0]["back"] and "result" not in session["items"][0]
    answer = lambda index, payload: client.post(f"/api/vocabulary/sessions/{session['id']}/answer", json={"index": index, "answer": payload}, headers=headers).json()  # noqa: E731
    assert answer(0, {"recalled": True})["correct"] is True
    wrong_option = next(option["id"] for option in session["items"][1]["options"] if option["id"] != ids[1])
    feedback = answer(1, {"option": wrong_option})
    assert feedback["correct"] is False and feedback["expected"][0]["id"] == ids[1]
    assert answer(1, {"option": ids[1]}) | {"expected": None, "entries": None} == {"correct": True, "entries": None, "expected": None, "first_try": False, "first_try_correct": False}
    reloaded = client.get(f"/api/vocabulary/sessions/{session['id']}").json()
    assert reloaded["position"] == 2 and reloaded["items"][1]["result"]["tries"] == 2
    assert client.get("/api/vocabulary/sessions").json()[0]["id"] == session["id"]
    done = client.post(f"/api/vocabulary/sessions/{session['id']}/complete", headers=headers).json()
    assert done["summary"]["correct"] == 1 and [word["id"] for word in done["summary"]["wrong"]] == [ids[1]]
    assert sorted(done["summary"]["skipped"]) == sorted(ids[2:])
    assert _rows(settings, "SELECT COUNT(*), SUM(counted) FROM vocab_attempts")[0] == (3, 2)
    assert _rows(settings, f"SELECT stage, incorrect, last_correct FROM vocab_progress WHERE entry_id = '{ids[1]}'")[0] == (0, 1, 0)

    # The missed word is now the top review recommendation, with its reason.
    review = client.get("/api/vocabulary/recommendations?kind=review&size=5").json()["items"]
    assert review[0]["id"] == ids[1] and "Bạn đã trả lời sai ở lần kiểm tra trước" in review[0]["reasons"]
    assert client.get("/api/vocabulary/words?status=forgotten").json()["total"] == 1
    forgotten = client.get("/api/vocabulary/recommendations?kind=review&status=forgotten&size=10").json()["items"]
    assert [item["id"] for item in forgotten] == [ids[1]]

    # Assessment: answers hidden until submit, self-rated flashcards not allowed.
    assert client.post("/api/vocabulary/sessions", json={"kind": "review", "mode": "assessment", "entry_ids": ids, "exercises": ["flashcard"]}, headers=headers).status_code == 422
    test = client.post("/api/vocabulary/sessions", json={"kind": "daily", "mode": "assessment", "entry_ids": ids[:2], "exercises": ["typing"]}, headers=headers).json()
    assert all("result" not in item for item in test["items"])
    target = {item["entries"][0]: item for item in test["items"]}
    english = {entry: client.get(f"/api/vocabulary/words/{entry}").json()["english"] for entry in ids[:2]}
    saved = client.post(f"/api/vocabulary/sessions/{test['id']}/answer", json={"index": 0, "answer": {"text": english[test["items"][0]["entries"][0]]}}, headers=headers).json()
    assert saved == {"saved": True}
    client.post(f"/api/vocabulary/sessions/{test['id']}/answer", json={"index": 1, "answer": {"text": "wrong"}}, headers=headers)
    assert "result" not in client.get(f"/api/vocabulary/sessions/{test['id']}").json()["items"][0]
    result = client.post(f"/api/vocabulary/sessions/{test['id']}/complete", headers=headers).json()
    assert result["summary"]["correct"] == 1 and result["items"][1]["result"]["correct"] is False and target
    assert client.post(f"/api/vocabulary/sessions/{test['id']}/answer", json={"index": 0, "answer": {"text": "x"}}, headers=headers).status_code == 409

    # Bookmarks, overview and the weekly log.
    assert client.post(f"/api/vocabulary/words/{contract}/bookmark", json={"saved": True}, headers=headers).status_code == 204
    overview = client.get("/api/vocabulary/overview").json()
    assert overview["counts"]["bookmarked"] == 1 and overview["counts"]["studied"] == 2 and overview["topics"] == 33
    week = client.get("/api/vocabulary/week").json()["current"]
    assert week["goal"] == 15 and week["new_words"] == 2 and week["attempts"] == 5 and len(week["days"]) == 7
    assert [row["kind"] for row in week["assessments"]] == ["daily"]

    # Eight days later: a new week keeps the goal, history lists the old week, nothing is reset.
    now[0] += timedelta(days=8)
    later = client.get("/api/vocabulary/week").json()
    assert later["current"]["goal"] == 15 and later["current"]["new_words"] == 0
    assert [row["start"] for row in later["history"]] == [week["start"]]
    detail = client.get(f"/api/vocabulary/weeks/{week['start']}").json()
    assert {word["id"] for word in detail["words"]} == set(ids[:2])
    due = client.get("/api/vocabulary/recommendations?kind=review&size=2").json()["items"]
    assert all("Đến thời điểm ôn tập" in item["reasons"] for item in due)


def test_vocabulary_is_admin_only_and_scoped(settings):
    import_vocab(settings)
    client, headers = _login(settings)
    assert client.post("/api/admin/users", json={"username": "vocab_learner", "password": "Learner passphrase 123!"}, headers=headers).status_code in (200, 201)
    contract = entry_id("Contract", "Hợp đồng")
    assert client.post(f"/api/vocabulary/words/{contract}/bookmark", json={"saved": True}).status_code == 403
    assert client.post("/api/vocabulary/words/vw-missing/bookmark", json={"saved": True}, headers=headers).status_code == 404
    session = client.post("/api/vocabulary/sessions", json={"kind": "custom", "mode": "practice", "entry_ids": [contract], "exercises": ["typing"]}, headers=headers).json()
    client.post("/api/auth/logout", headers=headers)
    learner = TestClient(app)
    learner.post("/api/auth/login", json={"username": "vocab_learner", "password": "Learner passphrase 123!"})
    assert learner.get("/api/vocabulary/topics").status_code == 403
    assert learner.get(f"/api/vocabulary/sessions/{session['id']}").status_code == 403
    with closing(sqlite3.connect(settings.resolved_database_path())) as connection:  # a second admin's records are separate
        connection.execute("UPDATE users SET role = 'admin' WHERE username = 'vocab_learner'")
        connection.commit()
    second = TestClient(app)
    second.post("/api/auth/login", json={"username": "vocab_learner", "password": "Learner passphrase 123!"})
    assert second.get(f"/api/vocabulary/sessions/{session['id']}").status_code == 404
    assert second.get("/api/vocabulary/overview").json()["counts"]["bookmarked"] == 0
