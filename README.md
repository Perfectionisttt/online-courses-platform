# Online Courses Platform — Backend API

A professional online courses platform backend built with **.NET 10**, **Clean Architecture** and **CQRS (MediatR)**. Instructors publish courses made of sections and video lessons; students enroll, track lesson progress, review courses and earn verifiable certificates at 100% completion.

> **Note on payments:** there is no payment step in this version — enrollment is direct/immediate even for paid courses. Price is stored and reported (admin revenue is the sum of course prices over enrollments), so a payment provider (Stripe/Paymob/…) can be plugged into the enroll flow later without changing the rest of the system.

## Features

- **Auth** — register as Student or Instructor, login, JWT bearer tokens, PBKDF2-SHA256 password hashing (BCL only), role policies (`AdminOnly`, `InstructorOnly`, `StudentOnly`, `InstructorOrAdmin`)
- **Catalog** — categories, published-course listing with search / category / level filters, sorting (`newest | price | rating`) and paging; course cards carry lessons count, total duration, enrollments, average rating
- **Course authoring** — instructors manage only their own courses/sections/lessons (admins any); courses start as **Draft** and are published/unpublished explicitly; drafts are invisible to the public and students (404, not leaked)
- **Learning** — direct enrollment (once per course), lesson complete/incomplete, progress % = completed ÷ total lessons
- **Certificates** — auto-issued at 100% with a unique code (`OC-XXXXXXXX`), public verify-by-code endpoint; never revoked
- **Reviews** — one per enrolled student per course, 1–5 stars
- **Admin** — category management, platform stats (users, courses, enrollments, revenue)
- **Platform** — FluentValidation + MediatR pipeline behaviors (validation/logging), Result/Error pattern mapped to ProblemDetails, Swagger always on, `/health`, CORS allow-all, SPA static-file serving from `wwwroot` for single-site deployment

## Architecture

```mermaid
flowchart LR
    subgraph Api["OnlineCourses.Api"]
        C[Controllers] --> M[MediatR]
        MW[Exception middleware]
        JWT[JWT auth + policies]
    end
    subgraph App["OnlineCourses.Application"]
        M --> H[Command/Query handlers]
        H --> V[FluentValidation pipeline]
        H --> I[IApplicationDbContext]
    end
    subgraph Infra["OnlineCourses.Infrastructure"]
        I --> EF[EF Core DbContext]
        EF --> DB[(SQLite / SQL Server / InMemory)]
        SEC[PBKDF2 + JWT generator]
        SEED[DbInitializer seed]
    end
    subgraph Dom["OnlineCourses.Domain"]
        E[Entities + enums]
        R[Result / Error]
    end
    App --> Dom
    Infra --> App
    Api --> App
    Api --> Infra
```

| Project | Responsibility |
|---|---|
| `src/OnlineCourses.Domain` | Entities, enums, `BaseEntity`, Result/Error, `DomainException`. No dependencies. |
| `src/OnlineCourses.Application` | CQRS features (Auth, Categories, Courses, Enrollments, Reviews, Certificates, Admin), DTOs, validators, pipeline behaviors, interfaces. |
| `src/OnlineCourses.Infrastructure` | EF Core persistence (Fluent configurations), provider switch, repositories/UnitOfWork, PBKDF2 hasher, JWT generator, idempotent seed. |
| `src/OnlineCourses.Api` | Thin controllers, JWT + role policies, Swagger, exception middleware, SPA fallback, `Program.cs`. |
| `tests/OnlineCourses.UnitTests` | xUnit v3 handler tests over EF Core InMemory (17 tests). |

## Business rules

- Only **Published** courses are visible to the public/students; the owner instructor and admins also see drafts.
- Instructors manage **only their own** courses/sections/lessons; admins manage any.
- One enrollment per student per course (duplicate → `409 Conflict`); enrolling in a draft → `404`.
- Progress % = completed lessons ÷ total lessons. At 100% a certificate is auto-issued with a unique `OC-XXXXXXXX` code.
- One review per student per course, enrolled students only.
- Lesson complete/incomplete only for enrolled students, only lessons of that course.
- A course with enrollments cannot be deleted (`409`) — unpublish it instead. A category with courses cannot be deleted (`409`).

