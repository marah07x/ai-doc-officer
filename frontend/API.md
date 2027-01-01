# Backend API

The real backend details, read from Marah's code on 30 December 2026 (commit `d5036b2`). If `roadmap.pdf` says something different, follow this file.

The screen calls `/api/...`. The proxy in `vite.config.js` removes `/api` and sends the call to `http://localhost:8000`.
Every call except `/login` needs the header `Authorization: Bearer <token>`.
A 401 means the user must log in again.
404 means "does not exist" or "you may not see it", with the same message for both.

## POST /login

- Send JSON: `{"username": "...", "password": "..."}`
- Returns JSON with the token in `token`. It works for 8 hours.
- 401: wrong username or password

## GET /me

- Returns `{"id", "username", "role_id", "role", "is_admin", "department"}`
- `role_id` 1 is a manager (the first role in `db/seed.sql`). The screen only uses it to choose what to show. The backend itself decides who may approve.
- `is_admin` is true for an admin. Admins decide about filing requests like managers. Only they get the pages Employees, Departments and Upload.
- In real mode, the username at the top comes from here.

## POST /ask

- Send `{"question": "..."}`, at most 1000 characters. For a follow-up question, also send `"conversation_id": 12`. The AI then reads the last 3 questions of that conversation.
- Returns `{"answer", "found", "citations", "conflict", "other_versions", "warnings", "conversation_id"}`
- The question and the reply are saved. Without a `conversation_id`, a new conversation starts, and its id comes back.
- `citations` is a list of `{number, document_id, title, status, version, version_label, date, page, passage, source}`
- Citation numbers can skip, for example 1, 2, 3, 5. Match `[5]` in the answer to the citation with `number` 5, not to the fifth one in the list. One pair of brackets can hold several numbers, like `[1, 3]`.
- The same document can be cited more than once, with different numbers
- `source` is `"DIWAN"`, `"Shared folders"` or null
- `version_label` is a text like `"0.2"`, for CAVT's own files. They have no `version`. Show the label if there is one, or else `version`.
- `status` can be `"unknown"`: the document does not say if it is approved
- `version`, `version_label` and `page` can be null (Word files have no page), and `date` can be the text `"None"`. Do not show what is missing.
- `other_versions` is a list of `{document_id, title, status, version, date}`
- Nothing found: `found` is false, the message is in `answer`, and there are no sources
- AI unavailable: `found` is false, there are no sources, and `warnings` is `["llm_unavailable"]`. Nothing is saved, and `conversation_id` is the one that was sent, or null. Show only that message.
- 404: the conversation does not exist, or belongs to another user

### The warnings

| Code | Comes from | Meaning |
|---|---|---|
| `documents_disagree` | `/ask` | Two documents say different things. `conflict` is then true too. |
| `low_quality_scan` | `/ask` | A source is a badly read scan |
| `draft_source` | `/ask` | A source is a draft. The answer text already ends with a note about it. |
| `status_not_stated` | `/ask` | A source does not say if it is approved. The answer text already ends with a note about it. |
| `already_pending` | `suggest-folder` | The document already has a pending request |
| `llm_unavailable` | `/ask`, `suggest-folder`, `/follow-up` | The AI did not answer |
| `no_clear_folder` | `suggest-folder` | The AI is not sure |
| `suggestion_not_in_guide` | `suggest-folder` | The AI suggested something that is not in the filing guide |

The notes in the answer start with `Note:` or `ملاحظة:`. The note stays in the answer, and the screen also says it above the answer. A code that is not in this table gets a general sentence, never the code itself.

## The chat history

Every user only gets their own conversations. Times are in UTC.

### GET /conversations

- Returns a list of `{"id", "title", "updated_at"}`, newest first, at most 50. `title` is the first question.

### GET /conversations/{id}

- Returns `{"id", "title", "messages"}`
- `messages` is a list of `{question, asked_at, reply}`. `reply` is what `/ask` returned, without `conversation_id`.
- `reply` is null when the user may no longer see one of its documents. Say that the answer is no longer available.
- 404: the conversation does not exist, or belongs to another user

