"""Core logic shared by the web API and the MCP tools. No AI anywhere in here."""
import hashlib
import hmac
import os
import secrets

from sqlalchemy import select
from sqlalchemy.orm import Session

from .db import Question, Quiz, Submission, Teacher

PUBLIC_URL = os.getenv("PUBLIC_URL", "http://localhost:8000").rstrip("/")


class ValidationError(ValueError):
    pass


# ---------- passwords & keys ----------

def hash_password(password: str) -> str:
    salt = secrets.token_hex(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode(), salt.encode(), 200_000).hex()
    return f"pbkdf2${salt}${digest}"


def verify_password(password: str, stored: str) -> bool:
    try:
        _, salt, digest = stored.split("$")
    except ValueError:
        return False
    check = hashlib.pbkdf2_hmac("sha256", password.encode(), salt.encode(), 200_000).hex()
    return hmac.compare_digest(check, digest)


def new_api_key() -> str:
    return "qd_" + secrets.token_urlsafe(24)


def new_slug(db: Session) -> str:
    while True:
        slug = secrets.token_urlsafe(5).replace("-", "x").replace("_", "y").lower()
        if not db.scalar(select(Quiz).where(Quiz.slug == slug)):
            return slug


def create_teacher(db: Session, name: str, email: str, password: str) -> Teacher:
    email = email.strip().lower()
    if not name.strip() or "@" not in email or len(password) < 6:
        raise ValidationError("Name, a valid email and a password of 6+ characters are required.")
    if db.scalar(select(Teacher).where(Teacher.email == email)):
        raise ValidationError("An account with this email already exists.")
    t = Teacher(name=name.strip(), email=email, password_hash=hash_password(password), api_key=new_api_key())
    db.add(t)
    db.commit()
    return t


def mcp_url(teacher: Teacher) -> str:
    return f"{PUBLIC_URL}/mcp?key={teacher.api_key}"


# ---------- questions ----------

def clean_question(raw: dict, n: int) -> dict:
    """Validate one question dict coming from Claude or the editor."""
    text = str(raw.get("text") or raw.get("question") or "").strip()
    options = [str(o).strip() for o in (raw.get("options") or []) if str(o).strip()]
    if not text:
        raise ValidationError(f"Question {n}: text is empty.")
    if not 2 <= len(options) <= 6:
        raise ValidationError(f"Question {n}: needs 2 to 6 non-empty options (got {len(options)}).")
    correct = raw.get("correct_index", raw.get("correct_option"))
    if isinstance(correct, str) and not correct.isdigit():
        # Accept the answer text itself, or a letter like "B".
        if correct in options:
            correct = options.index(correct)
        elif len(correct) == 1 and correct.upper() in "ABCDEF":
            correct = "ABCDEF".index(correct.upper())
    try:
        correct = int(correct)
    except (TypeError, ValueError):
        raise ValidationError(f"Question {n}: correct_index must be the 0-based number of the right option.")
    if not 0 <= correct < len(options):
        raise ValidationError(f"Question {n}: correct_index {correct} is out of range for {len(options)} options.")
    points = raw.get("points", 1)
    try:
        points = max(1, min(10, int(points)))
    except (TypeError, ValueError):
        points = 1
    return {
        "text": text,
        "options": options,
        "correct_index": correct,
        "explanation": str(raw.get("explanation") or "").strip(),
        "topic": str(raw.get("topic") or "").strip()[:120],
        "points": points,
    }


def set_questions(quiz: Quiz, raw_questions: list[dict]) -> None:
    if not raw_questions:
        raise ValidationError("A quiz needs at least one question.")
    if len(raw_questions) > 100:
        raise ValidationError("A quiz can have at most 100 questions.")
    cleaned = [clean_question(q, i + 1) for i, q in enumerate(raw_questions)]
    quiz.questions.clear()
    for i, q in enumerate(cleaned):
        quiz.questions.append(Question(position=i, **q))


def append_questions(quiz: Quiz, raw_questions: list[dict]) -> None:
    start = len(quiz.questions)
    cleaned = [clean_question(q, start + i + 1) for i, q in enumerate(raw_questions)]
    if start + len(cleaned) > 100:
        raise ValidationError("A quiz can have at most 100 questions.")
    for i, q in enumerate(cleaned):
        quiz.questions.append(Question(position=start + i, **q))


def create_quiz(db: Session, teacher: Teacher, title: str, questions: list[dict], description: str = "",
                time_limit_minutes: int | None = None, source: str = "web") -> Quiz:
    if not title.strip():
        raise ValidationError("Title is required.")
    quiz = Quiz(
        teacher_id=teacher.id, slug=new_slug(db), title=title.strip()[:200],
        description=(description or "").strip(),
        time_limit_minutes=int(time_limit_minutes) if time_limit_minutes else None,
        source=source,
    )
    set_questions(quiz, questions)
    db.add(quiz)
    db.commit()
    return quiz


def get_owned_quiz(db: Session, teacher: Teacher, quiz_id: int) -> Quiz:
    quiz = db.get(Quiz, quiz_id)
    if not quiz or quiz.teacher_id != teacher.id:
        raise ValidationError(f"Quiz {quiz_id} not found in your account.")
    return quiz


