"""Vocabulary learning rules: text normalisation, review schedule, exercises, grading and recommendations.

Everything here is deterministic and local: questions are built only from imported data (word, IPA,
Vietnamese meaning, topics) and graded against that data. No AI or external service is used.
"""

import hashlib
import random
import re
import unicodedata
from dataclasses import dataclass
from datetime import UTC, date, datetime, timedelta

from app.config import get_settings

TIME_FORMAT = "%Y-%m-%d %H:%M:%S"
EXERCISES = ("flashcard", "en_vi", "vi_en", "typing", "recognition", "matching", "listening")
# Self-rated flashcards and browser speech are practice aids, not objective assessment questions.
PRACTICE_ONLY = {"flashcard", "listening"}
OPTION_COUNT = 4
MATCHING_SIZE = 4


def clock() -> datetime:
    """Current UTC time; tests replace this to move through the review schedule."""
    return datetime.now(UTC)


def stamp(moment: datetime) -> str:
    return moment.astimezone(UTC).strftime(TIME_FORMAT)


def parse_stamp(value: str) -> datetime:
    return datetime.strptime(value, TIME_FORMAT).replace(tzinfo=UTC)


def local_day(moment: datetime) -> date:
    return moment.astimezone().date()


def day_start(day: date) -> str:
    """UTC stamp of local midnight, so local-day ranges can be compared with stored UTC stamps."""
    return stamp(datetime(day.year, day.month, day.day).astimezone())


# --- text ---------------------------------------------------------------------------------------

def clean(value: str) -> str:
    return " ".join(unicodedata.normalize("NFC", value).split())


def fold(value: str) -> str:
    """Case-, space- and punctuation-insensitive comparison key that keeps Vietnamese diacritics."""
    text = clean(value).casefold().replace("’", "'").replace("‘", "'")
    text = re.sub(r"[\-‐‑–—]+", " ", text)
    return " ".join(text.strip(" .!?;:").split())


def search_key(value: str) -> str:
    text = unicodedata.normalize("NFD", fold(value).replace("đ", "d"))
    return "".join(char for char in text if not unicodedata.combining(char))


def accepted_english(english: str) -> set[str]:
    """Spellings accepted for a typed answer: the source form, without its parenthesised
    abbreviation, the abbreviation itself, slash alternatives of a single term and without a leading article."""
    forms = {english, re.sub(r"\s*\([^)]*\)", "", english)}
    forms.update(re.findall(r"\(([^)]+)\)", english))
    if "/" in english and " " not in english.strip():
        forms.update(english.split("/"))
    forms.update(match.group(1) for form in list(forms) if (match := re.match(r"(?:a|an|the)\s+(.+)", form.strip(), re.I)))
    return {fold(form) for form in forms if fold(form)}


def matches_english(english: str, answer: str) -> bool:
    accepted = accepted_english(english)
    typed = fold(answer)
    return typed in accepted or typed.replace(" ", "") in {form.replace(" ", "") for form in accepted}


def meanings(vietnamese: str) -> list[str]:
    """Display-only split of a source meaning such as 'Truyền hình, phát sóng'."""
    parts = [part.strip() for part in re.split(r",\s+(?![^()]*\))", vietnamese) if part.strip()]
    return parts or [vietnamese]


# --- review schedule ----------------------------------------------------------------------------

@dataclass(frozen=True)
class Rules:
    intervals: tuple[int, ...]
    mastery_stage: int

    def public(self) -> dict:
        return {"review_intervals_days": list(self.intervals), "mastery_stage": self.mastery_stage,
                "approved": False, "note": "Giá trị mặc định, chưa được Product Owner phê duyệt; chỉnh trong backend/.env."}


def rules() -> Rules:
    settings = get_settings()
    intervals = tuple(int(part) for part in settings.vocab_review_intervals.split(",") if part.strip())
    if not intervals or any(day <= 0 for day in intervals) or list(intervals) != sorted(intervals):
        raise ValueError("EW_VOCAB_REVIEW_INTERVALS must be increasing positive day counts")
    if settings.vocab_mastery_stage < 2:
        raise ValueError("EW_VOCAB_MASTERY_STAGE must be at least 2")
    return Rules(intervals, settings.vocab_mastery_stage)


