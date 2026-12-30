import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ApiService } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { apiErrorMessage } from '../core/interceptors';
import {
  CourseDetails, EnrollmentDetails, Lesson, Review, formatDuration, priceLabel,
} from '../core/models';
import { ToastService } from '../core/toast.service';
import { youtubeEmbedUrl } from '../core/youtube';
import { Stars } from '../shared/stars';

/**
 * Course page: header, curriculum accordion (with free-preview playback),
 * instructor, reviews, and the enroll / continue / manage call-to-action
 * depending on who is looking.
 */
@Component({
  selector: 'app-course-details',
  imports: [DatePipe, ReactiveFormsModule, RouterLink, Stars],
  template: `
    <div class="container">
      @if (loading()) {
        <div class="spinner" aria-label="Loading course"></div>
      } @else if (course(); as c) {
        <p class="crumbs"><a routerLink="/courses">Courses</a> / {{ c.categoryName }}</p>

        <!-- Header -->
        <section class="card header">
          <div class="header-main">
            <div class="badges">
              <span class="badge category">{{ c.categoryName }}</span>
              <span class="badge" [class]="c.level">{{ c.level }}</span>
              @if (auth.hasRole('Instructor', 'Admin')) {
                <span class="badge" [class]="c.status">{{ c.status }}</span>
              }
            </div>
            <h1>{{ c.title }}</h1>
            <p class="desc">{{ c.description }}</p>
            <p class="rating-line">
              <app-stars [rating]="c.averageRating" />
              <strong>{{ c.averageRating ? c.averageRating.toFixed(1) : 'No ratings yet' }}</strong>
              <span>({{ c.reviewsCount }} review{{ c.reviewsCount === 1 ? '' : 's' }})</span>
            </p>
            <p class="meta">
              ▶ {{ c.lessonsCount }} lessons · ⏱ {{ duration(c.totalDurationMinutes) }} total
              · 👥 {{ c.enrollmentsCount }} enrolled · 🗓️ {{ c.createdAtUtc | date:'mediumDate' }}
            </p>
            <p class="instructor">🧑‍🏫 Instructor: <strong>{{ c.instructorName }}</strong></p>
          </div>

          <aside class="header-side">
            @if (c.thumbnailUrl && !imgFailed()) {
              <img class="thumb" [src]="c.thumbnailUrl" [alt]="c.title" (error)="imgFailed.set(true)" />
            } @else {
              <div class="thumb thumb-fallback">{{ initial() }}</div>
            }
            <p class="price" [class.free]="!c.price">{{ price(c.price) }}</p>

            @if (enrollment(); as e) {
              <div class="progress"><div [style.width.%]="e.progressPercent"></div></div>
              <p class="progress-text">{{ e.progressPercent }}% complete
                ({{ e.completedLessons }}/{{ e.totalLessons }} lessons)</p>
              <a class="btn block" [routerLink]="['/learn', c.id]">▶ Continue learning</a>
            } @else if (!auth.isLoggedIn()) {
              <a class="btn block" routerLink="/login" [queryParams]="{ returnUrl: '/courses/' + c.id }">
                Log in to enroll</a>
            } @else if (auth.hasRole('Student')) {
              <button type="button" class="btn block" [disabled]="enrolling()" (click)="enroll()">
                {{ enrolling() ? 'Enrolling…' : 'Enroll now' }}</button>
            } @else if (canManage()) {
              <a class="btn block" [routerLink]="['/instructor/courses', c.id, 'curriculum']">
                Manage curriculum</a>
              <a class="btn ghost block manage-edit" [routerLink]="['/instructor/courses', c.id, 'edit']">
                Edit course</a>
            } @else {
              <p class="side-note">You are viewing as {{ auth.role() }}.</p>
            }
            <ul class="includes">
              <li>♾️ Lifetime access</li>
              <li>📱 Learn on any device</li>
              <li>🎓 Certificate on completion</li>
            </ul>
          </aside>
        </section>

        <!-- Free preview player (appears when a preview lesson is clicked) -->
        @if (previewLesson(); as lesson) {
          <section class="card preview-box">
            <div class="preview-head">
              <h2>▶ Preview: {{ lesson.title }}</h2>
              <button type="button" class="btn ghost small" (click)="previewLesson.set(null)">✕ Close</button>
            </div>
            @if (previewEmbedUrl(); as url) {
              <div class="video-wrap">
                <iframe [src]="url" title="Lesson preview video" allowfullscreen
                        allow="accelerometer; autoplay; encrypted-media; picture-in-picture"></iframe>
              </div>
            } @else {
              <p>This video cannot be embedded.
                 <a [href]="lesson.videoUrl" target="_blank" rel="noopener">Open it in a new tab ↗</a></p>
            }
          </section>
        }

        <!-- Curriculum -->
        <section class="block">
          <h2 class="section-title">Course curriculum</h2>
          <p class="section-sub">{{ c.sections.length }} section{{ c.sections.length === 1 ? '' : 's' }}
            · {{ c.lessonsCount }} lessons · {{ duration(c.totalDurationMinutes) }}</p>

          @if (sortedSections().length) {
            @for (section of sortedSections(); track section.id) {
              <div class="card section">
                <button type="button" class="section-head" (click)="toggleSection(section.id)"
                        [attr.aria-expanded]="isOpen(section.id)">
                  <span>{{ isOpen(section.id) ? '▾' : '▸' }} {{ section.title }}</span>
                  <span class="section-meta">{{ section.lessons.length }} lessons ·
                    {{ duration(sectionMinutes(section)) }}</span>
                </button>
                @if (isOpen(section.id)) {
                  <ul class="lessons">
                    @for (lesson of sortedLessons(section); track lesson.id) {
                      <li>
                        <span class="lesson-title">
                          {{ lesson.isPreview ? '▶' : '🔒' }} {{ lesson.title }}
                          @if (lesson.isPreview) { <span class="badge preview">Free preview</span> }
                        </span>
                        <span class="lesson-side">
                          <span class="lesson-duration">{{ duration(lesson.durationMinutes) }}</span>
                          @if (lesson.isPreview) {
                            <button type="button" class="btn ghost small" (click)="playPreview(lesson)">Watch</button>
                          }
                        </span>
                      </li>
                    } @empty {
                      <li class="muted">No lessons in this section yet.</li>
                    }
                  </ul>
                }
              </div>
            }
          } @else {
            <div class="empty card"><span class="big">🗂️</span>Curriculum coming soon.</div>
          }
        </section>

        <!-- Reviews -->
        <section class="block reviews-block">
          <h2 class="section-title">Student reviews</h2>
          <p class="section-sub">
            <app-stars [rating]="c.averageRating" />
            {{ c.averageRating ? c.averageRating.toFixed(1) + ' average' : 'No ratings yet' }}
            from {{ c.reviewsCount }} review{{ c.reviewsCount === 1 ? '' : 's' }}
          </p>

          @if (enrollment()) {
            <form class="card review-form" [formGroup]="reviewForm" (ngSubmit)="submitReview()">
              <h3>Write a review</h3>
              <div class="star-picker" role="radiogroup" aria-label="Your rating">
                @for (n of [1,2,3,4,5]; track n) {
                  <button type="button" class="star-btn" [class.on]="n <= reviewForm.controls.rating.value"
                          (click)="reviewForm.controls.rating.setValue(n)"
                          [attr.aria-label]="n + ' stars'">★</button>
                }
                <span class="muted">{{ reviewForm.controls.rating.value }}/5</span>
              </div>
              <textarea formControlName="comment" rows="3"
                        placeholder="What did you think of this course?"></textarea>
              @if (reviewForm.controls.comment.touched && reviewForm.controls.comment.invalid) {
                <p class="field-error">Please write a short comment.</p>
              }
              <button class="btn" type="submit" [disabled]="postingReview()">
                {{ postingReview() ? 'Posting…' : 'Post review' }}</button>
            </form>
          }

          @if (reviews().length) {
            @for (r of reviews(); track r.id) {
              <article class="card review">
                <div class="review-head">
                  <span class="avatar">{{ r.studentName.trim()[0] || '?' }}</span>
                  <div>
                    <strong>{{ r.studentName }}</strong>
                    <p class="muted">{{ r.createdAtUtc | date:'mediumDate' }}</p>
                  </div>
                  <app-stars [rating]="r.rating" />
                </div>
                <p class="review-comment">{{ r.comment }}</p>
              </article>
            }
          } @else {
            <div class="empty card"><span class="big">💬</span>
              No reviews yet — be the first to share your experience.</div>
          }
        </section>
      } @else {
        <div class="empty">
          <span class="big">😕</span>
          <h1>Course not found</h1>
          <p>It may have been removed, or the link is wrong.</p>
          <p><a class="btn" routerLink="/courses">Browse courses</a></p>
        </div>
      }
    </div>`,
  styles: [`
    .crumbs { color: var(--muted); margin: 26px 0 14px; font-size: 14px; }
    .header { display: grid; grid-template-columns: 1fr 340px; gap: 34px; padding: 34px; }
    .badges { display: flex; gap: 8px; flex-wrap: wrap; }
    h1 { font-size: clamp(26px, 4vw, 38px); margin: 14px 0 10px; line-height: 1.2; letter-spacing: -.02em; }
    .desc { color: var(--muted); font-size: 16.5px; margin: 0 0 16px; white-space: pre-line; }
    .rating-line { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; margin: 0 0 8px; }
    .rating-line span { color: var(--muted); }
    .meta, .instructor { color: var(--muted); margin: 4px 0; }
    .instructor strong { color: var(--ink); }
    .header-side { min-width: 0; }
    .thumb { width: 100%; aspect-ratio: 16/9; object-fit: cover; border-radius: 14px; display: block; }
    .thumb-fallback { background: var(--gradient); color: rgba(255,255,255,.9);
      display: grid; place-items: center; font-size: 72px; font-weight: 800; }
    .price { font-size: 32px; font-weight: 800; color: var(--indigo-dark); margin: 18px 0 12px; }
    .price.free { color: var(--success); }
    .progress-text { color: var(--muted); font-size: 14px; margin: 8px 0 14px; }
    .manage-edit { margin-top: 10px; }
    .side-note { color: var(--muted); }
    .includes { list-style: none; padding: 0; margin: 18px 0 0; color: var(--muted); font-size: 14.5px; }
    .includes li { margin-bottom: 6px; }
    .block { margin-top: 48px; }
    .preview-box { padding: 22px; margin-top: 26px; }
    .preview-head { display: flex; justify-content: space-between; align-items: center; gap: 14px; flex-wrap: wrap; }
    .preview-head h2 { margin: 0; font-size: 20px; }
    .video-wrap { margin-top: 16px; aspect-ratio: 16/9; background: #000; border-radius: 14px; overflow: hidden; }
    .video-wrap iframe { width: 100%; height: 100%; border: 0; display: block; }
    .section { margin-bottom: 12px; overflow: hidden; }
    .section-head { width: 100%; display: flex; justify-content: space-between; gap: 14px; flex-wrap: wrap;
      background: var(--indigo-light); border: 0; cursor: pointer; text-align: left;
      padding: 16px 20px; font-size: 16.5px; font-weight: 700; font-family: inherit; color: var(--ink); }
    .section-meta { color: var(--muted); font-weight: 500; font-size: 14px; }
    .lessons { list-style: none; margin: 0; padding: 6px 20px; }
    .lessons li { display: flex; justify-content: space-between; align-items: center; gap: 14px;
      padding: 12px 0; border-bottom: 1px solid var(--border); flex-wrap: wrap; }
    .lessons li:last-child { border-bottom: 0; }
    .lesson-title { display: flex; gap: 9px; align-items: center; flex-wrap: wrap; min-width: 0; }
    .lesson-side { display: flex; gap: 12px; align-items: center; }
    .lesson-duration, .muted { color: var(--muted); font-size: 14px; }
    .reviews-block { padding-bottom: 10px; }
    .review-form { padding: 22px; margin-bottom: 18px; display: flex; flex-direction: column; gap: 12px; align-items: flex-start; }
    .review-form h3 { margin: 0; }
    .review-form textarea { width: 100%; }
    .star-picker { display: flex; align-items: center; gap: 4px; }
    .star-btn { background: none; border: 0; cursor: pointer; font-size: 30px; line-height: 1;
      color: #d8d6ea; padding: 2px; }
    .star-btn.on { color: var(--star); }
    .review { padding: 20px 22px; margin-bottom: 14px; }
    .review-head { display: flex; align-items: center; gap: 12px; }
    .review-head app-stars { margin-left: auto; }
    .review-head p { margin: 0; }
    .avatar { width: 44px; height: 44px; border-radius: 50%; flex: none; display: grid; place-items: center;
      background: var(--gradient); color: #fff; font-weight: 800; font-size: 18px; text-transform: uppercase; }
    .review-comment { margin: 12px 0 0; white-space: pre-line; overflow-wrap: anywhere; }
    @media (max-width: 860px) {
      .header { grid-template-columns: 1fr; padding: 24px 20px; gap: 24px; }
    }
  `],
})
export class CourseDetailsPage implements OnInit {
  private readonly api = inject(ApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly sanitizer = inject(DomSanitizer);
  private readonly fb = inject(FormBuilder);
  readonly auth = inject(AuthService);

  readonly loading = signal(true);
  readonly course = signal<CourseDetails | null>(null);
  readonly reviews = signal<Review[]>([]);
  readonly enrollment = signal<EnrollmentDetails | null>(null);
  readonly enrolling = signal(false);
  readonly postingReview = signal(false);
  readonly imgFailed = signal(false);
  readonly previewLesson = signal<Lesson | null>(null);
  private readonly openSections = signal<ReadonlySet<string>>(new Set());

  readonly duration = formatDuration;
  readonly price = priceLabel;
  readonly reviewForm = this.fb.nonNullable.group({
    rating: [5, [Validators.required, Validators.min(1), Validators.max(5)]],
    comment: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(1000)]],
  });

  /** Owner instructor, or any admin, may manage this course. */
  readonly canManage = computed(() => {
    const c = this.course(), u = this.auth.user();
    return !!c && !!u && (u.role === 'Admin' || c.instructorId === u.userId);
  });
  readonly sortedSections = computed(() =>
    [...(this.course()?.sections ?? [])].sort((a, b) => a.order - b.order));
  readonly previewEmbedUrl = computed<SafeResourceUrl | null>(() => {
    const url = youtubeEmbedUrl(this.previewLesson()?.videoUrl);
    // Safe: youtubeEmbedUrl only ever returns a youtube-nocookie embed URL
    // built from a validated video id — never the raw stored URL.
    return url ? this.sanitizer.bypassSecurityTrustResourceUrl(url) : null;
  });

  ngOnInit(): void {
    this.route.paramMap.subscribe(params => {
      const id = params.get('id');
      if (id) this.load(id);
    });
  }

  private load(id: string): void {
    this.loading.set(true);
    this.course.set(null); this.enrollment.set(null); this.previewLesson.set(null);
    this.api.getCourse(id).subscribe({
      next: course => {
        this.course.set(course);
        this.loading.set(false);
        const first = this.sortedSections()[0];
        if (first) this.openSections.set(new Set([first.id]));
        this.loadReviews(id);
        if (this.auth.hasRole('Student')) this.loadEnrollment(id);
      },
      error: err => {
        this.loading.set(false);
        this.toast.error(apiErrorMessage(err, 'Could not load this course.'));
      },
    });
  }

  private loadReviews(id: string): void {
    this.api.getReviews(id).subscribe({
      next: r => this.reviews.set(r),
      error: () => this.reviews.set([]),
    });
  }

  private loadEnrollment(id: string): void {
    // 404 simply means "not enrolled yet" — no toast for that.
    this.api.getMyEnrollment(id).subscribe({
      next: e => this.enrollment.set(e),
      error: () => this.enrollment.set(null),
    });
  }

  enroll(): void {
    const c = this.course();
    if (!c || this.enrolling()) return;
    this.enrolling.set(true);
    this.api.enroll(c.id).subscribe({
      next: () => {
        this.toast.success(`Enrolled in “${c.title}”. Happy learning! 🎉`);
        void this.router.navigate(['/learn', c.id]);
      },
      error: err => {
        this.enrolling.set(false);
        this.toast.error(apiErrorMessage(err, 'Enrollment failed.'));
        this.loadEnrollment(c.id); // maybe already enrolled (e.g. double click)
      },
    });
  }

  submitReview(): void {
    const c = this.course();
    if (!c) return;
    if (this.reviewForm.invalid) { this.reviewForm.markAllAsTouched(); return; }
    this.postingReview.set(true);
    const { rating, comment } = this.reviewForm.getRawValue();
    this.api.createReview(c.id, rating, comment.trim()).subscribe({
      next: () => {
        this.postingReview.set(false);
        this.reviewForm.reset({ rating: 5, comment: '' });
        this.toast.success('Thanks! Your review was posted.');
        this.loadReviews(c.id);
        // Refresh header average/count too.
        this.api.getCourse(c.id).subscribe({ next: fresh => this.course.set(fresh) });
      },
      error: err => {
        this.postingReview.set(false);
        this.toast.error(apiErrorMessage(err, 'Could not post your review.'));
      },
    });
  }

  toggleSection(id: string): void {
    this.openSections.update(open => {
      const next = new Set(open);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }
  isOpen(id: string): boolean { return this.openSections().has(id); }
  sortedLessons(section: { lessons: Lesson[] }): Lesson[] {
    return [...section.lessons].sort((a, b) => a.order - b.order);
  }
  sectionMinutes(section: { lessons: Lesson[] }): number {
    return section.lessons.reduce((sum, l) => sum + l.durationMinutes, 0);
  }
  playPreview(lesson: Lesson): void {
    this.previewLesson.set(lesson);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  initial(): string { return (this.course()?.title.trim()[0] ?? '🎓').toUpperCase(); }
}
