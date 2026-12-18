# MedQueue — Hospital OPD Token Booking & Live Queue Backend

Spring Boot 4.2 / Java 21 REST API powering the **MedQueue** multi-doctor hospital Outpatient Department (OPD) token booking and real-time queue management system.

## Key Features

- **3-Tier Daily Token Quotas (per doctor, per day):**
  - `PREBOOK` (default **20**): Online advance booking for today or any future date.
  - `ONDAY` (default **5**): Locked on future dates and automatically unlocked on the appointment day (`LocalDate.now()`).
  - `OFFLINE` (default **5**): Front-desk walk-in tokens reserved for `RECEPTIONIST` and `ADMIN`.
- **Emergency Priority Triage:** Receptionists and Admins can issue `EMERGENCY` tokens for today that bypass the offline quota cap and jump immediately to **#1** in the doctor's live queue.
- **Deterministic Live Queue Ordering:** Every appointment for today enters the doctor's queue automatically, sorted by:
  1. `EMERGENCY` cases first
  2. Punctual `NORMAL` bookings by ascending `tokenNumber`
  3. Late re-entries (`missedReentry = true`) at the end of the line
- **1-Time Missed Call Re-Entry:** Missed (`UN_ATTENDED`) patients can re-enter at the back of today's queue **once** (via self-service or Receptionist). Repeated re-entry attempts are blocked (`409 Conflict`).
- **Doctor Switching & Flexible Schedules:** Receptionists can switch appointments in `BOOKED` or `UN_ATTENDED` status to another doctor with a fresh sequential token. Doctors and Admins can partially update hours, break windows, daily quotas, or pause bookings anytime via `PATCH`.
- **Multi-Patient Booking per Account:** Logged-in users can book tokens for themselves, family members, or friends (`Patient` → `User` is `@ManyToOne`; walk-ins require no user account). If patient `gender` is `"male"`, `pregnant` is automatically forced to `false`.
- **Privacy-First Queue Views:** Patient queue lookups and the unauthenticated Waiting Room TV board strip all patient names (`patientName = null`); only `DOCTOR`, `RECEPTIONIST`, and `ADMIN` see patient names.
- **Startup Admin Bootstrap:** `AdminSeeder` (`CommandLineRunner`) idempotently creates the initial `ADMIN` account on startup using environment variables.

## Tech Stack

- **Runtime:** Java 21, Spring Boot 4.2.0, Maven
- **Security:** Spring Security (stateless JWT via `jjwt 0.13.0`, BCrypt password hashing, `@EnableMethodSecurity`)
- **Database:** PostgreSQL 17+, Spring Data JPA / Hibernate (`open-in-view: false`)
- **API Docs:** OpenAPI / Swagger UI (`springdoc-openapi 3.2.1`)
- **Architecture:** Strict layered separation (`Controller → Service → Repository`) with centralized `GlobalExceptionHandler` and `StatusAuditLog` tracking.

## Prerequisites

- Java 21+ & Maven (or `./mvnw`)
- PostgreSQL 17+ **or** Docker Desktop

## Environment Configuration

Create `secret.env` in `patient-queue-backend/` (never commit this file to Git):

```properties
DB_URL=jdbc:postgresql://localhost:5222/med_click_db
DB_PASSWORD=your_db_password
JWT_KEY=replace-with-a-strong-secret-at-least-32-characters
ADMIN_EMAIL=admin@medqueue.com
ADMIN_PASSWORD=YourStrongAdminPassword123
ADMIN_NAME=Hospital Admin
```

> **Note:** `application.yml` intentionally defines **no fallback values** for `${DB_URL}`, `${DB_PASSWORD}`, `${JWT_KEY}`, `${ADMIN_EMAIL}`, `${ADMIN_PASSWORD}`, and `${ADMIN_NAME}`.

## Running Locally

### Option 1: Docker Compose (Recommended)

From `patient-queue-backend/`:

```powershell
# 1. Build the JAR
mvn clean package -DskipTests

# 2. Start PostgreSQL + Spring Boot API
docker compose up --build -d
```

- API base URL: `http://localhost:8080`
- Swagger UI: `http://localhost:8080/swagger-ui.html`
- Containerized PostgreSQL (host access): `localhost:5222`

### Option 2: Run Directly with Maven / IntelliJ

1. Ensure PostgreSQL is running and matches `DB_URL` / `DB_PASSWORD` in `secret.env`.
2. Start the application:
   ```powershell
   ./mvnw spring-boot:run
   ```

## REST API Reference

