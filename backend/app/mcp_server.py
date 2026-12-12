"""MCP server: the actions Claude can take inside QuizDrop.

Claude does the thinking (writing questions, reading PDFs/photos, analysing results).
These tools only save, update and read data. There is no AI model or AI key here.

Auth: every teacher has a personal key. Their MCP URL is  <PUBLIC_URL>/mcp?key=qd_xxx
(an  Authorization: Bearer qd_xxx  header also works).
"""
import contextvars
from typing import Any

from mcp.server.fastmcp import Context, FastMCP
from mcp.server.transport_security import TransportSecuritySettings
from pydantic import BaseModel, Field
from sqlalchemy import select

from . import services as S
from .db import SessionLocal, Teacher

# Set by KeyMiddleware for every /mcp request.
current_key: contextvars.ContextVar[str | None] = contextvars.ContextVar("current_key", default=None)

mcp = FastMCP(
    "QuizDrop",
    instructions=(
        "QuizDrop hosts quizzes and tests for teachers. Use create_quiz to save a quiz you wrote "
        "(from the teacher's notes, PDF, photo or topic). QuizDrop gives back an edit link for the "
        "teacher and a share link for students. Students take the test on QuizDrop and it is graded "
        "automatically. Use get_results to fetch scores and per-question accuracy, then analyse them "
        "for the teacher. Always show the teacher the edit_url and share_url you get back."
    ),
    stateless_http=True,
    json_response=True,
    # Hosted behind Render's proxy; the host header is the public domain, not localhost.
    transport_security=TransportSecuritySettings(enable_dns_rebinding_protection=False),
)


class QuestionIn(BaseModel):
    text: str = Field(description="The question text.")
    options: list[str] = Field(description="2 to 6 answer options, in display order.")
    correct_index: int = Field(description="0-based index of the correct option in `options` (0 = first).")
    explanation: str = Field(default="", description="Short explanation of the right answer, shown to students after they submit.")
    topic: str = Field(default="", description="Short topic/sub-topic tag, e.g. 'Photosynthesis'. Used for topic-wise results.")
    points: int = Field(default=1, description="Marks for this question (1-10).")


def _teacher(db, ctx: Context | None) -> Teacher:
    key = current_key.get()
    if not key and ctx is not None:
        try:
            req = ctx.request_context.request
            key = req.query_params.get("key") or (
                req.headers.get("authorization", "").removeprefix("Bearer ").strip() or None
            )
        except Exception:
            key = None
    if not key:
        raise ValueError("Missing QuizDrop key. Reconnect using the MCP URL from your QuizDrop dashboard.")
    teacher = db.scalar(select(Teacher).where(Teacher.api_key == key))
    if not teacher:
        raise ValueError("Invalid QuizDrop key. Copy the MCP URL again from your QuizDrop dashboard.")
    return teacher


def _run(ctx: Context | None, fn) -> dict[str, Any]:
    with SessionLocal() as db:
        teacher = _teacher(db, ctx)
        try:
            return fn(db, teacher)
        except S.ValidationError as e:
            db.rollback()
            return {"ok": False, "error": str(e)}


@mcp.tool()
def create_quiz(
    title: str,
    questions: list[QuestionIn],
    description: str = "",
    time_limit_minutes: int | None = None,
    publish: bool = False,
    ctx: Context | None = None,
) -> dict:
    """Save a new multiple-choice quiz in the teacher's QuizDrop account.

    Write the questions yourself, then call this once with all of them.
    By default the quiz is saved as a draft so the teacher can review and edit it;
    set publish=true only if the teacher clearly asked to publish straight away.
    Returns edit_url (for the teacher) and share_url (for students).
    """
    def go(db, t):
        quiz = S.create_quiz(db, t, title, [q.model_dump() for q in questions], description,
                             time_limit_minutes, source="claude")
        if publish:
            quiz.published = True
            db.commit()
        return {"ok": True, "message": "Quiz saved in QuizDrop." + ("" if publish else " It is a draft: the teacher can review it at edit_url and publish."),
                **S.quiz_summary(quiz)}
    return _run(ctx, go)


