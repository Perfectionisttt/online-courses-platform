import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ApiService } from '../core/api.service';
import { Category, CourseCard } from '../core/models';
import { CourseCard as CourseCardComponent } from '../shared/course-card';

const CATEGORY_ICONS = ['💻', '📊', '🎨', '📱', '🤖', '💼', '🌐', '🔐', '🎮', '📈'];

/** Landing page: hero + search, categories, top-rated courses, stats, how it works. */
@Component({
  selector: 'app-home',
  imports: [FormsModule, RouterLink, CourseCardComponent],
  template: `
    <!-- Hero -->
    <section class="hero">
      <div class="container hero-inner">
        <h1>Learn practical skills,<br />one lesson at a time.</h1>
        <p>Structured courses from expert instructors, progress tracking,
           and a verifiable certificate when you finish.</p>
        <form class="hero-search" (ngSubmit)="search()">
          <input type="search" [(ngModel)]="query" name="q"
                 placeholder="Search courses… e.g. Angular, SQL, design" aria-label="Search courses" />
          <button class="btn light" type="submit">Search</button>
        </form>
        <div class="hero-cta">
          <a class="btn light" routerLink="/courses">Browse all courses</a>
          <a class="btn outline-light" routerLink="/register">Start learning free</a>
        </div>
      </div>
    </section>

    <!-- Stats band (live counts when the API answers) -->
    <section class="container stats">
      <div class="card stat"><strong>{{ totalCourses() ?? '—' }}</strong><span>Courses</span></div>
      <div class="card stat"><strong>{{ categories().length || '—' }}</strong><span>Categories</span></div>
      <div class="card stat"><strong>{{ totalEnrollments() ?? '—' }}</strong><span>Enrollments in top courses</span></div>
      <div class="card stat"><strong>🎓</strong><span>Verifiable certificates</span></div>
    </section>

    <!-- Categories -->
    <section class="container block">
      <h2 class="section-title">Browse by category</h2>
      <p class="section-sub">Pick a topic and jump straight into its courses.</p>
      @if (loading()) {
        <div class="spinner" aria-label="Loading"></div>
      } @else if (categories().length) {
        <div class="cat-grid">
          @for (cat of categories(); track cat.id; let i = $index) {
            <a class="card cat" [routerLink]="['/courses']" [queryParams]="{ categoryId: cat.id }">
              <span class="cat-icon">{{ icon(i) }}</span>
              <h3>{{ cat.name }}</h3>
              @if (cat.description) { <p>{{ cat.description }}</p> }
              <span class="cat-count">{{ cat.coursesCount }} course{{ cat.coursesCount === 1 ? '' : 's' }}</span>
            </a>
          }
        </div>
      } @else {
        <div class="empty card"><span class="big">🗂️</span>No categories yet — check back soon.</div>
      }
    </section>

    <!-- Featured / popular -->
    <section class="container block">
      <div class="block-head">
        <div>
          <h2 class="section-title">⭐ Top-rated courses</h2>
          <p class="section-sub">The courses students rate highest.</p>
        </div>
        <a class="btn ghost" routerLink="/courses">See all</a>
      </div>
      @if (loading()) {
        <div class="spinner" aria-label="Loading"></div>
      } @else if (featured().length) {
        <div class="course-grid">
          @for (course of featured(); track course.id) {
            <app-course-card [course]="course" />
          }
        </div>
      } @else {
        <div class="empty card"><span class="big">📚</span>No courses published yet.</div>
      }
    </section>

    <!-- How it works -->
    <section class="container block">
      <h2 class="section-title">How it works</h2>
      <p class="section-sub">From sign-up to certificate in three steps.</p>
      <div class="steps">
        <div class="card step"><span class="step-num">1</span>
          <h3>Create your account</h3>
          <p>Register as a student in seconds — or as an instructor to publish your own courses.</p></div>
        <div class="card step"><span class="step-num">2</span>
          <h3>Enroll &amp; watch</h3>
          <p>Enroll in a course, watch lessons at your pace, and mark them complete as you go.</p></div>
        <div class="card step"><span class="step-num">3</span>
          <h3>Earn your certificate</h3>
          <p>Finish 100% of a course to get a certificate with a code anyone can verify.</p></div>
      </div>
    </section>`,
  styles: [`
    .hero { background: var(--gradient); color: #fff; }
    .hero-inner { padding: 72px 20px 64px; text-align: center; }
    .hero h1 { font-size: clamp(32px, 6vw, 54px); line-height: 1.12; margin: 0 0 16px; letter-spacing: -.02em; }
    .hero p { font-size: clamp(16px, 2.4vw, 19px); opacity: .92; max-width: 640px; margin: 0 auto 28px; }
    .hero-search { display: flex; gap: 10px; max-width: 620px; margin: 0 auto 20px; }
    .hero-search input { flex: 1; min-width: 0; border: 0; padding: 14px 18px; font-size: 16px; }
    .hero-cta { display: flex; gap: 12px; justify-content: center; flex-wrap: wrap; }
    .btn.outline-light { background: transparent; border: 1.5px solid rgba(255,255,255,.85); color: #fff; }
    .btn.outline-light:hover { background: rgba(255,255,255,.14); }
    .stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(220px,100%),1fr));
      gap: 18px; margin-top: -34px; position: relative; }
    .stat { text-align: center; padding: 22px 14px; }
    .stat strong { display: block; font-size: 30px; color: var(--indigo-dark); }
    .stat span { color: var(--muted); font-size: 14px; }
    .block { padding-top: 56px; }
    .block-head { display: flex; justify-content: space-between; align-items: flex-end; gap: 16px; flex-wrap: wrap; }
    .cat-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(250px,100%),1fr)); gap: 18px; }
    .cat { padding: 24px 22px; color: var(--ink); transition: transform .15s, box-shadow .15s; }
    .cat:hover { transform: translateY(-3px); box-shadow: var(--shadow-lg); text-decoration: none; }
    .cat-icon { font-size: 34px; }
    .cat h3 { margin: 10px 0 4px; font-size: 18px; }
    .cat p { margin: 0 0 10px; color: var(--muted); font-size: 14.5px; }
    .cat-count { color: var(--violet); font-weight: 700; font-size: 13.5px; }
    .steps { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(280px,100%),1fr)); gap: 18px; }
    .step { padding: 28px 24px; }
    .step-num { display: grid; place-items: center; width: 44px; height: 44px; border-radius: 50%;
      background: var(--gradient); color: #fff; font-weight: 800; font-size: 19px; margin-bottom: 14px; }
    .step h3 { margin: 0 0 6px; }
    .step p { margin: 0; color: var(--muted); }
    @media (max-width: 560px) { .hero-search { flex-direction: column; } }
  `],
})
export class Home implements OnInit {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);

  query = '';
  readonly loading = signal(true);
  readonly categories = signal<Category[]>([]);
  readonly featured = signal<CourseCard[]>([]);
  readonly totalCourses = signal<number | null>(null);
  readonly totalEnrollments = signal<number | null>(null);

  ngOnInit(): void {
    // Two independent calls; each failure just leaves its section empty
    // (the home page should still render if the API is down).
    let pending = 2;
    const done = () => { if (--pending === 0) this.loading.set(false); };

    this.api.getCategories().subscribe({
      next: cats => { this.categories.set(cats); done(); },
      error: () => done(),
    });
    this.api.getCourses({ sortBy: 'rating', pageNumber: 1, pageSize: 6 }).subscribe({
      next: page => {
        this.featured.set(page.items);
        this.totalCourses.set(page.totalCount);
        this.totalEnrollments.set(page.items.reduce((sum, c) => sum + c.enrollmentsCount, 0));
        done();
      },
      error: () => done(),
    });
  }

  search(): void {
    void this.router.navigate(['/courses'],
      { queryParams: this.query.trim() ? { search: this.query.trim() } : {} });
  }
  icon(index: number): string { return CATEGORY_ICONS[index % CATEGORY_ICONS.length]; }
}