### GET /conversations/search?q=...

- Returns a list of `{"id", "title", "updated_at", "snippet"}`, at most 50
- Searches the questions, and the answers that are not hidden. For Arabic, أ, إ, آ and ا are the same letter, but ة and ه are not.

### DELETE /conversations/{id}

- Really deletes it. Returns `{"status": "deleted"}`
- 404: the conversation does not exist, or belongs to another user

## GET /documents

- Returns a list of `{"id", "title", "status"}`, only the documents this user may see
- `GET /documents/{id}` returns one of them, or 404. The screen does not use it.
- Documents that need filing have status `"unknown"`
- The status stays `"unknown"` after a decision

## GET /documents/{id}/file

- Returns the original file, not JSON. The name is in the header `Content-Disposition`.
- A PDF has the type `application/pdf`. A Word file comes as `application/octet-stream`.
- The permission is checked on every call
- 404: the document does not exist, this user may not see it, or its file is not there

## POST /documents/{id}/suggest-folder

- Returns `{"suggestion": {category, department, folder, tags, reason}, "approval_id", "status", "warnings"}`
- `tags` is a list
- A suggestion creates a pending approval
- When the document already has a pending request, it returns 200 and creates nothing: `{"suggestion": null, "approval_id": 12, "status": "pending", "warnings": ["already_pending"]}`. It can be the request of someone else, and the reply does not say whose.
- With another warning, `suggestion` and `approval_id` are null and `status` is missing
- 404: the document does not exist, or this user may not see it

## GET /approvals

- For managers and admins. Returns all requests that still wait for a decision, for the documents this user can read: a list of `{"approval_id", "document_id", "title", "folder", "status", "requested_by", "requested_at"}`
- `requested_by` and `requested_at` can be null
- A document has at most one pending request
- 403: not a manager or an admin

## POST /approvals

- Send `{"document_id", "suggested_folder"}`
- Returns `{"approval_id", "status"}`
- 400: the folder is not in the filing guide
- 404: the document does not exist, or this user may not see it
- 409: the document already has a pending request

## POST /approvals/{id}/decide

- Send `{}` to approve, `{"folder": "..."}` to change the folder, or `{"reject": true, "reason": "..."}` to reject. The reason can be left out, and has at most 300 characters.
- Returns `{"status", "folder", "write"}`. `status` is `"approved"`, `"overridden"` when a folder was sent, or `"rejected"`. After rejecting, `folder` is null.
- 400: `reject` and `folder` were both sent, or the folder is not in the filing guide. The request stays pending.
- 403: not a manager or an admin
- 404: no pending approval. It was already decided, its document can no longer be read, or it does not exist. The reply does not say which one, so the screen then loads `GET /approvals/history` and `GET /approvals` again.
- A manager can only decide about documents they can read. The fake backend returns 404 for another one; the code of the real backend is not checked.

## GET /approvals/history

**Implemented in the backend. The screen has not been tested with the real backend yet**, only with fake data and made-up replies. The same is true for `already_pending`, the 409 and the folder 400 above. `HISTORY_IS_READY` in `src/api.js` is true.

- Returns the newest 50 requests by `requested_at`, pending and decided ones together. Only `status` says which one is pending, never the place in the list.
- A list of `{"approval_id", "document_id", "title", "status", "suggested_folder", "final_folder", "requested_by", "requested_at", "decided_by", "decided_at", "reason"}`
- `status` is `"pending"`, `"approved"`, `"overridden"` or `"rejected"`
- `final_folder`, `decided_by`, `decided_at` and `reason` can be null
- An employee only gets their own requests. A manager and an admin get those of everyone.
- Everyone only gets documents they can still read
- It does not say whether the AI or a person picked the folder. The screen does not say it either.
- An older pending request can be missing, because there are at most 50. For managers and admins, `GET /approvals` has all pending ones.

## GET /follow-up

