# QuizDrop

Claude writes the test. QuizDrop runs it.

I built this for the Volopay Product & Tech assignment. The brief was to build a small business
that runs on Claude but has no AI inside it. This is my answer.

## Why I picked this

I've spent most of my life on the other side of tests: school, intermediate, now B.Tech. I've
watched teachers spend their evenings typing questions into Google Forms, and coaching-centre
faculty correcting paper tests one by one. Making a test takes a long time. Checking it takes even longer.

Claude can already write a decent quiz in a few seconds. But then what? The teacher still has to copy it
somewhere, share it with 60 students, hide the answers, collect responses and work out who scored
what. And once the chat is closed, the quiz is gone.

That gap is what QuizDrop fills. Claude does the writing. QuizDrop does everything that has to
keep running after the chat ends.

## How it works

1. The teacher asks their own Claude something like *"Make a 10-question test on photosynthesis for
   Class 7 from these notes and save it to QuizDrop."*
2. Claude writes the questions and sends them to QuizDrop through MCP.
3. The quiz shows up on the teacher's dashboard as a draft. They can fix anything: wording,
   the correct answer, add or remove questions, set a time limit.
4. They hit **Publish** and get one link to share with the class.
5. Students open the link on their phone, enter their name and take the test. It's graded the moment
   they submit, and they see their score and explanations.
6. The teacher sees results live: each student's score, the class average, which questions most
   students got wrong, and accuracy by topic. There's a CSV download too.
7. The teacher can also ask Claude *"What should I re-teach from that quiz?"*. Claude reads
   the results through MCP and answers.

## No AI inside

There are no OpenAI, Anthropic or other AI keys anywhere in this code. Grading is a simple
comparison of answers. All the thinking (writing questions, reading notes or photos, analysing
results) happens in the teacher's own Claude. QuizDrop only stores, hosts, grades and shows data.

That's also why it can be cheap: running it costs me hosting and a database, not a bill for
every question generated.

## What Claude can do in QuizDrop (MCP tools)

| Tool | What it does |
|---|---|
| `create_quiz` | Saves a new quiz. It's a draft by default, so the teacher reviews it first |
| `list_quizzes` | Shows the teacher's quizzes |
| `get_quiz` | Reads a quiz, including changes the teacher made by hand |
| `update_question` | Changes one question |
| `add_questions` | Adds more questions to a quiz |
| `set_quiz_status` | Publishes/unpublishes, opens/closes responses |
| `get_results` | Gets scores and per-question and per-topic accuracy |

Every teacher gets their own private MCP link from the dashboard, so Claude only ever sees
that teacher's quizzes.

## Try it

- **Live app:** https://YOUR-APP.onrender.com
- **Test login:** `demo@quizdrop.app` / `demo1234`
- **MCP link (demo account):** `https://quizdrop-ghka.onrender.com/mcp?key=qd_CW6yCB7znl3rhX-4m_VxbgIy2T7ZGGg2`

To connect it to Claude:
1. In Claude, go to **Settings → Connectors → Add custom connector**
2. Name it `QuizDrop`, paste the MCP link, click **Add**
3. Start a new chat, make sure QuizDrop is turned on, and ask for a quiz
4. Open the app. Your quiz is on the dashboard, ready to edit and publish.

One note: it's on Render's free plan, so if nobody has opened it for a while, the first load can
take about 50 seconds to wake up. After that it's quick.

## What I used

- **Backend:** Python, FastAPI, SQLAlchemy, PostgreSQL (hosted on Neon)
- **MCP:** the official MCP Python SDK, served over Streamable HTTP at `/mcp`
- **Frontend:** React, React Router, Tailwind CSS, built with Vite
- **Hosting:** a single Docker container on Render

I picked these because they're what I work with every day. I used FastAPI and PostgreSQL in my
RAG projects and React + Tailwind during my internship at Purple Technologies, so I could spend the
time on the product instead of learning new tools. I also used Claude as a coding assistant while
building it, which the assignment allows.

## Running it on your own machine

```bash
# backend
cd backend
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000

# frontend (in another terminal)
cd frontend
npm install
npm run dev
```

Then open http://localhost:5173. Without a `DATABASE_URL` it uses a local SQLite file, so
there's nothing else to set up. The demo account is created on first start.

To deploy, set these environment variables on Render: `DATABASE_URL`, `PUBLIC_URL`,
`SECRET_KEY` and `DEMO_API_KEY`.

## What's not there yet

I had 24 hours, so I kept it to one thing done properly: multiple-choice tests, from Claude to
students to results. Things I'd build next:

- Question banks, so teachers can reuse and mix questions across tests
- Sending results to parents on WhatsApp, which is what coaching centres in India actually ask for
- Institute accounts with multiple teachers and shared branding
- Basic anti-cheating (shuffled questions and options per student)
- Login with Google instead of email and password, and proper OAuth for the MCP connection
  instead of a key in the link

## About me

I'm Yasasri Amudalapalli, a final-year B.Tech CSE (Cybersecurity) student at SRM University AP.
I like building things end to end, from the database to the screen a user actually touches.

GitHub: [Yasasri05](https://github.com/Yasasri05) · Email: yasasri_amudalapalli@srmap.edu.in