def learning_status(stage: int | None, rule: Rules) -> str:
    if stage is None:
        return "new"
    if stage >= rule.mastery_stage:
        return "mastered"
    return "reviewing" if stage >= 2 else "learning"


def apply_answer(progress: dict | None, correct: bool, now: datetime, rule: Rules) -> dict:
    """Spaced schedule: a correct answer moves one stage up only when the word is due, so repeating
    a word on the same day cannot make it Mastered. A wrong answer returns it to stage 0, due now."""
    moment = stamp(now)
    if progress is None:
        progress = dict(stage=0, attempts=0, correct=0, incorrect=0, first_studied_at=moment,
                        last_reviewed_at=None, next_review_at=None)
    else:
        progress = {**progress, "last_reviewed_at": moment}
    due = progress["next_review_at"] is None or progress["next_review_at"] <= moment
    progress.update(attempts=progress["attempts"] + 1, last_studied_at=moment, last_correct=int(correct))
    if correct:
        progress["correct"] += 1
        if due:
            progress["stage"] += 1
            days = rule.intervals[min(progress["stage"], len(rule.intervals)) - 1]
            progress["next_review_at"] = stamp(now + timedelta(days=days))
    else:
        progress.update(incorrect=progress["incorrect"] + 1, stage=0, next_review_at=moment)
    return progress


# --- exercises ----------------------------------------------------------------------------------

def _distractors(target: dict, pool: list[dict], field: str, rng: random.Random, taken: set[str]) -> list[dict]:
    """Options from the same topic first, never sharing the target's word or meaning."""
    banned = {fold(target["english"]), fold(target["vietnamese"])}
    seen = {fold(target[field])} | taken
    same_topic = [entry for entry in pool if entry["topics"] & target["topics"]]
    chosen = []
    for group in (same_topic, pool):
        candidates = group[:]
        rng.shuffle(candidates)
        for entry in candidates:
            key = fold(entry[field])
            if len(chosen) == OPTION_COUNT - 1:
                return chosen
            if key in seen or fold(entry["english"]) in banned or fold(entry["vietnamese"]) in banned:
                continue
            seen.add(key)
            chosen.append(entry)
    return chosen


def _choice(kind: str, target: dict, pool: list[dict], rng: random.Random) -> dict:
    field = "vietnamese" if kind == "en_vi" else "english"
    options = [target, *_distractors(target, pool, field, rng, set())]
    rng.shuffle(options)
    item = {"type": kind, "entries": [target["id"]], "options": [{"id": entry["id"], "text": entry[field]} for entry in options]}
    if kind == "en_vi":
        item.update(prompt=target["english"], ipa=target["ipa"])
    elif kind == "vi_en":
        item.update(prompt=target["vietnamese"])
    elif kind == "recognition":
        item.update(prompt=target["ipa"])
    else:  # listening: the browser speaks the word; practice only
        item.update(speak=target["english"])
    return item


def build_items(entries: list[dict], pool: list[dict], kinds: list[str], seed: int) -> list[dict]:
    """One question per entry (matching groups several), cycling through the chosen exercise types."""
    rng = random.Random(seed)
    items, index, turn = [], 0, 0
    while index < len(entries):
        kind = kinds[turn % len(kinds)]
        turn += 1
        target = entries[index]
        if kind == "matching":
            group = entries[index:index + MATCHING_SIZE]
            meanings_seen = {fold(entry["vietnamese"]) for entry in group}
            if len(group) < 2 or len(meanings_seen) < len(group):
                if len(kinds) > 1:
                    continue
                kind = "en_vi"
            else:
                right = group[:]
                rng.shuffle(right)
                items.append({"type": "matching", "entries": [entry["id"] for entry in group],
                              "left": [{"id": entry["id"], "text": entry["english"]} for entry in group],
                              "options": [{"id": entry["id"], "text": entry["vietnamese"]} for entry in right]})
                index += len(group)
                continue
        if kind == "flashcard":
            items.append({"type": "flashcard", "entries": [target["id"]], "prompt": target["english"], "ipa": target["ipa"], "back": target["vietnamese"]})
        elif kind == "typing":
            items.append({"type": "typing", "entries": [target["id"]], "prompt": target["vietnamese"], "first_letter": target["english"][:1]})
        else:
            items.append(_choice(kind, target, pool, rng))
        index += 1
    return items


