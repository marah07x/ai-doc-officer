# Backend requests for Marah

What the screen design needs that the backend does not have yet. `API.md` describes what works now.

Done on 30 December 2026, thank you: the source name, opening the original file, the chat history, the list of approvals, and rejecting.

Until 1 and 2 below are built, the screen hides them when it uses the real backend. Until 3 is built, people see the yellow message, as now. 4 and 5 are implemented in the backend, thank you; the screen has not been tested with the real backend yet. If a name or shape does not suit you, change it and tell Zain.

## 1. First login

Why: the short tour must open only at the very first login of an account, on any computer.

- Add `first_login` (true or false) to `GET /me`
- `POST /me/tour-seen`, no body, returns `{"status": "saved"}`. After it, `first_login` is always false.

## 2. Forgotten password

Why: the screens are ready but hidden, because nothing can send the email. These two calls need no token.

- `POST /password/forgot` with `{"email": "..."}`. Always the same answer, so nobody learns which addresses exist.
- `POST /password/reset` with `{"code": "...", "password": "..."}`. 410 when the code is old or already used.
- The link in the email is the address of the screen with `/#/reset/CODE` at the end

## 3. What each document says when documents disagree

Why: the screen can show the two sides next to each other, so a person sees the difference at once. Now the values are only inside the text of `answer`, and the screen must not guess them.

Add one optional field, `conflict_details`, to the reply of `POST /ask`. Nothing else changes: `answer`, `citations`, `conflict` and `warnings` stay as they are.

```json
"conflict": true,
"conflict_details": {
  "kind": "number",
  "claims": [
    { "citation": 1, "value": "40", "unit": "students" },
    { "citation": 2, "value": "30", "unit": "students" }
  ]
}
```

| Field | What to send |
|---|---|
| `kind` | `"number"`, `"date"` or `"text"`, the same for all claims |
| `claims` | Two or more, each from a different document. Only the documents that disagree, not every citation. |
| `citation` | The `number` of the source in `citations` |
| `value` | Always a text. A number has only digits, with a point for decimals: `"84000.50"`. A date is `"2026-04-12"`. For `text`, one short sentence in the words of the document. |
| `unit` | For example `"students"`, `"JOD"`, `"%"` or `"days"`, in the language of the answer. null when there is none. |

- Check in the code that each value is really in the `passage` of its citation. The AI alone is not enough.
- Not sure, or only one side found: send `"conflict_details": null`. The screen then shows the yellow message. If one claim is wrong, the screen shows no cards at all.
- Do not say which document is right, newer or better. A person decides, never the AI.
- Save it with the reply, so `GET /conversations/{id}` returns it too. Old conversations can stay without it.
- The permission rule stays the same: when the user may no longer see one of the documents, `reply` is null.

## 4. The history of the filing requests

**Implemented in the backend.** `GET /approvals/history`, as described in `API.md`.

- It is sorted by `requested_at`, newest first, at most 50. The screen uses `status`, not the place in the list.
- The screen uses it (`HISTORY_IS_READY` is true)
- The screen has been tested with fake data and made-up replies. **Not yet with the real backend.**

## 5. Only one pending request for each document

**Implemented in the backend.**

- `POST /documents/{id}/suggest-folder` returns 200 with the warning `already_pending`, and `POST /approvals` returns 409. The screen shows the same message for both.
- The screen has been tested with fake data and made-up replies. **Not yet with the real backend.**
