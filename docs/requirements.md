# DZ-MedQueue: Requirements Specification

## 1. Purpose

DZ-MedQueue is a real-time queue management application for a medical practice. A patient takes a ticket remotely and follows an estimated time of passage, instead of waiting for hours on site. The secretary and the doctor manage the queue from a dashboard.

## 2. Scope

**In scope (MVP):** authentication with roles, consultation day creation, online ticket taking, strict ticket state machine, cascade recalculation of estimated times, real-time dashboard for calling the next patient, QR code ticket, import of specialties and durations from a CSV.

**Out of scope:** SMS or email notifications, online payment, multi-clinic support, appointment booking in advance, medical records, native mobile app.

## 3. Actors

| Actor | Description |
|---|---|
| Patient | Registered user who takes a ticket and follows their position. |
| Secretary | Creates consultation days, registers walk-in patients and urgent cases, marks absences. |
| Doctor | Calls the next patient and starts and ends consultations. |
| System | Recalculates estimates, generates QR tokens, imports the CSV. |

## 4. Functional Requirements

### 4.1 Authentication and access control

| ID | Requirement | Priority |
|---|---|---|
| FR-01 | A user can register and log in with email and password. | Must |
| FR-02 | Authentication uses JWT tokens with a defined expiration time. | Must |
| FR-03 | Each user has exactly one role: `PATIENT`, `SECRETARY` or `DOCTOR`. | Must |
| FR-04 | Routes are protected server-side by role (RBAC). | Must |
| FR-05 | A patient can only view their own tickets (ownership check). | Must |
| FR-06 | A doctor account is linked to a profile (specialty, office label). | Must |

### 4.2 Consultation days

| ID | Requirement | Priority |
|---|---|---|
| FR-07 | A secretary or doctor can create a consultation day for a doctor, with a date, a start time and an end time. | Must |
| FR-08 | A consultation day has a status (`PLANNED`, `OPEN`, `CLOSED`). Tickets can only be taken on an open day. | Must |
| FR-09 | A user can list consultation days with filters (doctor, date, status). | Should |

### 4.3 Tickets

| ID | Requirement | Priority |
|---|---|---|
| FR-10 | A patient can take a ticket online by choosing a consultation day and a visit reason. | Must |
| FR-11 | A secretary can create a ticket for a walk-in patient without an account (name only). | Must |
| FR-12 | Each ticket receives a number that is unique within its consultation day, generated atomically. | Must |
| FR-13 | Each ticket has a unique signed QR token, rendered as a QR code. | Must |
| FR-14 | A patient can view their ticket, queue position and estimated time of passage. | Must |
| FR-15 | A patient can hold only one active ticket per consultation day. | Should |

### 4.4 Queue management

| ID | Requirement | Priority |
|---|---|---|
| FR-16 | The doctor or secretary can call the next patient. | Must |
| FR-17 | The doctor can start and end a consultation. | Must |
| FR-18 | The secretary or doctor can mark a patient as absent. | Must |
| FR-19 | An urgent ticket is inserted at the head of the queue. | Must |
| FR-20 | The dashboard shows the current queue and refreshes automatically (polling every few seconds). | Must |
| FR-21 | Every status change is recorded in a history (previous status, new status, author, timestamp). | Must |

### 4.5 Reference data

| ID | Requirement | Priority |
|---|---|---|
| FR-22 | Visit reasons have a code, a label, a standard duration and a priority flag. | Must |
| FR-23 | Specialties and their average durations are imported from a normalized CSV by the seed script. | Must |

## 5. Business Rules

### BR-01: Estimation by visit reason

| Reason | Duration | Priority |
|---|---|---|
| Contrôle | 10 min | normal |
| Consultation | 20 min | normal |
| Urgence | per reason definition | head of the queue |

The ticket stores its own `duration_min`, copied from the reason at creation.

### BR-02: Cascade recalculation

The estimated time of every following ticket is recalculated when:

- a patient is marked `ABSENT`;
- a patient is late (`delay_min` is set);
- an urgent ticket is inserted;
- a consultation ends earlier or later than planned.

The calculation is a pure function (no database access), so it can be unit tested.

### BR-03: Strict state machine

```
EN_ATTENTE -> APPELE -> EN_CONSULTATION -> TERMINE
EN_ATTENTE -> ABSENT
APPELE     -> ABSENT
```

Any other transition is illegal and returns **HTTP 409**. Terminal states are `TERMINE` and `ABSENT`.

### BR-04: Ticket number uniqueness

`(consultation_day_id, ticket_number)` is unique. Two patients can never get the same position, even under concurrent requests.

### BR-05: One active ticket per patient per day

A partial unique index prevents a patient from holding two tickets in `EN_ATTENTE`, `APPELE` or `EN_CONSULTATION` on the same day.

