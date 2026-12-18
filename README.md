# MedQueue — Hospital OPD Token Booking & Live Queue

**MedQueue** is a full-stack multi-doctor hospital Outpatient Department (OPD) token booking and real-time queue management platform built with **Spring Boot 4.2 / Java 21 / PostgreSQL 17** and **React 19 / Vite 8 / Tailwind CSS v4**.

Instead of rigid 10-minute slots that break down whenever a consultation runs long, MedQueue uses **sequential daily doctor tokens**, **3-tier daily quotas** (`Pre-Book`, `On-Day`, `Walk-In`), **priority emergency triage**, **one-time missed-call re-entry**, and **privacy-first waiting room displays**.

---

## Portals Overview

### 1. Sign In & Account Registration (`/login`)

Every role—**Patient**, **Receptionist**, **Doctor**, and **Admin**—signs in through a single entry point and is automatically routed to their dedicated portal. New patients can create an account in seconds, and visitors can open the public Waiting Room TV display without signing in.

![MedQueue Sign In Portal](docs/screenshots/login-portal.png)

---

### 2. Patient Portal (`/patient`)

Designed for patients and family caregivers to discover outpatient specialists, check live token progress, and book visits without clutter:

- **Live Specialist Directory:** Filter doctors by department (`General Medicine`, `Cardiology`, `Pediatrics`, `Orthopedics`, `Dermatology`) and pick any visit date. Each doctor card displays live duty status, room number, consultation fee, current `Now Serving` / `Next` tokens, and remaining `Pre-Book` / `On-Day` quotas.
- **Focused Booking Modal:** Clicking **Book Token** opens a dedicated booking dialog supporting **Online Pre-Book** and **Same-Day** tiers, saved family profiles (book for yourself, parents, or friends under one account), and automatic clinical care flags.
- **My Tokens & Alerts:** View active bookings, cancel tokens before consultation, read real-time alerts, and use a **one-time free re-entry** banner to rejoin the end of today's queue if a call is missed.
- **Strict Privacy:** Patient queue previews hide all other patients' names.

![MedQueue Patient Portal](docs/screenshots/patient-portal.png)

**Focused Token Booking Modal:**

![MedQueue Book Token Modal](docs/screenshots/book-token-modal.png)

---

### 3. Receptionist Portal (`/reception`)

Built for front-desk staff managing high-volume walk-ins, urgent triage, and day-to-day queue adjustments across all doctors:

- **Full-Width Live Ordered Queue:** Switch between doctors instantly and view the exact serving order—`Emergency` cases at the top, followed by punctual tokens, followed by late re-entries at the back.
- **Walk-In & Emergency Triage:** Dedicated **+ Walk-In Token** (uses the doctor's daily offline quota) and **+ Emergency Token** (bypasses the daily offline cap, forces today's date, and jumps immediately to **#1** in the doctor's queue) dialogs requiring no patient account.
- **Front-Desk Queue Controls:** Update doctor duty status, mark unattended patients, trigger one-time missed re-entry, and **Switch Doctor** (exclusively restricted to `RECEPTIONIST`) to reassign a waiting or missed patient to another available doctor with a fresh token.

![MedQueue Receptionist Portal](docs/screenshots/reception-portal.png)

---

### 4. Doctor Portal (`/doctor`)

A calm, distraction-free consultation console centered on the patient currently in the room:

- **Duty Status Control:** Toggle real-time availability (`Available`, `On Break`, `Emergency`, `Off Duty`) directly from the header—immediately reflected across the Patient Portal, Reception Desk, and lobby TV.
- **Now Serving Stage:** High-contrast consultation hero showing the active token and patient details with one-click **Complete Consultation**, **Mark Unattended**, and **Call Next Patient** (automatically selecting the highest-priority waiting patient via the deterministic queue order).
- **Up Next, Waiting & Unattended Lists:** Clear visibility into who is next in line (highlighting emergencies and late re-entries) without clutter.
- **Schedule & Daily Quotas Modal:** Partially update clinic hours, break windows, daily `Pre-Book` / `On-Day` / `Walk-In` quotas, or pause new bookings anytime.

![MedQueue Doctor Portal](docs/screenshots/doctor-portal.png)

---

### 5. Admin Portal (`/admin`)

Centralized hospital operations portal for onboarding doctors and auditing every queue state change:

- **Doctors Roster & Onboarding:** Click **+ Add Doctor** to promote a registered staff account into a doctor profile with a unique room number, department, qualification, fee, consultation hours, and default `20 / 5 / 5` daily quotas. Update any doctor's duty status directly from the roster.
- **Activity History (Audit Logs):** Inspect the complete append-only `status_audit_logs` trail—showing every `fromStatus → toStatus` transition, acting user email, note, and timestamp—with instant filtering by Appointment `#`.
- **Cross-Portal Access:** Navigate cleanly to Reception Desk, Doctor Console, Patient View, or Waiting Room TV from the sidebar rail.

![MedQueue Admin Portal](docs/screenshots/admin-portal.png)

---

### 6. Public Waiting Room TV Display (`/tv`)

An unauthenticated, high-contrast dark display designed for clinic lobby screens:

- **Auto-Refreshes Live:** Polls every 5 seconds with a live clock and displays every doctor's room, **Now Serving** token, **Next Up** token (highlighted in crimson when an emergency is next), and upcoming waiting tokens.
- **Zero Patient PII:** Never displays patient names, phone numbers, or personal details—only anonymized token numbers.

![MedQueue Public Waiting Room TV Display](docs/screenshots/waiting-room-tv.png)

---

## Core Queue & Business Rules

| Rule | Behavior |
|---|---|
| **3-Tier Daily Token Quotas** | Per doctor, per day: **20 Pre-Book** (today/future), **5 On-Day** (unlocked only on the visit date), **5 Walk-In** (`RECEPTIONIST` / `ADMIN` only). |
| **Emergency Triage** | `RECEPTIONIST` / `ADMIN` only. Forces today's date, bypasses the offline cap, keeps sequential token numbering, and jumps to **#1** in the queue. |
| **Deterministic Queue Order** | Waiting tokens are always ordered by: **1)** `EMERGENCY` first → **2)** punctual patients before missed re-entries → **3)** ascending `tokenNumber`. |
| **1-Time Missed Re-Entry** | `UN_ATTENDED` patients can rejoin the end of today's queue strictly **once**; repeat attempts are rejected. |
| **Doctor Switching** | Restricted exclusively to `RECEPTIONIST` for `BOOKED` or `UN_ATTENDED` appointments, issuing the next sequential token under the new doctor. |

---

## Running Locally

### 1. Start the Backend (Docker Compose)

See full backend setup, environment variables, and 23-endpoint API reference in [patient-queue-backend/README.md](patient-queue-backend/README.md).

```powershell
cd patient-queue-backend
.\mvnw.cmd clean package -DskipTests
docker compose up --build -d
```

- Backend API: `http://localhost:8080`
- Swagger UI: `http://localhost:8080/swagger-ui.html`

### 2. Start the Frontend (Vite)

```powershell
cd frontend
npm install
npm run dev
```

- Frontend App: `http://localhost:5173`

---

## Repository Layout

```text
PatientQueueApp/
├── docs/screenshots/          # High-resolution portal screenshots
├── patient-queue-backend/     # Spring Boot 4.2 / Java 21 / PostgreSQL 17 REST API
├── frontend/                  # React 19 / Vite 8 / Tailwind CSS v4 application
└── README.md                  # Full project & portal guide
```
