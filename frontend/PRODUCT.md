# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

People who work at CAVT, the College of Advanced Vocational Training in Jordan:

- Documentation officers
- Managers
- Office staff

They work in Arabic or English. Many are not technical, some are older, and some have never used an AI tool. Assume they do not know chatbot words.

Secondary audience: hackathon judges, who will see the product on a projector on 4 January 2027.

## Product Purpose

The AI Documentation Officer is an internal tool, not a marketing website.

Main job: ask a question about CAVT's documents, get a correct answer, and check its source.

Other jobs:

- Classify documents: see which folder the AI suggests for a document
- Approve filing: a manager approves the folder or picks another one
- Follow up on letters: see which letters still need a reply

Success means that a first-time user finds the question box at once, and that anyone can go from an answer to the document behind it.

## Positioning

Every supported answer points to its evidence: the document, status, version, date, page and passage, when they are known. The product also says when documents disagree, when a scan is poor, and when nothing was found. The AI only suggests a folder; a manager decides.

## Operating Context

- Used at work, mostly on laptops and desktops, and also on tablets and phones
- Documents come from DIWAN and from the shared folders. The backend does not say yet which one a document came from.
- Documents, file names and reference numbers mix Arabic and English
- For the hackathon it is shown on a projector, so it must be readable from a distance

## Capabilities and Constraints

What works with the backend is described in `API.md`. If another file disagrees about the backend, `API.md` is right.

- Sign in with a username and password. A login lasts 8 hours, and a page refresh signs the user out.
- A question has at most 1000 characters
- Users only see documents they have permission for
- Only managers can decide on a filing request
- Filing is a simulation: no file is moved, and the screen says so
- `/pending` lists unanswered letters, not approvals

Not in the backend yet (see `BACKEND_REQUESTS.md`). Do not show these as working:

- Conversations saved on the server. Now they last until the user signs out or refreshes the page.
- Opening the original file, and the source name
- A list of all pending approvals. Now only requests made since signing in are shown.
- Rejecting a filing request
- Password recovery
- Knowing that a login is the user's first one, which the short tour needs

Limits for design work:

- Frontend only. The backend, AI, database, permissions and security belong to the team and do not change.
- Never show fake data with the real backend, and never simulate success
- No dead buttons. If the backend cannot do something, leave it out and report it.

Terms:

| English | Arabic |
|---|---|
| AI Documentation Officer | مسؤول التوثيق الذكي |
| New conversation | محادثة جديدة |
| Search conversations | البحث في المحادثات |
| Document classification | تصنيف المستندات |
| Filing approvals | اعتمادات الأرشفة |
| Pending letters | الكتب المعلقة |
| Sources | المصادر |

## Brand Commitments

- Name: CAVT, with the product name AI Documentation Officer / مسؤول التوثيق الذكي
- Personality: calm, professional and trustworthy, with one small friendly detail: the robot next to the greeting and under the newest answer. It is the only character.
- Voice: short, plain sentences. Arabic is natural and formal, not a word-by-word translation.
- Colors, fonts and layout are already decided in `design-prompt.txt`. Follow that file and do not replace them.
- Avoid a generic AI look, busy pages, and decoration that distracts from the answer

## Evidence on Hand

- `design-prompt.txt`: the full design specification, 39 sections
- `API.md`: the backend contract
- `BACKEND_REQUESTS.md`: what the backend still needs
- `roadmap.pdf`: the project plan. Where it differs from `API.md`, follow `API.md`.
- `src/fakeData.js` and `src/fakeUpcoming.js`: made-up examples for `npm run dev:fake`. They are not real CAVT documents.

Missing, so do not invent them:

- User feedback, usage numbers, accuracy numbers or testimonials

## Product Principles

1. The answer comes first. Everything else on the page stays quieter than it.
2. Every answer can be checked. Its source is one click away, and missing evidence is said clearly.
3. The AI suggests, people decide. A suggestion, an original document and a finished action never look the same.
4. Be honest about limits. Say when something failed, was not found or is only a simulation.
5. Clear for someone's first day. Important actions have words, not only icons.

## Accessibility & Inclusion

- Target: WCAG 2.2 AA in light and dark
- Arabic (right to left) and English (left to right) are equally important
- Readable text and strong contrast for older users
- Works with a keyboard, a screen reader, 200% zoom and reduced motion
- Click targets of about 44px where practical
- Status is always a word, never only a color
