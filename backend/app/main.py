"""QuizDrop web app: REST API for the React frontend, the MCP endpoint, and static files."""
import contextlib
import csv
import io
import os
from pathlib import Path

from fastapi import Depends, FastAPI, HTTPException, Request, Response
from fastapi.responses import FileResponse, JSONResponse, StreamingResponse
from fastapi.staticfiles import StaticFiles
from itsdangerous import BadSignature, URLSafeTimedSerializer
from pydantic import BaseModel
from sqlalchemy import select

from . import services as S
from .db import SessionLocal, Teacher, init_db
from .mcp_server import KeyMiddleware, mcp

SECRET = os.getenv("SECRET_KEY", "dev-secret-change-me")
COOKIE = "qd_session"
signer = URLSafeTimedSerializer(SECRET, salt="session")
STATIC_DIR = Path(os.getenv("STATIC_DIR", Path(__file__).resolve().parents[2] / "frontend" / "dist"))

DEMO_EMAIL = os.getenv("DEMO_EMAIL", "demo@quizdrop.app")
DEMO_PASSWORD = os.getenv("DEMO_PASSWORD", "demo1234")
DEMO_API_KEY = os.getenv("DEMO_API_KEY")  # set it so the demo MCP URL never changes

mcp_http_app = mcp.streamable_http_app()  # route: /mcp


def seed_demo() -> None:
    """Create the reviewer test account (and one sample quiz) if it does not exist."""
    with SessionLocal() as db:
        if db.scalar(select(Teacher).where(Teacher.email == DEMO_EMAIL)):
            return
        t = S.create_teacher(db, "Demo Teacher", DEMO_EMAIL, DEMO_PASSWORD)
        if DEMO_API_KEY:
            t.api_key = DEMO_API_KEY
            db.commit()
        quiz = S.create_quiz(db, t, "Sample: Computer Networks basics", [
            {"text": "Which layer of the OSI model is responsible for routing?",
             "options": ["Data link", "Network", "Transport", "Session"], "correct_index": 1,
             "explanation": "The network layer (layer 3) handles logical addressing and routing.", "topic": "OSI model"},
            {"text": "What is the default port for HTTPS?",
             "options": ["80", "21", "443", "8080"], "correct_index": 2,
             "explanation": "HTTPS uses TCP port 443.", "topic": "Protocols"},
            {"text": "Which protocol resolves an IP address to a MAC address?",
             "options": ["DNS", "ARP", "DHCP", "ICMP"], "correct_index": 1,
             "explanation": "ARP (Address Resolution Protocol) maps IPv4 addresses to MAC addresses.", "topic": "Protocols"},
        ], "A 3-question warm-up. Made by hand to show the format.")
        quiz.published = True
        db.commit()


@contextlib.asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    seed_demo()
    async with mcp.session_manager.run():
        yield


app = FastAPI(title="QuizDrop", lifespan=lifespan)
app.add_middleware(KeyMiddleware)

# Expose the MCP endpoint at exactly /mcp (no redirect to /mcp/).
for route in mcp_http_app.routes:
    app.router.routes.append(route)


# ---------- helpers ----------

def get_db():
    with SessionLocal() as db:
        yield db


def current_teacher(request: Request, db=Depends(get_db)) -> Teacher:
    token = request.cookies.get(COOKIE)
    if not token:
        raise HTTPException(401, "Not logged in")
    try:
        teacher_id = signer.loads(token, max_age=60 * 60 * 24 * 30)
    except BadSignature:
        raise HTTPException(401, "Session expired")
    t = db.get(Teacher, teacher_id)
    if not t:
        raise HTTPException(401, "Not logged in")
    return t


def login_response(t: Teacher) -> Response:
    resp = JSONResponse(me_payload(t))
    resp.set_cookie(COOKIE, signer.dumps(t.id), httponly=True, samesite="lax",
                    secure=S.PUBLIC_URL.startswith("https"), max_age=60 * 60 * 24 * 30)
    return resp


def me_payload(t: Teacher) -> dict:
    return {"id": t.id, "name": t.name, "email": t.email, "api_key": t.api_key, "mcp_url": S.mcp_url(t)}


@app.exception_handler(S.ValidationError)
async def validation_error(_: Request, exc: S.ValidationError):
    return JSONResponse({"detail": str(exc)}, status_code=400)


# ---------- auth ----------

class SignupIn(BaseModel):
    name: str
    email: str
    password: str


class LoginIn(BaseModel):
    email: str
    password: str


@app.post("/api/auth/signup")
def signup(body: SignupIn, db=Depends(get_db)):
    return login_response(S.create_teacher(db, body.name, body.email, body.password))


@app.post("/api/auth/login")
def login(body: LoginIn, db=Depends(get_db)):
    t = db.scalar(select(Teacher).where(Teacher.email == body.email.strip().lower()))
    if not t or not S.verify_password(body.password, t.password_hash):
        raise HTTPException(401, "Wrong email or password")
    return login_response(t)


@app.post("/api/auth/logout")
def logout():
    resp = JSONResponse({"ok": True})
    resp.delete_cookie(COOKIE)
    return resp


@app.get("/api/me")
def me(t: Teacher = Depends(current_teacher)):
    return me_payload(t)


@app.post("/api/me/rotate-key")
def rotate_key(t: Teacher = Depends(current_teacher), db=Depends(get_db)):
    t = db.merge(t)
    if t.email == DEMO_EMAIL:
        raise HTTPException(400, "The shared demo account's key can't be changed. Create your own account to try this.")
    t.api_key = S.new_api_key()
    db.commit()
    return me_payload(t)