# ---------- serialisation ----------

def links(quiz: Quiz) -> dict:
    return {
        "edit_url": f"{PUBLIC_URL}/app/quiz/{quiz.id}",
        "share_url": f"{PUBLIC_URL}/q/{quiz.slug}",
        "results_url": f"{PUBLIC_URL}/app/quiz/{quiz.id}/results",
    }


def quiz_summary(quiz: Quiz) -> dict:
    return {
        "id": quiz.id,
        "title": quiz.title,
        "slug": quiz.slug,
        "published": quiz.published,
        "accepting_responses": quiz.accepting_responses,
        "question_count": len(quiz.questions),
        "submission_count": len(quiz.submissions),
        "source": quiz.source,
        "created_at": quiz.created_at.isoformat() if quiz.created_at else None,
        "updated_at": quiz.updated_at.isoformat() if quiz.updated_at else None,
        **links(quiz),
    }


def quiz_full(quiz: Quiz) -> dict:
    return {
        **quiz_summary(quiz),
        "description": quiz.description,
        "time_limit_minutes": quiz.time_limit_minutes,
        "show_answers_after": quiz.show_answers_after,
        "questions": [
            {
                "id": q.id, "number": i + 1, "text": q.text, "options": q.options,
                "correct_index": q.correct_index, "explanation": q.explanation,
                "topic": q.topic, "points": q.points,
            }
            for i, q in enumerate(quiz.questions)
        ],
    }


def quiz_public(quiz: Quiz) -> dict:
    """What students see: never includes answers."""
    return {
        "title": quiz.title,
        "description": quiz.description,
        "time_limit_minutes": quiz.time_limit_minutes,
        "teacher": quiz.teacher.name,
        "accepting_responses": quiz.accepting_responses,
        "questions": [
            {"id": q.id, "number": i + 1, "text": q.text, "options": q.options, "points": q.points}
            for i, q in enumerate(quiz.questions)
        ],
    }


# ---------- grading & results (plain code, no AI) ----------

def grade(db: Session, quiz: Quiz, student_name: str, roll_no: str, answers: dict) -> tuple[Submission, dict]:
    if not student_name.strip():
        raise ValidationError("Please enter your name.")
    clean: dict[str, int] = {}
    score = total = 0
    review = []
    for i, q in enumerate(quiz.questions):
        total += q.points
        chosen = answers.get(str(q.id), answers.get(q.id))
        try:
            chosen = int(chosen) if chosen is not None else None
        except (TypeError, ValueError):
            chosen = None
        if chosen is not None:
            clean[str(q.id)] = chosen
        correct = chosen == q.correct_index
        if correct:
            score += q.points
        review.append({
            "number": i + 1, "text": q.text, "options": q.options, "chosen": chosen,
            "correct_index": q.correct_index, "is_correct": correct, "explanation": q.explanation,
        })
    sub = Submission(quiz_id=quiz.id, student_name=student_name.strip()[:120],
                     roll_no=(roll_no or "").strip()[:60], answers=clean, score=score, total=total)
    db.add(sub)
    db.commit()
    result = {"score": score, "total": total, "percent": round(100 * score / total) if total else 0}
    if quiz.show_answers_after:
        result["review"] = review
    return sub, result


def results(quiz: Quiz) -> dict:
    subs = quiz.submissions
    n = len(subs)
    per_q = []
    topic_stats: dict[str, list[int]] = {}
    for i, q in enumerate(quiz.questions):
        counts = [0] * len(q.options)
        right = 0
        for s in subs:
            c = s.answers.get(str(q.id))
            if c is not None and 0 <= c < len(counts):
                counts[c] += 1
            if c == q.correct_index:
                right += 1
        acc = round(100 * right / n) if n else None
        per_q.append({
            "number": i + 1, "text": q.text, "topic": q.topic, "correct_index": q.correct_index,
            "options": q.options, "option_counts": counts, "percent_correct": acc,
        })
        if q.topic:
            t = topic_stats.setdefault(q.topic, [0, 0])
            t[0] += right
            t[1] += n
    pcts = [round(100 * s.score / s.total) if s.total else 0 for s in subs]
    return {
        "quiz_id": quiz.id,
        "title": quiz.title,
        "submission_count": n,
        "average_percent": round(sum(pcts) / n) if n else None,
        "highest_percent": max(pcts) if pcts else None,
        "lowest_percent": min(pcts) if pcts else None,
        "questions": per_q,
        "topics": [
            {"topic": k, "percent_correct": round(100 * v[0] / v[1]) if v[1] else None}
            for k, v in sorted(topic_stats.items())
        ],
        "submissions": [
            {
                "id": s.id, "student_name": s.student_name, "roll_no": s.roll_no,
                "score": s.score, "total": s.total,
                "percent": round(100 * s.score / s.total) if s.total else 0,
                "submitted_at": s.submitted_at.isoformat() if s.submitted_at else None,
            }
            for s in subs
        ],
    }