- Returns `{"needs_follow_up", "uncertain", "answered", "information_only", "warnings"}`
- `needs_follow_up` and `uncertain` are lists of `{document_id, ref, title, date, days_waiting, evidence, replies}`
- `replies` is a list of `{document_id, ref, date}`
- `days_waiting` and `evidence` can be null, and `date` can be the text `"None"`
- Every call uses the AI once
- AI unavailable: `warnings` is `["llm_unavailable"]`, `needs_follow_up` is empty, both numbers are 0, and `uncertain` holds ALL incoming letters, even answered ones. Show only the yellow message, with no lists and no numbers.

## Departments, employees and uploads

Read from the backend code in `api/admin.py`, `api/access.py` and `api/upload.py` on 1 January 2027. In `src/api.js`, `DEPARTMENTS_ARE_READY` and `UPLOAD_IS_READY` turn these on.

The rules:

- A user has one department, or none.
- A document can have a department, and it can be shared (`is_shared`). The two do not depend on each other. With none of them, only admins can open it.
- Employees and managers see the documents of their department and the shared ones. Without a department, they only see the shared ones.
- An admin sees every document. Being an admin is `is_admin`, not a role. A manager is not an admin.
- The backend checks this on every call, also for `/ask`, the chat history and the files. The screen only hides buttons.

A `department` is always `{"id", "name_en", "name_ar"}` or null. `name_ar` can be null.

| Call | What it does |
|---|---|
| `GET /me` | Also has `role` (`"manager"`, `"staff"`, `"finance"` or `"hr"`), `is_admin` and `department` |
| `GET /documents` | Each document has `department` and `is_shared` |
| `POST /ask` | Each citation has `department`, or null. The same in `GET /conversations/{id}`. |
| `GET /departments` | For everyone. A list of departments, by English name |
| `POST /departments` | Send `{"name_en", "name_ar"}`. `name_ar` can be left out. 201 with the department. 409: the name exists (capitals do not matter). 422: an empty name, or more than 100 characters |
| `PATCH /departments/{id}` | Send only the names that change. Returns the department. 404, 409, 422. An Arabic name can be changed but not removed: null keeps the old one. |
| `DELETE /departments/{id}` | 204 without a body. 404. 409: it still has employees or documents |
| `GET /users` | A list of `{"id", "username", "role", "is_admin", "department"}`, by username. There is no full name. |
| `PATCH /users/{id}` | Send `{"department_id"}`, or null for no department. Returns the user, in the same shape as in `GET /users`. 404. 422: no such department |
| `PATCH /documents/{id}` | Send only what changes of `{"department_id", "is_shared"}`. Returns the document. The change is for all versions of it. 404. 422: no such department |
| `POST /documents` | Multipart: `file`, `title`, `department_id` (leave out for none), `is_shared`, `status` (`draft` or `approved`). 201 with the document, after the file is read. 413: over 20 MB. 415: not a PDF or .docx. 422: see below |
| `DELETE /documents/{id}` | Only for an upload. 204 without a body. 404. 409: not an upload, or it has a filing request |

All of them are only for an admin, except the first four. Everyone else gets 403.

422 on an upload has one number for several problems. The screen reads `detail` to tell them apart: `The file could not be read`, `No text found...`, `No such department`, `A title is needed`.

Good to know:

- **The real backend does not send `is_admin` in `GET /users` and `PATCH /users/{id}` yet** (checked on 1 January 2027, `account()` in `api/admin.py`). The fake backend does. The screen works without it: it shows the role of everyone, and does not say who is an administrator or who will only see shared documents. Both need `true` or `false` in `is_admin`.
- A document can also be only for the managers of its department. The backend does not send that, so the line "People in ... can open it" can be too wide. Sharing such a document removes that limit for good.
- Sending `is_shared` can also give a department to other documents without one. So the screen only sends it when it changed.
- An upload has the status `draft` or `approved`. The screen only offers a filing suggestion for `unknown`, so never for an upload.

## Do not use /pending for approvals

`/pending` lists unanswered letters, not approvals.