@mcp.tool()
def list_quizzes(ctx: Context | None = None) -> dict:
    """List all quizzes in the teacher's account, newest first, with question and submission counts."""
    def go(db, t):
        quizzes = sorted(t.quizzes, key=lambda q: q.created_at, reverse=True)
        return {"ok": True, "teacher": t.name, "quizzes": [S.quiz_summary(q) for q in quizzes]}
    return _run(ctx, go)


@mcp.tool()
def get_quiz(quiz_id: int, ctx: Context | None = None) -> dict:
    """Get one quiz with all its questions, options, correct answers and explanations.
    Use this before editing so you see the teacher's latest changes."""
    return _run(ctx, lambda db, t: {"ok": True, **S.quiz_full(S.get_owned_quiz(db, t, quiz_id))})


@mcp.tool()
def update_question(
    quiz_id: int,
    question_number: int,
    text: str | None = None,
    options: list[str] | None = None,
    correct_index: int | None = None,
    explanation: str | None = None,
    topic: str | None = None,
    ctx: Context | None = None,
) -> dict:
    """Change one question. question_number is 1-based (as shown to the teacher).
    Only the fields you pass are changed."""
    def go(db, t):
        quiz = S.get_owned_quiz(db, t, quiz_id)
        if not 1 <= question_number <= len(quiz.questions):
            raise S.ValidationError(f"Question {question_number} does not exist (quiz has {len(quiz.questions)}).")
        q = quiz.questions[question_number - 1]
        merged = S.clean_question({
            "text": text if text is not None else q.text,
            "options": options if options is not None else q.options,
            "correct_index": correct_index if correct_index is not None else q.correct_index,
            "explanation": explanation if explanation is not None else q.explanation,
            "topic": topic if topic is not None else q.topic,
            "points": q.points,
        }, question_number)
        for k, v in merged.items():
            setattr(q, k, v)
        db.commit()
        return {"ok": True, "message": f"Question {question_number} updated.", **S.links(quiz)}
    return _run(ctx, go)


@mcp.tool()
def add_questions(quiz_id: int, questions: list[QuestionIn], ctx: Context | None = None) -> dict:
    """Append more questions to the end of an existing quiz."""
    def go(db, t):
        quiz = S.get_owned_quiz(db, t, quiz_id)
        S.append_questions(quiz, [q.model_dump() for q in questions])
        db.commit()
        return {"ok": True, "message": f"Added {len(questions)} question(s). Quiz now has {len(quiz.questions)}.", **S.links(quiz)}
    return _run(ctx, go)


@mcp.tool()
def set_quiz_status(
    quiz_id: int,
    published: bool | None = None,
    accepting_responses: bool | None = None,
    ctx: Context | None = None,
) -> dict:
    """Publish/unpublish a quiz, or open/close it for new student responses."""
    def go(db, t):
        quiz = S.get_owned_quiz(db, t, quiz_id)
        if published is not None:
            quiz.published = published
        if accepting_responses is not None:
            quiz.accepting_responses = accepting_responses
        db.commit()
        return {"ok": True, **S.quiz_summary(quiz)}
    return _run(ctx, go)


@mcp.tool()
def get_results(quiz_id: int, ctx: Context | None = None) -> dict:
    """Get results for a quiz: every student's score, class average, per-question accuracy,
    how many students picked each option, and topic-wise accuracy.
    Use it to tell the teacher which topics or questions the class struggled with."""
    return _run(ctx, lambda db, t: {"ok": True, **S.results(S.get_owned_quiz(db, t, quiz_id)), **S.links(S.get_owned_quiz(db, t, quiz_id))})


class KeyMiddleware:
    """Pure ASGI middleware: reads ?key= or Bearer token on /mcp and stores it for the tools."""

    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] == "http" and scope["path"].startswith("/mcp"):
            from urllib.parse import parse_qs
            qs = parse_qs(scope.get("query_string", b"").decode())
            key = (qs.get("key") or [None])[0]
            if not key:
                for name, value in scope.get("headers", []):
                    if name == b"authorization" and value.lower().startswith(b"bearer "):
                        key = value[7:].decode().strip()
            token = current_key.set(key)
            try:
                await self.app(scope, receive, send)
            finally:
                current_key.reset(token)
        else:
            await self.app(scope, receive, send)