### BR-06: Identity of a ticket holder

A ticket has either a `patient_id` (registered patient) or a `walk_in_name` (walk-in). At least one must be set.

## 6. External Data and Integrations (free, no API key)

| ID | Requirement |
|---|---|
| EXT-01 | QR code generation for each ticket, without any paid service. |
| EXT-02 | Initial import of a normalized CSV of medical specialties and average durations. |
| EXT-03 | The import rejects invalid rows (empty name, non-numeric duration) and reports them. |

## 7. Non-Functional Requirements

### 7.1 Architecture and code quality

| ID | Requirement |
|---|---|
| NFR-01 | Backend in Python (FastAPI), frontend in React with Vite. |
| NFR-02 | Layered backend: Routes, Services (business logic), Models/Repositories. No complex logic in routes. |
| NFR-03 | PostgreSQL database hosted on Neon or Supabase, accessed through SQLAlchemy and Alembic migrations. |
| NFR-04 | Formatting and linting: `black` and `ruff` (backend), ESLint and Prettier (frontend). |
| NFR-05 | No secret in the code. Configuration through environment variables, with an up-to-date `.env.example`. |

### 7.2 Security

| ID | Requirement |
|---|---|
| NFR-06 | Passwords hashed with bcrypt or argon2. |
| NFR-07 | All inputs validated with Pydantic schemas (and on the frontend). |
| NFR-08 | No manual SQL string concatenation (ORM only). |
| NFR-09 | Strict CORS: only the deployed frontend URL and `localhost`. |
| NFR-10 | QR tokens are signed and cannot be forged. |

### 7.3 Performance and availability

| ID | Requirement |
|---|---|
| NFR-11 | Indexes on foreign keys and on columns used in `WHERE` / `ORDER BY`. |
| NFR-12 | No N+1 queries (`joinedload` / `selectinload`). |
| NFR-13 | The backend exposes `GET /health`. |
| NFR-14 | The frontend shows loading indicators and a clear waiting message during the free-tier cold start (about 30 s). |
| NFR-15 | The API errors (400, 401, 403, 404, 409, 422) are handled without crash or blank screen. |

### 7.4 Quality and delivery

| ID | Requirement |
|---|---|
| NFR-16 | At least 5 unit tests on pure business logic (state machine, cascade, tariffs of durations). |
| NFR-17 | At least 2 integration tests on critical endpoints, using a test database. |
| NFR-18 | GitHub Actions pipeline: lint, tests, frontend build. Green status badge in the README. |
| NFR-19 | Deployment on free plans only: Vercel (or equivalent), Render, Neon (or Supabase). |
| NFR-20 | Automatic API documentation available at `/docs`. |
| NFR-21 | Responsive interface, usable on mobile and desktop. |

## 8. Constraints

- Team of 3 students, 4 weeks, 2 sprints of 2 weeks.
- 100 % free tools and hosting, no credit card.
- Render's free filesystem is ephemeral: no uploaded files stored on it.
- Git workflow: feature branches, Pull Requests approved by another member, balanced contributions.

## 9. Acceptance Criteria

| Scenario | Expected result |
|---|---|
| Two patients take a ticket at the same instant | Two different ticket numbers, no duplicate. |
| A secretary marks a patient absent | All following estimated times are recalculated. |
| An urgent ticket is added | It appears at the head of the queue and the following times shift. |
| Someone calls an illegal transition (e.g. `TERMINE` to `APPELE`) | HTTP 409, ticket unchanged. |
| Patient A requests patient B's ticket | HTTP 403 or 404. |
| An unauthenticated user calls a protected route | HTTP 401. |
| A patient already has an active ticket that day and takes another | Request rejected (HTTP 409). |
| The Render service is asleep | The frontend shows a waiting message, then loads normally. |
| The CSV contains an invalid row | The row is rejected and listed in the import report. |

## 10. Traceability

| Deliverable | Covers |
|---|---|
| Use case diagram | FR-01 to FR-23 |
| Class diagram | BR-04, BR-05, BR-06, FR-21 |
| State-machine diagram | BR-03 |
| Activity diagram | BR-02 |
| Sequence diagram | FR-10, FR-12, FR-19 with recalculation |
| Deployment diagram | NFR-03, NFR-09, NFR-13, NFR-19 |

## 11. Assumptions and Open Points

- The values of `DayStatus` (`PLANNED`, `OPEN`, `CLOSED`) are assumed. Update them to match the code.
- The duration of the `Urgence` reason must be fixed in the seed data.
- "Real-time" is implemented with polling. WebSockets are a possible improvement, not part of the MVP.
- The late-patient rule is implemented through `delay_min`. Confirm who sets it (secretary or doctor).