### Auth (`/api/auth`)
| Method | Endpoint | Access | Description |
|---|---|---|---|
| `POST` | `/api/auth/register` | Public | Register a new `PATIENT` user (`201 Created`, no token returned) |
| `POST` | `/api/auth/login` | Public | Authenticate and receive JWT + user profile |

### Doctors (`/api/doctors`)
| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/api/doctors?speciality=` | Public | List all doctors (optionally filtered by speciality) |
| `GET` | `/api/doctors/{id}` | Public | Get full doctor profile, timings, and daily quotas |
| `POST` | `/api/doctors` | `ADMIN` | Promote an existing `userId` to `DOCTOR` with unique room & default `20/5/5` schedule |
| `PATCH` | `/api/doctors/{id}/schedule` | `DOCTOR`, `ADMIN` | Partially update timings, break window, quotas, or `bookingAvailable` |
| `PATCH` | `/api/doctors/{id}/status?status=` | `DOCTOR`, `RECEPTIONIST`, `ADMIN` | Update duty status (`AVAILABLE`, `ON_BREAK`, `IN_EMERGENCY`, `OFF_DUTY`) |

### Appointments (`/api/appointments`)
| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/api/appointments/availability?doctorId=&date=` | Auth | Check remaining `PREBOOK`, `ONDAY`, and `OFFLINE` tokens |
| `POST` | `/api/appointments/prebook` | Auth | Book an advance online token |
| `POST` | `/api/appointments/onday` | Auth | Book a same-day online token (today only) |
| `POST` | `/api/appointments/offline` | `RECEPTIONIST`, `ADMIN` | Register a desk walk-in token |
| `POST` | `/api/appointments/emergency` | `RECEPTIONIST`, `ADMIN` | Issue today's emergency token (bypasses cap, jumps to #1) |
| `GET` | `/api/appointments/my` | Auth | List all appointments booked under the current account |
| `PATCH` | `/api/appointments/{id}/cancel?reason=` | Owner / Staff | Cancel a `BOOKED` or `UN_ATTENDED` appointment |
| `PATCH` | `/api/appointments/{id}/switch-doctor?newDoctorId=` | `RECEPTIONIST` | Reassign appointment to another doctor with a new token |

### Live Queue (`/api/queue`)
| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/api/queue/doctors/{doctorId}?date=` | Auth | Live ordered queue (`patientName` hidden for `PATIENT`) |
| `POST` | `/api/queue/doctors/{doctorId}/call-next` | `DOCTOR`, `ADMIN` | Move the highest-priority waiting token to `IN_CONSULTATION` |
| `PATCH` | `/api/queue/appointments/{appointmentId}/complete` | `DOCTOR`, `ADMIN` | Complete the active consultation |
| `PATCH` | `/api/queue/appointments/{appointmentId}/unattended` | `DOCTOR`, `RECEPTIONIST`, `ADMIN` | Mark a missed patient `UN_ATTENDED` |
| `POST` | `/api/queue/appointments/{appointmentId}/requeue-last` | Owner / Staff | 1-time re-entry to the end of today's queue |

### Notifications & Public TV Board
| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/api/notifications/my` | Auth | List account notifications (newest first) |
| `PATCH` | `/api/notifications/{id}/read` | Owner | Mark a notification as read |
| `GET` | `/api/audit-logs?appointmentId=` | `ADMIN` | View appointment status audit trail (all logs newest-first, or one appointment chronologically) |
| `GET` | `/api/public/waiting-board` | Public | Anonymized live waiting room board across all doctors (zero PII) |

## CORS & Frontend Integration

`SecurityConfig` allows requests from `http://localhost:5173` (`GET`, `POST`, `PUT`, `PATCH`, `DELETE`, `OPTIONS`) with `Authorization` and `Content-Type` headers.

## Project Structure

```text
patient-queue-backend/
├── src/main/java/com/clinic/queue/
│   ├── config/        # SecurityConfig, AdminSeeder
│   ├── controller/    # 7 REST controllers (no repository access)
│   ├── dtos/          # Java record request/response DTOs
│   ├── entity/        # 7 JPA entities
│   ├── enums/         # Role, Speciality, DoctorStatus, SlotBucket, CriticalLevel, etc.
│   ├── exception/     # GlobalExceptionHandler & domain exceptions
│   ├── mapper/        # Static DTO mappers
│   ├── repository/    # 7 Spring Data JPA repositories
│   ├── security/      # JwtService, JwtFilter, UserPrinciple, CustomUserDetailService
│   └── service/       # Business logic & transactional boundaries
├── src/main/resources/application.yml
├── Dockerfile
└── docker-compose.yaml
```