## API endpoints

Base URL (local): `http://localhost:5098` · Swagger UI: `/swagger` · Health: `GET /health`

| Method | Route | Auth | Description |
|---|---|---|---|
| POST | `/api/auth/register` | public | Register `{fullName,email,password,role:"Student"\|"Instructor"}` → `{userId,email,fullName,role,token}` |
| POST | `/api/auth/login` | public | Login `{email,password}` → same shape |
| GET | `/api/categories` | public | `[{id,name,description,coursesCount}]` |
| POST | `/api/categories` | Admin | Create category `{name,description}` |
| PUT | `/api/categories/{id}` | Admin | Update category |
| DELETE | `/api/categories/{id}` | Admin | Delete (409 if it has courses) |
| GET | `/api/courses?search=&categoryId=&level=&sortBy=newest\|price\|rating&pageNumber=1&pageSize=12` | public | Paged published courses `{items,pageNumber,pageSize,totalCount,totalPages}` |
| GET | `/api/courses/{id}` | public* | Course detail + ordered sections/lessons (*drafts: owner/admin only) |
| GET | `/api/courses/my` | Instructor/Admin | Own courses incl. drafts (admin: all) |
| POST | `/api/courses` | Instructor/Admin | Create course (Draft) `{title,description,price,level,thumbnailUrl,categoryId}` |
| PUT | `/api/courses/{id}` | owner/Admin | Update course |
| DELETE | `/api/courses/{id}` | owner/Admin | Delete (409 if enrollments exist) |
| POST | `/api/courses/{id}/publish` | owner/Admin | Publish course |
| POST | `/api/courses/{id}/unpublish` | owner/Admin | Unpublish course |
| POST | `/api/courses/{courseId}/sections` | owner/Admin | Create section `{title,order}` |
| PUT | `/api/courses/{courseId}/sections/{sectionId}` | owner/Admin | Update section |
| DELETE | `/api/courses/{courseId}/sections/{sectionId}` | owner/Admin | Delete section (lessons cascade) |
| POST | `/api/courses/{courseId}/sections/{sectionId}/lessons` | owner/Admin | Create lesson `{title,videoUrl,durationMinutes,order,isPreview}` |
| PUT | `/api/courses/{courseId}/sections/{sectionId}/lessons/{lessonId}` | owner/Admin | Update lesson |
| DELETE | `/api/courses/{courseId}/sections/{sectionId}/lessons/{lessonId}` | owner/Admin | Delete lesson |
| POST | `/api/enrollments/{courseId}` | Student | Enroll (direct, no payment) → enrollment with progress |
| GET | `/api/enrollments/my` | Student | My enrollments |
| GET | `/api/enrollments/my/{courseId}` | Student | My enrollment + `completedLessonIds` (404 if not enrolled) |
| POST | `/api/enrollments/my/{courseId}/lessons/{lessonId}/complete` | Student | Mark complete → `{progressPercent,completedLessons,totalLessons,certificateCode}` |
| POST | `/api/enrollments/my/{courseId}/lessons/{lessonId}/incomplete` | Student | Mark incomplete → same shape |
| GET | `/api/courses/{courseId}/reviews` | public | `[{id,studentName,rating,comment,createdAtUtc}]` |
| POST | `/api/courses/{courseId}/reviews` | Student (enrolled) | Create review `{rating,comment}` |
| GET | `/api/certificates/my` | authenticated | My certificates |
| GET | `/api/certificates/verify/{code}` | public | Verify certificate → `{code,studentName,courseTitle,issuedAtUtc,valid:true}` or 404 |
| GET | `/api/admin/stats` | Admin | `{totalUsers,totalStudents,totalInstructors,totalCourses,publishedCourses,totalEnrollments,totalRevenue}` |
| GET | `/health` | public | Health check |

Errors use RFC 7807 ProblemDetails: `400` validation, `401` unauthorized, `403` forbidden, `404` not found, `409` conflict.

## Run locally

Requirements: .NET 10 SDK. SQLite is the default provider — zero setup, the database file (`onlinecourses.db`) is created and seeded on first run.

```bash
dotnet run --project src/OnlineCourses.Api
# API:     http://localhost:5098
# Swagger: http://localhost:5098/swagger
```

Run the tests:

