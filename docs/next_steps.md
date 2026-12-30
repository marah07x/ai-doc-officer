# Next steps

Done: follow-up and badly written questions are rewritten before search (api/jana_ai.py).

Open:
1. Question 36 (confidentiality levels): the IT Policy passage with "Highly Confidential"
   (document 351, a table) ranks 119 of 1993, score 0.374, below the 0.40 cutoff.
   Allowing a few more passages will not fix it. Try keyword + meaning search, or better
   table chunking, then rerun all 40 questions and the typo tests.
2. Answers can start mid-sentence after the word CONFLICT is stripped.
3. Rerun the 40-question evaluation with the rewrite step.
4. /login has no rate limit; POST /approvals accepts any folder name.

Q36 follow-up: not fixed, known limitation. English keyword ranking put the passage 16th of 134.
Adding a description raised its score from 0.382 to 0.419; top 8 needed 0.527.
Policy owners should confirm the highest level: "Restricted" or "Highly Confidential".

Latest eval: 36/40 (Q3, Q39 AI unavailable; Q36 known; Q27 "not found" once, then correct 3 of 3).