# ---------- quizzes (teacher) ----------

class QuizIn(BaseModel):
    title: str
    description: str = ""
    time_limit_minutes: int | None = None
    questions: list[dict]
    show_answers_after: bool = True


class StatusIn(BaseModel):
    published: bool | None = None
    accepting_responses: bool | None = None


@app.get("/api/quizzes")
def list_quizzes(t: Teacher = Depends(current_teacher), db=Depends(get_db)):
    t = db.merge(t)
    return [S.quiz_summary(q) for q in sorted(t.quizzes, key=lambda q: q.created_at, reverse=True)]


@app.post("/api/quizzes")
def create_quiz(body: QuizIn, t: Teacher = Depends(current_teacher), db=Depends(get_db)):
    t = db.merge(t)
    quiz = S.create_quiz(db, t, body.title, body.questions, body.description, body.time_limit_minutes)
    return S.quiz_full(quiz)


@app.get("/api/quizzes/{quiz_id}")
def get_quiz(quiz_id: int, t: Teacher = Depends(current_teacher), db=Depends(get_db)):
    return S.quiz_full(S.get_owned_quiz(db, db.merge(t), quiz_id))


@app.put("/api/quizzes/{quiz_id}")
def update_quiz(quiz_id: int, body: QuizIn, t: Teacher = Depends(current_teacher), db=Depends(get_db)):
    quiz = S.get_owned_quiz(db, db.merge(t), quiz_id)
    if not body.title.strip():
        raise S.ValidationError("Title is required.")
    quiz.title = body.title.strip()[:200]
    quiz.description = body.description.strip()
    quiz.time_limit_minutes = body.time_limit_minutes or None
    quiz.show_answers_after = body.show_answers_after
    S.set_questions(quiz, body.questions)
    db.commit()
    return S.quiz_full(quiz)


@app.post("/api/quizzes/{quiz_id}/status")
def set_status(quiz_id: int, body: StatusIn, t: Teacher = Depends(current_teacher), db=Depends(get_db)):
    quiz = S.get_owned_quiz(db, db.merge(t), quiz_id)
    if body.published is not None:
        quiz.published = body.published
    if body.accepting_responses is not None:
        quiz.accepting_responses = body.accepting_responses
    db.commit()
    return S.quiz_full(quiz)


@app.delete("/api/quizzes/{quiz_id}")
def delete_quiz(quiz_id: int, t: Teacher = Depends(current_teacher), db=Depends(get_db)):
    quiz = S.get_owned_quiz(db, db.merge(t), quiz_id)
    db.delete(quiz)
    db.commit()
    return {"ok": True}


@app.get("/api/quizzes/{quiz_id}/results")
def quiz_results(quiz_id: int, t: Teacher = Depends(current_teacher), db=Depends(get_db)):
    return S.results(S.get_owned_quiz(db, db.merge(t), quiz_id))


@app.get("/api/quizzes/{quiz_id}/results.csv")
def quiz_results_csv(quiz_id: int, t: Teacher = Depends(current_teacher), db=Depends(get_db)):
    r = S.results(S.get_owned_quiz(db, db.merge(t), quiz_id))
    buf = io.StringIO()
    w = csv.writer(buf)
    w.writerow(["Student", "Roll no", "Score", "Total", "Percent", "Submitted at"])
    for s in r["submissions"]:
        w.writerow([s["student_name"], s["roll_no"], s["score"], s["total"], s["percent"], s["submitted_at"]])
    buf.seek(0)
    return StreamingResponse(iter([buf.getvalue()]), media_type="text/csv",
                             headers={"Content-Disposition": f'attachment; filename="quiz-{quiz_id}-results.csv"'})


# ---------- public (students) ----------

class SubmitIn(BaseModel):
    student_name: str
    roll_no: str = ""
    answers: dict[str, int | None]


def _public_quiz(db, slug: str):
    from .db import Quiz
    quiz = db.scalar(select(Quiz).where(Quiz.slug == slug))
    if not quiz or not quiz.published:
        raise HTTPException(404, "This quiz does not exist or is not published yet.")
    return quiz


@app.get("/api/public/{slug}")
def public_quiz(slug: str, db=Depends(get_db)):
    return S.quiz_public(_public_quiz(db, slug))


@app.post("/api/public/{slug}/submit")
def public_submit(slug: str, body: SubmitIn, db=Depends(get_db)):
    quiz = _public_quiz(db, slug)
    if not quiz.accepting_responses:
        raise HTTPException(403, "This quiz is closed. Ask your teacher.")
    _, result = S.grade(db, quiz, body.student_name, body.roll_no, body.answers)
    return result


@app.get("/api/health")
def health():
    return {"ok": True}


# ---------- frontend (built React app) ----------

if (STATIC_DIR / "assets").exists():
    app.mount("/assets", StaticFiles(directory=STATIC_DIR / "assets"), name="assets")


@app.get("/{full_path:path}", include_in_schema=False)
def spa(full_path: str):
    file = STATIC_DIR / full_path
    if full_path and file.is_file() and STATIC_DIR in file.resolve().parents:
        return FileResponse(file)
    index = STATIC_DIR / "index.html"
    if index.exists():
        return FileResponse(index)
    return JSONResponse({"detail": "Frontend not built. Run `npm run build` in /frontend."}, status_code=404)
