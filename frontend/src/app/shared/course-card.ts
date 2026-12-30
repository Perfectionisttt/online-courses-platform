import { Component, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CourseCard as Course, formatDuration, priceLabel } from '../core/models';
import { Stars } from './stars';

/** Reusable course summary card (home featured + courses grid). */
@Component({
  selector: 'app-course-card',
  imports: [RouterLink, Stars],
  template: `
    <article class="card course">
      <a class="thumb" [routerLink]="['/courses', course().id]" [attr.aria-label]="course().title">
        @if (course().thumbnailUrl && !imgFailed()) {
          <img [src]="course().thumbnailUrl" [alt]="course().title" loading="lazy"
               (error)="imgFailed.set(true)" />
        } @else {
          <!-- Gradient placeholder when there is no (working) thumbnail. -->
          <span class="thumb-fallback">{{ initial() }}</span>
        }
        <span class="badge level" [class]="course().level">{{ course().level }}</span>
        @if (course().status !== 'Published') {
          <span class="badge status" [class]="course().status">{{ course().status }}</span>
        }
      </a>
      <div class="body">
        <span class="badge category">{{ course().categoryName }}</span>
        <h3><a [routerLink]="['/courses', course().id]">{{ course().title }}</a></h3>
        <p class="instructor">by {{ course().instructorName }}</p>
        <p class="rating">
          <app-stars [rating]="course().averageRating" />
          <strong>{{ course().averageRating ? course().averageRating.toFixed(1) : 'New' }}</strong>
          <span>({{ course().reviewsCount }} review{{ course().reviewsCount === 1 ? '' : 's' }})</span>
        </p>
        <p class="meta">
          ▶ {{ course().lessonsCount }} lessons · ⏱ {{ duration(course().totalDurationMinutes) }}
          · 👥 {{ course().enrollmentsCount }}
        </p>
        <div class="foot">
          <span class="price" [class.free]="!course().price">{{ price(course().price) }}</span>
          <a class="btn small" [routerLink]="['/courses', course().id]">View course</a>
        </div>
      </div>
    </article>`,
  styles: [`
    .course { overflow: hidden; display: flex; flex-direction: column; transition: transform .15s, box-shadow .15s; }
    .course:hover { transform: translateY(-3px); box-shadow: var(--shadow-lg); }
    .thumb { position: relative; display: block; aspect-ratio: 16 / 9; background: var(--gradient); }
    .thumb img { width: 100%; height: 100%; object-fit: cover; display: block; }
    .thumb-fallback { position: absolute; inset: 0; display: grid; place-items: center;
      font-size: 64px; font-weight: 800; color: rgba(255,255,255,.85); }
    .thumb .badge { position: absolute; top: 12px; }
    .thumb .level { left: 12px; }
    .thumb .status { right: 12px; }
    .body { padding: 18px 20px 20px; display: flex; flex-direction: column; gap: 5px; flex: 1; }
    h3 { margin: 4px 0 0; font-size: 18px; line-height: 1.35; }
    h3 a { color: var(--ink); }
    h3 a:hover { color: var(--indigo); text-decoration: none; }
    .instructor { margin: 0; color: var(--muted); font-size: 14px; }
    .rating { margin: 2px 0 0; display: flex; align-items: center; gap: 7px; font-size: 14px; flex-wrap: wrap; }
    .rating span { color: var(--muted); }
    .meta { margin: 0; color: var(--muted); font-size: 13.5px; }
    .foot { margin-top: auto; padding-top: 14px; display: flex; align-items: center; justify-content: space-between; gap: 10px; }
    .price { font-size: 21px; font-weight: 800; color: var(--indigo-dark); }
    .price.free { color: var(--success); }
  `],
})
export class CourseCard {
  readonly course = input.required<Course>();
  readonly imgFailed = signal(false);
  readonly duration = formatDuration;
  readonly price = priceLabel;
  initial(): string { return (this.course().title.trim()[0] ?? '🎓').toUpperCase(); }
}
