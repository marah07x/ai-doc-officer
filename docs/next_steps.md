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