```bash
dotnet test OnlineCourses.slnx
```

### Seed accounts

Seeded idempotently on startup, together with 5 categories, 6 published courses (ASP.NET Core Web API, Angular from Zero, C# Fundamentals — free, SQL Server Essentials, Clean Architecture in .NET, Python for Data Science), 1 draft course, enrollments with partial progress and a few reviews. Lesson videos are placeholder YouTube embeds and thumbnails are `picsum.photos` seeds — replace them with real content.

| Role | Email | Password |
|---|---|---|
| Admin | `admin@courses.local` | `Admin123!` |
| Instructor | `instructor1@courses.local` | `Instructor123!` |
| Instructor | `instructor2@courses.local` | `Instructor123!` |
| Student | `student@courses.local` | `Student123!` |
| Student | `student2@courses.local` | `Student123!` |
| Student | `student3@courses.local` | `Student123!` |

The main student (`student@courses.local`) is enrolled in ASP.NET Core Web API and C# Fundamentals with some lessons already completed.

## Configuration

`src/OnlineCourses.Api/appsettings.json`:

```jsonc
{
  "ConnectionStrings": { "DefaultConnection": "Data Source=onlinecourses.db" },
  "Database": { "Provider": "Sqlite" },          // Sqlite | SqlServer | InMemory
  "Jwt": {
    "Key": "DEV-ONLY-PLACEHOLDER-KEY-CHANGE-ME-IN-PRODUCTION-0123456789",
    "Issuer": "OnlineCourses",
    "Audience": "OnlineCoursesClients",
    "ExpiryMinutes": 120
  }
}
```

> ⚠️ **Change `Jwt:Key` in production** (environment variable `Jwt__Key`). The shipped value is a public placeholder — anyone who knows it can forge admin tokens.

Switching to SQL Server: set `Database:Provider` to `SqlServer` and `ConnectionStrings:DefaultConnection` to your SQL Server connection string (env vars `Database__Provider`, `ConnectionStrings__DefaultConnection`). Schema is created with `EnsureCreated` for the zero-setup experience; for a long-lived production SQL Server database, switch to EF Core migrations.

## Docker

```bash
docker compose up --build
# API: http://localhost:8080  (SQL Server 2022 alongside, data in a named volume)
```

## Deployment (single-site, e.g. MonsterASP.NET)

The API can serve the built frontend from `wwwroot` (static files + fallback to `index.html` for client routing; `/api/*` is matched first), so the whole platform deploys as **one site**:

1. Build the frontend and copy its output into `src/OnlineCourses.Api/wwwroot/` (so `wwwroot/index.html` exists).
2. `dotnet publish src/OnlineCourses.Api -c Release -o publish`
3. Upload the publish output to the host (MonsterASP free hosting works: SQLite default, no database server needed; enable the free Let's Encrypt HTTPS).
4. Set a real `Jwt__Key` in the host's environment/settings. Swagger stays on at `/swagger` for this portfolio deployment — disable it in `Program.cs` if unwanted.

To use the host's SQL Server instead of SQLite, set `Database__Provider=SqlServer` and the connection string as above.

## Design decisions

- **Clean Architecture + CQRS** mirroring the ClinicBooking reference project: thin controllers → MediatR → handlers → `IApplicationDbContext`; domain has zero dependencies.
- **Result/Error pattern** instead of exceptions for expected business failures; one place maps errors to HTTP status codes. FluentValidation runs in the MediatR pipeline, so handlers assume valid input.
- **No payment yet** — direct enrollment (see note at the top). Price/revenue are modeled so payments can be added at the enroll boundary.
- **Drafts return 404** to everyone except owner/admin, so unpublished content is not leaked.
- **Certificates are never revoked**: un-completing a lesson after earning one keeps the certificate (and its code is still returned by progress endpoints).
- **Progress rows**: a `LessonProgress` row exists ⇔ lesson completed (unique per enrollment+lesson); un-completing deletes the row.
- **Catalog sorting in memory** after filtering (rating sort needs computed averages; catalog is small). Swap for SQL-side aggregates if it grows.
- **PBKDF2-SHA256** (100k iterations, per-password salt) using only the BCL — no extra auth dependency. Enums are stored as strings in the database for readability.
