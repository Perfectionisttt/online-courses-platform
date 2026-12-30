import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { ApiService } from '../core/api.service';
import { apiErrorMessage } from '../core/interceptors';
import { CourseDetails, EnrollmentDetails, Lesson, Section, formatDuration } from '../core/models';
import { ToastService } from '../core/toast.service';
import { youtubeEmbedUrl } from '../core/youtube';

/**
 * Lesson player for enrolled students: curriculum sidebar with completion
 * checkmarks, embedded YouTube video, mark complete/incomplete, progress bar,
 * and the certificate banner at 100%.
 */
@Component({
  selector: 'app-player',
  imports: [RouterLink],
  template: `
    <div class="container">
      @if (loading()) {
        <div class="spinner" aria-label="Loading course player"></div>
      } @else if (course(); as c) {
        <p class="crumbs">
          <a routerLink="/my-learning">My Learning</a> /
          <a [routerLink]="['/courses', c.id]">{{ c.title }}</a>
        </p>
        <h1 class="title">{{ c.title }}</h1>

        <!-- Progress header -->
        <div class="card progress-card">
          <div class="progress-row">
            <strong>{{ progressPercent() }}% complete</strong>
            <span>{{ completedCount() }}/{{ totalLessons() }} lessons</span>
          </div>
          <div class="progress"><div [style.width.%]="progressPercent()"></div></div>
        </div>

        @if (progressPercent() >= 100) {
          <div class="card cert-banner">
            <span class="cert-icon">🏆</span>
            <div class="grow">
              <h2>Course completed — congratulations!</h2>
              @if (certificateCode(); as code) {
                <p>Your certificate code: <code>{{ code }}</code></p>
              } @else {
                <p>Your certificate is ready in My Certificates.</p>
              }
            </div>
            <a class="btn light" routerLink="/my-certificates">View certificate</a>
          </div>
        }

        <div class="layout">
          <!-- Video + lesson actions -->
          <section class="main-col">
            @if (selectedLesson(); as lesson) {
              @if (embedUrl(); as url) {
                <div class="video-wrap">
                  <iframe [src]="url" [title]="lesson.title" allowfullscreen
                          allow="accelerometer; autoplay; encrypted-media; picture-in-picture"></iframe>
                </div>
              } @else {
                <div class="card no-embed">
                  <span class="big">🎬</span>
                  <p>This lesson's video cannot be embedded here.</p>
                  <a class="btn" [href]="lesson.videoUrl" target="_blank" rel="noopener">
                    Open video in a new tab ↗</a>
                </div>
              }
              <div class="lesson-head">
                <div class="grow">
                  <h2>{{ lesson.title }}</h2>
                  <p class="muted">{{ selectedSectionTitle() }} · ⏱ {{ duration(lesson.durationMinutes) }}</p>
                </div>
                @if (isCompleted(lesson.id)) {
                  <button type="button" class="btn ghost" [disabled]="saving()"
                          (click)="toggleComplete(lesson)">↩ Mark as not completed</button>
                } @else {
                  <button type="button" class="btn success" [disabled]="saving()"
                          (click)="toggleComplete(lesson)">✓ Mark as complete</button>
                }
              </div>
              <div class="lesson-nav">
                <button type="button" class="btn ghost small" [disabled]="!previousLesson()"
                        (click)="goTo(previousLesson())">← Previous lesson</button>
                <button type="button" class="btn ghost small" [disabled]="!nextLesson()"
                        (click)="goTo(nextLesson())">Next lesson →</button>
              </div>
            } @else {
              <div class="empty card"><span class="big">🗂️</span>
                This course has no lessons yet.</div>
            }
          </section>

          <!-- Curriculum sidebar -->
          <aside class="card sidebar">
            <button type="button" class="sidebar-toggle" (click)="sidebarOpen.update(v => !v)"
                    [attr.aria-expanded]="sidebarOpen()">
              📚 Course content {{ sidebarOpen() ? '▾' : '▸' }}
            </button>
            <div class="sidebar-body" [class.open]="sidebarOpen()">
              @for (section of sortedSections(); track section.id) {
                <h3>{{ section.title }}</h3>
                <ul>
                  @for (lesson of sortedLessons(section); track lesson.id) {
                    <li>
                      <button type="button" class="lesson-btn"
                              [class.active]="lesson.id === selectedLesson()?.id"
                              (click)="select(lesson, section)">
                        <span class="check" [class.done]="isCompleted(lesson.id)">
                          {{ isCompleted(lesson.id) ? '✓' : '▶' }}</span>
                        <span class="lesson-name">{{ lesson.title }}</span>
                        <span class="lesson-duration">{{ duration(lesson.durationMinutes) }}</span>
                      </button>
                    </li>
                  } @empty {
                    <li class="muted empty-section">No lessons yet.</li>
                  }
                </ul>
              }
            </div>
          </aside>
        </div>
      } @else {
        <div class="empty">
          <span class="big">🔒</span>
          <h1>Course unavailable</h1>
          <p>You may not be enrolled in this course yet.</p>
          <p><a class="btn" routerLink="/courses">Browse courses</a></p>
        </div>
      }
    </div>`,
  styles: [`
    .crumbs { color: var(--muted); margin: 26px 0 8px; font-size: 14px; overflow-wrap: anywhere; }
    .title { font-size: clamp(24px, 3.6vw, 34px); margin: 0 0 18px; letter-spacing: -.02em; }
    .progress-card { padding: 16px 20px; margin-bottom: 18px; }
    .progress-row { display: flex; justify-content: space-between; gap: 12px; margin-bottom: 9px; }
    .progress-row span { color: var(--muted); }
    .cert-banner { display: flex; align-items: center; gap: 18px; flex-wrap: wrap;
      background: var(--gradient); color: #fff; padding: 22px 24px; margin-bottom: 18px; border: 0; }
    .cert-icon { font-size: 42px; }
    .cert-banner .grow { flex: 1 1 240px; min-width: 0; }
    .cert-banner h2 { margin: 0 0 4px; font-size: 21px; }
    .cert-banner p { margin: 0; opacity: .95; overflow-wrap: anywhere; }
    .cert-banner code { background: rgba(255,255,255,.2); padding: 2px 9px; border-radius: 7px; font-weight: 700; }
    .layout { display: grid; grid-template-columns: minmax(0, 1fr) 350px; gap: 24px; align-items: start; }
    .video-wrap { aspect-ratio: 16/9; background: #000; border-radius: var(--radius); overflow: hidden; box-shadow: var(--shadow); }
    .video-wrap iframe { width: 100%; height: 100%; border: 0; display: block; }
    .no-embed { text-align: center; padding: 48px 22px; color: var(--muted); }
    .no-embed .big { font-size: 44px; display: block; margin-bottom: 8px; }
    .lesson-head { display: flex; align-items: flex-start; gap: 16px; flex-wrap: wrap; margin-top: 20px; }
    .lesson-head .grow { flex: 1 1 240px; min-width: 0; }
    .lesson-head h2 { margin: 0 0 4px; font-size: 23px; overflow-wrap: anywhere; }
    .muted { color: var(--muted); margin: 0; }
    .lesson-nav { display: flex; justify-content: space-between; gap: 12px; margin-top: 22px; flex-wrap: wrap; }
    .sidebar { padding: 8px 0 14px; position: sticky; top: 84px; max-height: calc(100dvh - 104px); overflow-y: auto; }
    .sidebar-toggle { width: 100%; background: none; border: 0; cursor: pointer; text-align: left;
      font-size: 17px; font-weight: 800; font-family: inherit; color: var(--ink); padding: 12px 20px; }
    .sidebar h3 { margin: 16px 20px 8px; font-size: 15px; color: var(--indigo-dark); overflow-wrap: anywhere; }
    .sidebar ul { list-style: none; margin: 0; padding: 0; }
    .lesson-btn { width: 100%; display: flex; align-items: center; gap: 11px; text-align: left;
      background: none; border: 0; cursor: pointer; font-family: inherit; font-size: 14.5px;
      color: var(--ink); padding: 10px 20px; }
    .lesson-btn:hover { background: var(--indigo-light); }
    .lesson-btn.active { background: var(--violet-light); font-weight: 700; }
    .check { flex: none; width: 26px; height: 26px; border-radius: 50%; display: grid; place-items: center;
      border: 2px solid var(--border); color: var(--muted); font-size: 12px; }
    .check.done { background: var(--success); border-color: var(--success); color: #fff; font-weight: 800; }
    .lesson-name { flex: 1; min-width: 0; overflow-wrap: anywhere; }
    .lesson-duration { color: var(--muted); font-size: 13px; white-space: nowrap; }
    .empty-section { padding: 4px 20px 10px; font-size: 14px; }
    @media (max-width: 920px) {
      .layout { grid-template-columns: 1fr; }
      .sidebar { position: static; max-height: none; order: 2; }
      /* On mobile the curriculum starts collapsed so the video is first. */
      .sidebar-body { display: none; }
      .sidebar-body.open { display: block; }
    }
    @media (min-width: 921px) { .sidebar-toggle { pointer-events: none; } }
  `],
})
export class Player implements OnInit {
  private readonly api = inject(ApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly sanitizer = inject(DomSanitizer);

  readonly loading = signal(true);
  readonly course = signal<CourseDetails | null>(null);
  readonly selectedLesson = signal<Lesson | null>(null);
  readonly selectedSectionTitle = signal('');
  readonly completedIds = signal<ReadonlySet<string>>(new Set());
  readonly progressPercent = signal(0);
  readonly completedCount = signal(0);
  readonly totalLessons = signal(0);
  readonly certificateCode = signal<string | null>(null);
  readonly saving = signal(false);
  readonly sidebarOpen = signal(false);
  readonly duration = formatDuration;

  readonly sortedSections = computed(() =>
    [...(this.course()?.sections ?? [])].sort((a, b) => a.order - b.order));

  /** All lessons flattened in curriculum order (for prev/next). */
  private readonly flatLessons = computed(() =>
    this.sortedSections().flatMap(s =>
      this.sortedLessons(s).map(lesson => ({ lesson, section: s }))));

  readonly embedUrl = computed<SafeResourceUrl | null>(() => {
    const url = youtubeEmbedUrl(this.selectedLesson()?.videoUrl);
    // Safe: only a validated youtube-nocookie embed URL is ever trusted.
    return url ? this.sanitizer.bypassSecurityTrustResourceUrl(url) : null;
  });

  ngOnInit(): void {
    this.route.paramMap.subscribe(params => {
      const courseId = params.get('courseId');
      if (courseId) this.load(courseId);
    });
  }

  private load(courseId: string): void {
    this.loading.set(true);
    // Course (curriculum) + my enrollment (progress) together.
    forkJoin({
      course: this.api.getCourse(courseId),
      enrollment: this.api.getMyEnrollment(courseId),
    }).subscribe({
      next: ({ course, enrollment }) => {
        this.course.set(course);
        this.applyEnrollment(enrollment);
        // Start at the first not-yet-completed lesson (or the very first).
        const flat = this.flatLessons();
        const start = flat.find(f => !this.completedIds().has(f.lesson.id)) ?? flat[0];
        if (start) this.select(start.lesson, start.section, false);
        this.loading.set(false);
        if (this.progressPercent() >= 100) this.loadCertificateCode(courseId);
      },
      error: err => {
        this.loading.set(false);
        this.toast.error(apiErrorMessage(err,
          'Could not open this course. Are you enrolled?'));
        void this.router.navigate(['/courses', courseId]);
      },
    });
  }

  private applyEnrollment(e: EnrollmentDetails): void {
    this.completedIds.set(new Set(e.completedLessonIds ?? []));
    this.progressPercent.set(e.progressPercent);
    this.completedCount.set(e.completedLessons);
    this.totalLessons.set(e.totalLessons);
  }

  /** At 100% on page load, find the already-issued certificate code. */
  private loadCertificateCode(courseId: string): void {
    this.api.getMyCertificates().subscribe({
      next: certs => {
        const mine = certs.find(cert => cert.courseId === courseId);
        if (mine) this.certificateCode.set(mine.code);
      },
      error: () => { /* banner still links to My Certificates */ },
    });
  }

  select(lesson: Lesson, section: Section, closeSidebar = true): void {
    this.selectedLesson.set(lesson);
    this.selectedSectionTitle.set(section.title);
    if (closeSidebar) this.sidebarOpen.set(false);
  }

  isCompleted(lessonId: string): boolean { return this.completedIds().has(lessonId); }
  sortedLessons(section: Section): Lesson[] {
    return [...section.lessons].sort((a, b) => a.order - b.order);
  }

  previousLesson(): { lesson: Lesson; section: Section } | null {
    const flat = this.flatLessons();
    const i = flat.findIndex(f => f.lesson.id === this.selectedLesson()?.id);
    return i > 0 ? flat[i - 1] : null;
  }
  nextLesson(): { lesson: Lesson; section: Section } | null {
    const flat = this.flatLessons();
    const i = flat.findIndex(f => f.lesson.id === this.selectedLesson()?.id);
    return i >= 0 && i < flat.length - 1 ? flat[i + 1] : null;
  }
  goTo(target: { lesson: Lesson; section: Section } | null): void {
    if (target) { this.select(target.lesson, target.section); window.scrollTo({ top: 0, behavior: 'smooth' }); }
  }

  toggleComplete(lesson: Lesson): void {
    const course = this.course();
    if (!course || this.saving()) return;
    const wasCompleted = this.isCompleted(lesson.id);
    this.saving.set(true);
    const request = wasCompleted
      ? this.api.incompleteLesson(course.id, lesson.id)
      : this.api.completeLesson(course.id, lesson.id);
    request.subscribe({
      next: result => {
        this.saving.set(false);
        this.completedIds.update(ids => {
          const next = new Set(ids);
          if (wasCompleted) next.delete(lesson.id); else next.add(lesson.id);
          return next;
        });
        this.progressPercent.set(result.progressPercent);
        this.completedCount.set(result.completedLessons);
        this.totalLessons.set(result.totalLessons);
        if (result.certificateCode) this.certificateCode.set(result.certificateCode);
        if (!wasCompleted && result.progressPercent >= 100) {
          this.toast.success('🏆 Course completed! Your certificate is ready.');
          if (!result.certificateCode) this.loadCertificateCode(course.id);
        } else if (!wasCompleted) {
          this.toast.success('Lesson completed. Keep going! 💪');
        }
      },
      error: err => {
        this.saving.set(false);
        this.toast.error(apiErrorMessage(err, 'Could not update your progress.'));
      },
    });
  }
}
