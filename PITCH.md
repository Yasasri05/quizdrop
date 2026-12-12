# QuizDrop: 5-minute pitch script

Speak naturally from these points rather than reading them. Total: **4:50**. Words in [brackets] are things you fill in or do.

---

## 1. Who I am (0:00–0:45)
"Hi, I'm Yasasri Amudalapalli, founder of QuizDrop. I'm a final-year B.Tech CSE (Cybersecurity) student
at SRM University AP. I build AI products end to end: RAG assistants with pgvector, computer vision with
YOLOv8, and production React dashboards. I interned at Purple Technologies, where I built the alerts and
analytics dashboards for their Vision Pulse product, and I have an IEEE paper under review on
metadata-resistant communication."

## 2. My best work (0:45–1:15)
"My best project is **Lenny Growth Assistant**, a RAG assistant over Lenny's Podcast transcripts for
product and growth questions. It indexes [X transcripts / Y chunks], answers with source citations, and
renders Markdown/HTML artifacts in a sandboxed viewer. [Proof: e.g. 'answers in under Z seconds',
'N people used it', 'GitHub link on screen']."

> Use only numbers you can show. Pick 1 or 2 and put the GitHub page on screen.

## 3. Why QuizDrop wins (1:15–2:15)
- **Who:** school teachers, college faculty, and India's coaching and tuition institutes. That's millions of teachers who test students every week.
- **Problem:** writing a good test takes 1–2 hours. Google Forms needs every question typed by hand and has no topic-wise insight. Paper tests mean hours of correction.
- **Why not just Claude?** Claude can *write* a quiz in seconds. But it can't give 60 students a link,
  hide the answers, stop the clock, grade every submission, or remember the scores next week.
  When the chat ends, the quiz is gone. QuizDrop is the classroom that Claude's quiz lives in.
- **Why it's cheap:** QuizDrop has no AI inside. The teacher's own Claude plan does the thinking, so our
  costs don't grow with every question generated. Competitors that run their own AI pay for every quiz.

## 4. Demo (2:15–4:15)
Have three tabs ready: Claude, the QuizDrop dashboard, and a phone-size window for the student view.

1. **Claude** [attach a 1-page PDF or photo of notes]:
   *"Make a 5-question MCQ test on these notes for Class 8, with explanations and topic tags, and save it to QuizDrop."*
   Show Claude calling `create_quiz` and replying with the links.
2. **QuizDrop dashboard:** the quiz appears with the "made with Claude" tag. Open it.
3. **Edit by hand:** change a word in Q2, switch the correct answer on Q4, set a 5-minute timer. Save, then **Publish & get link**.
4. **Student view:** open the link, enter a name, answer, submit. Show the instant score and explanations. (Have 2–3 submissions already done so the results look real.)
5. **Results:** class average, the question most students got wrong, topic bars.
6. **Back in Claude:** *"Analyse the results of that quiz and tell me what to re-teach tomorrow."*
   Claude calls `get_results` and gives teaching advice. That's Claude's thinking on our data.

## 5. The money (4:15–4:50)
- **Cost per customer:** hosting and database only, about **₹1–3 per teacher per month** at scale (one ₹600–2,000/month server serves 1,000+ teachers). AI cost is **₹0**.
- **Price:** Free (3 live quizzes, 40 students each). **Teacher ₹199/month.** **Institute ₹2,499/month** (all faculty, branding, exports).
- **First 100 customers:** (1) SRM AP faculty and TAs, (2) coaching centres in Vijayawada, Guntur and Hyderabad, approached in person with a free month, (3) teacher WhatsApp and Telegram groups, (4) built-in growth: every student page says "Made with QuizDrop", so one teacher's quiz reaches 40+ students and their parents and tutors.
- **1 year (target):** 1,000 paying teachers and 30 institutes, about ₹30 lakh ARR. Adds question banks, assignments, and results sent to parents on WhatsApp.
- **3 years (target):** the default test layer for Indian coaching, with 15,000 teachers and 500 institutes, about ₹5 crore ARR. Expands to Southeast Asia.

"Claude writes the test. QuizDrop runs it. Thank you."

---

### Recording tips
- Use Loom or OBS. Keep your face in a corner and the screen big. Do one practice run, then record.
- Before recording: open the live app so Render wakes up, and pre-connect the connector in Claude.
- Prepare a backup quiz already created in case Claude is slow during the take.
