import { Component, OnInit, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { ApiService } from '../core/api.service';
import { apiErrorMessage } from '../core/interceptors';
import { Enrollment } from '../core/models';
import { ToastService } from '../core/toast.service';

/** Student dashboard: enrolled courses with progress bars. */
@Component({
  selector: 'app-my-learning',
  imports: [DatePipe, RouterLink],
  template: `
    <div class="container">
      <h1 class="page-title">My Learning 📖</h1>
      <p class="page-sub">Pick up right where you left off.</p>

      @if (loading()) {
        <div class="spinner" aria-label="Loading your courses"></div>
      } @else if (enrollments().length) {
        <div class="grid">
          @for (e of enrollments(); track e.id) {
            <article class="card item">
              @if (e.thumbnailUrl) {
                <img class="thumb" [src]="e.thumbnailUrl" [alt]="e.courseTitle" loading="lazy" />
              } @else {
                <div class="thumb thumb-fallback">{{ e.courseTitle.trim()[0] || '🎓' }}</div>
              }
              <div class="body">
                <h3><a [routerLink]="['/courses', e.courseId]">{{ e.courseTitle }}</a></h3>
                <p class="meta">Enrolled {{ e.enrolledAtUtc | date:'mediumDate' }}
                  · {{ e.completedLessons }}/{{ e.totalLessons }} lessons</p>
                <div class="progress"><div [style.width.%]="e.progressPercent"></div></div>
                <p class="progress-text">
                  @if (e.progressPercent >= 100) { 🏆 Completed — certificate earned! }
                  @else { {{ e.progressPercent }}% complete }
                </p>
                <a class="btn block" [routerLink]="['/learn', e.courseId]">
                  {{ e.progressPercent >= 100 ? 'Review course' : e.progressPercent > 0 ? '▶ Continue' : '▶ Start course' }}
                </a>
              </div>
            </article>
          }
        </div>
      } @else {
        <div class="empty card">
          <span class="big">🎒</span>
          You are not enrolled in any course yet.
          <p><a class="btn" routerLink="/courses">Browse courses</a></p>
        </div>
      }
    </div>`,
  styles: [`
    .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(330px,100%),1fr)); gap: 22px; }
    .item { overflow: hidden; display: flex; flex-direction: column; }
    .thumb { width: 100%; aspect-ratio: 16/9; object-fit: cover; display: block; }
    .thumb-fallback { background: var(--gradient); color: rgba(255,255,255,.9);
      display: grid; place-items: center; font-size: 60px; font-weight: 800; text-transform: uppercase; }
    .body { padding: 18px 20px 20px; display: flex; flex-direction: column; gap: 6px; flex: 1; }
    h3 { margin: 0; font-size: 18px; }
    h3 a { color: var(--ink); }
    h3 a:hover { color: var(--indigo); text-decoration: none; }
    .meta { color: var(--muted); font-size: 13.5px; margin: 0 0 6px; }
    .progress-text { color: var(--muted); font-size: 14px; margin: 2px 0 12px; }
    .btn { margin-top: auto; }
  `],
})
export class MyLearning implements OnInit {
  private readonly api = inject(ApiService);
  private readonly toast = inject(ToastService);
  readonly loading = signal(true);
  readonly enrollments = signal<Enrollment[]>([]);

  ngOnInit(): void {
    this.api.getMyEnrollments().subscribe({
      next: list => { this.enrollments.set(list); this.loading.set(false); },
      error: err => {
        this.loading.set(false);
        this.toast.error(apiErrorMessage(err, 'Could not load your courses.'));
      },
    });
  }
}
