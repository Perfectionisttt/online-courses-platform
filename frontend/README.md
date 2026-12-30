# LearnHub — Frontend (Angular)

Online courses platform UI: browse/enroll/learn as a **Student**, publish courses as an
**Instructor**, manage everything as **Admin**. Standalone components + signals + reactive
forms, no UI library — a hand-crafted indigo/violet design system lives in `src/styles.scss`.

## Run locally

Prerequisites: Node 20+ (built with Node 24 / npm 10), and the backend API running.

```bash
npm install
npm start          # ng serve -> http://localhost:4200
```

In development the app calls the API at **http://localhost:5098/api**
(`src/environments/environment.ts`). Start the backend first, e.g. from the solution root:

```bash
dotnet run --project src/<ApiProject>   # must listen on http://localhost:5098
```

> The API must allow CORS from `http://localhost:4200` in development.

### Demo accounts (seeded by the backend, also clickable on the login page)

| Role       | Email                        | Password         |
|------------|------------------------------|------------------|
| Admin      | admin@courses.local          | Admin123!        |
| Instructor | instructor1@courses.local    | Instructor123!   |
| Student    | student@courses.local        | Student123!      |

## Build

```bash
npm run build      # production build -> dist/frontend/browser/
```

The production build swaps in `src/environments/environment.prod.ts` (see `fileReplacements`
in `angular.json`), so the API base URL becomes the **relative** `/api`.

## Deploy on MonsterASP (single site: API + Angular together)

Same arrangement as ClinicBooking — one MonsterASP website serves both:

1. `npm run build` here.
2. Publish the .NET API (`dotnet publish -c Release`).
3. Copy the **contents** of `dist/frontend/browser/` into the published API's `wwwroot/`
   folder (so `wwwroot/index.html`, `wwwroot/main-*.js`, … sit next to the API files).
   This includes `web.config`, which makes IIS serve `index.html` for unknown paths
   (Angular routing / refresh / deep links) while leaving `/api` and `/swagger` alone.
4. Upload/zip-deploy the whole publish folder to MonsterASP as usual.
5. The API must serve static files + a fallback for non-API routes
   (`app.UseStaticFiles()` and `app.MapFallbackToFile("index.html")` or equivalent),
   and Swagger/HTTPS settings are the backend's concern.

Because production uses relative `/api`, no CORS is needed in production and the same
build works on any domain. If you ever split the API onto a subdomain, change `apiUrl`
in `src/environments/environment.prod.ts` to the absolute API URL and rebuild
(and enable CORS for the frontend origin on the API).

## Project structure

```
src/
  environments/        environment.ts (dev, localhost:5098) / environment.prod.ts (/api)
  styles.scss          design system: CSS variables, buttons, cards, badges, progress, spinner
  app/
    app.config.ts      router + HttpClient with JWT/401 interceptors
    app.routes.ts      lazy-loaded routes + role guards
    core/              models.ts (API DTOs), auth.service, api.service (typed endpoints),
                       guards, interceptors (+ ProblemDetails error message), toast, youtube
    shared/            navbar (hamburger on mobile), footer, toasts, course-card, stars
    features/          home, courses, course-details, auth-pages (login/register),
                       my-learning, player (/learn/:courseId), certificates (+ public /verify),
                       instructor (my courses / course form / curriculum manager),
                       admin, not-found
public/web.config      IIS SPA fallback (excludes /api and /swagger)
```

## Notes for learning Angular (Mahmoud)

- **Signals** (`signal()`, `computed()`) hold page state — like observable properties;
  templates re-render automatically when they change. No manual change detection.
- **Standalone components**: each component lists its own `imports`; there are no NgModules.
- **Reactive forms** (`FormBuilder` + validators) power login/register and all CRUD forms.
- `core/api.service.ts` has one typed method per endpoint — components never build URLs.
- The JWT is kept in `localStorage` by `auth.service.ts` and attached by an interceptor;
  a 401 logs you out and redirects to login with a `returnUrl`.
