### Entities and attributes

- **users**: id (PK), email (unique), password_hash, full_name, phone, role, is_active, created_at
- **specialties**: id (PK), name (unique), avg_duration_min
- **doctor_profiles**: user_id (PK, FK), specialty_id (FK), office_label
- **visit_reasons**: id (PK), code (unique), label, duration_min, is_priority
- **consultation_days**: id (PK), doctor_id (FK), created_by (FK), day_date, start_time, end_time, status, created_at
- **tickets**: id (PK), consultation_day_id (FK), patient_id (FK, nullable), walk_in_name, reason_id (FK), ticket_number, status, duration_min, queue_position, estimated_time, qr_token (unique), created_at, called_at, started_at, ended_at
- **ticket_status_history**: id (PK), ticket_id (FK), from_status, to_status, changed_by (FK), changed_at

### Relationships and cardinalities

- User 1 — 0..1 DoctorProfile
- Specialty 1 — 0..* DoctorProfile
- User (doctor) 1 — 0..* ConsultationDay
- User (secretary) 1 — 0..* ConsultationDay
- ConsultationDay 1 — 0..* Ticket
- User (patient) 1 — 0..* Ticket
- VisitReason 1 — 0..* Ticket
- Ticket 1 — 1..* TicketStatusHistory
- User 1 — 0..* TicketStatusHistory

### Foreign key constraints

|Foreign key|References|On delete|
|---|---|---|
|doctor_profiles.user_id|users.id|CASCADE|
|doctor_profiles.specialty_id|specialties.id|RESTRICT|
|consultation_days.doctor_id|users.id|RESTRICT|
|consultation_days.created_by|users.id|RESTRICT|
|tickets.consultation_day_id|consultation_days.id|CASCADE|
|tickets.patient_id|users.id|RESTRICT|
|tickets.reason_id|visit_reasons.id|RESTRICT|
|ticket_status_history.ticket_id|tickets.id|CASCADE|
|ticket_status_history.changed_by|users.id|RESTRICT|




```mermaid
classDiagram
    direction LR

    class User {
        +int id PK
        +string email UK
        +string password_hash
        +string full_name
        +string phone
        +Role role
        +bool is_active
        +datetime created_at
        +verify_password(plain) bool
        +has_role(role) bool
    }

    class Specialty {
        +int id PK
        +string name UK
        +int avg_duration_min
    }

    class DoctorProfile {
        +int user_id PK, FK
        +int specialty_id FK
        +string office_label
    }

    class VisitReason {
        +int id PK
        +string code UK
        +string label
        +int duration_min
        +bool is_priority
    }

    class ConsultationDay {
        +int id PK
        +int doctor_id FK
        +int created_by FK
        +date day_date
        +time start_time
        +time end_time
        +DayStatus status
        +datetime created_at
        +is_open() bool
    }

    class Ticket {
        +int id PK
        +int consultation_day_id FK
        +int patient_id FK, nullable
        +string walk_in_name nullable
        +int reason_id FK
        +int ticket_number
        +TicketStatus status
        +int duration_min
        +int queue_position
        +datetime estimated_time
        +int delay_min default 0
        +string qr_token UK
        +datetime created_at
        +datetime called_at nullable
        +datetime started_at nullable
        +datetime ended_at nullable
        +can_transition_to(new_status) bool
        +transition_to(new_status, actor) void
        +is_late() bool
    }

    class TicketStatusHistory {
        +int id PK
        +int ticket_id FK
        +TicketStatus from_status nullable
        +TicketStatus to_status
        +int changed_by FK
        +datetime changed_at
    }

    class Role {
        <<enumeration>>
        PATIENT
        SECRETARY
        DOCTOR
    }

    class DayStatus {
        <<enumeration>>
        PLANNED
        OPEN
        CLOSED
    }

    class TicketStatus {
        <<enumeration>>
        EN_ATTENTE
        APPELE
        EN_CONSULTATION
        TERMINE
        ABSENT
    }

    %% Relationships (composition = ON DELETE CASCADE, arrow = RESTRICT)
    User "1" *-- "0..1" DoctorProfile : has profile
    Specialty "1" --> "0..*" DoctorProfile : classifies
    User "1" --> "0..*" ConsultationDay : doctor_id
    User "1" --> "0..*" ConsultationDay : created_by (secretary)
    ConsultationDay "1" *-- "0..*" Ticket : contains
    User "1" --> "0..*" Ticket : patient_id
    VisitReason "1" --> "0..*" Ticket : reason_id
    Ticket "1" *-- "1..*" TicketStatusHistory : history
    User "1" --> "0..*" TicketStatusHistory : changed_by

    %% Enum usage
    User ..> Role
    ConsultationDay ..> DayStatus
    Ticket ..> TicketStatus
    TicketStatusHistory ..> TicketStatus

    %% Constraints
    note for Ticket "UNIQUE (consultation_day_id, ticket_number). Partial UNIQUE (consultation_day_id, patient_id) where status is EN_ATTENTE, APPELE or EN_CONSULTATION: one active ticket per patient per day. CHECK: patient_id or walk_in_name must be set."
    note for TicketStatusHistory "from_status is NULL on the first row (ticket creation)."
 ```