def grade(item: dict, answer: dict, entries: dict[str, dict]) -> list[tuple[str, bool, str]]:
    """(entry id, correct, recorded answer) for each entry in the question."""
    kind = item["type"]
    if kind == "matching":
        pairs = answer.get("pairs") or {}
        return [(entry_id, _same(entries, entry_id, str(pairs.get(entry_id, "")), "vietnamese"), str(pairs.get(entry_id, ""))) for entry_id in item["entries"]]
    entry_id = item["entries"][0]
    if kind == "flashcard":
        recalled = answer.get("recalled") is True
        return [(entry_id, recalled, "recalled" if recalled else "not_recalled")]
    if kind == "typing":
        text = str(answer.get("text", ""))[:200]
        return [(entry_id, matches_english(entries[entry_id]["english"], text), text)]
    option = str(answer.get("option", ""))
    valid = option in {choice["id"] for choice in item["options"]}
    field = "vietnamese" if kind == "en_vi" else "english"
    return [(entry_id, valid and _same(entries, entry_id, option, field), option)]


def _same(entries: dict[str, dict], target: str, chosen: str, field: str) -> bool:
    return chosen == target or (chosen in entries and fold(entries[chosen][field]) == fold(entries[target][field]))


def public_item(item: dict, reveal: bool) -> dict:
    hidden = {"result", "response"} if not reveal else set()
    return {key: value for key, value in item.items() if key not in hidden}


# --- recommendations ----------------------------------------------------------------------------

REASONS = {
    "new": "Bạn chưa học từ này", "wrong": "Bạn đã trả lời sai ở lần kiểm tra trước", "due": "Đến thời điểm ôn tập",
    "mistakes": "Bạn thường trả lời sai từ này", "learning": "Bạn đang học dở từ này", "stale": "Đã lâu bạn chưa ôn từ này",
    "week": "Ôn lại từ đã học trong tuần này", "session": "Có trong phiên học chưa hoàn thành",
    "topic": "Thuộc chủ đề bạn đang học", "bookmark": "Bạn đã đánh dấu từ này", "grammar": "Liên quan đến bài Grammar",
}


def _jitter(seed: str, entry_id: str) -> float:
    return int(hashlib.sha256(f"{seed}:{entry_id}".encode()).hexdigest()[:6], 16) / 0xFFFFFF * 9


def score(row: dict, *, now: datetime, week_start: str, today_start: str, preferred: set[str], open_entries: set[str], seed: str, rule: Rules) -> tuple[float, list[str]]:
    """Rule-based priority: due and often-missed words first, then unfinished work, then new words.
    Difficulty and grammar relevance only count when the entry carries that data."""
    moment = stamp(now)
    points, reasons = 0.0, []
    if row["stage"] is None:
        points += 10 + _jitter(seed, row["id"])
        reasons.append("new")
    else:
        due = row["next_review_at"] is not None and row["next_review_at"] <= moment
        if due:
            overdue = (now - parse_stamp(row["next_review_at"])).days
            points += 100 + min(overdue, 30) * 2
            reasons.append("due")
        if row["last_correct"] == 0:
            points += 60
            reasons.append("wrong")
        elif row["incorrect"] >= 2:
            points += min(row["incorrect"], 5) * 8
            reasons.append("mistakes")
        status = learning_status(row["stage"], rule)
        if status == "learning" and "wrong" not in reasons:
            points += 25
            reasons.append("learning")
        if not due:
            idle = (now - parse_stamp(row["last_studied_at"])).days
            points += min(idle, 60) / 3 - (40 if status == "mastered" else 0)
            if idle >= 14:
                reasons.append("stale")
        if row["first_studied_at"] >= week_start and row["last_studied_at"] < today_start:
            points += 15
            reasons.append("week")
        points += _jitter(seed, row["id"]) / 3
    if row["id"] in open_entries:
        points += 20
        reasons.append("session")
    if row["topics"] & preferred:
        points += 20
        reasons.append("topic")
    if row["bookmarked"]:
        points += 10
        reasons.append("bookmark")
    if row.get("grammar"):
        points += 5
        reasons.append("grammar")
    return points, [REASONS[reason] for reason in reasons]


def week_start_for(anchor: date | None, today: date) -> date:
    """7-day cycles counted from the first week the learner started; a new learner starts today."""
    if anchor is None or anchor > today:
        return today
    return anchor + timedelta(days=7 * ((today - anchor).days // 7))
