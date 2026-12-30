import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ApiService } from '../core/api.service';
import { apiErrorMessage } from '../core/interceptors';
import { COURSE_LEVELS, Category, CourseCard, CourseSort } from '../core/models';
import { ToastService } from '../core/toast.service';
import { CourseCard as CourseCardComponent } from '../shared/course-card';

/**
 * Course catalog: search + category/level filters + sort + pagination.
 * Filter state is mirrored into the URL query string, so links from the home
 * page (/courses?categoryId=…) and shared URLs land pre-filtered.
 */
@Component({
  selector: 'app-courses',
  imports: [FormsModule, CourseCardComponent],
  template: `
    <div class="container">
      <h1 class="page-title">Courses</h1>
      <p class="page-sub">
        @if (!loading()) { {{ totalCount() }} course{{ totalCount() === 1 ? '' : 's' }} found. }
        @else { Find your next skill. }
      </p>

      <!-- Filter bar -->
      <div class="card filters">
        <input type="search" placeholder="🔎 Search by title or keyword…"
               [(ngModel)]="search" (ngModelChange)="onSearchInput()" aria-label="Search courses" />
        <select [(ngModel)]="categoryId" (ngModelChange)="applyFilters()" aria-label="Category">
          <option value="">All categories</option>
          @for (cat of categories(); track cat.id) {
            <option [value]="cat.id">{{ cat.name }} ({{ cat.coursesCount }})</option>
          }
        </select>
        <select [(ngModel)]="level" (ngModelChange)="applyFilters()" aria-label="Level">
          <option value="">All levels</option>
          @for (l of levels; track l) { <option [value]="l">{{ l }}</option> }
        </select>
        <select [(ngModel)]="sortBy" (ngModelChange)="applyFilters()" aria-label="Sort by">
          <option value="newest">Newest first</option>
          <option value="rating">Highest rated</option>
          <option value="price">Lowest price</option>
        </select>
        @if (hasFilters()) {
          <button type="button" class="btn ghost small" (click)="clearFilters()">✕ Clear</button>
        }
      </div>

      @if (loading()) {
        <div class="spinner" aria-label="Loading courses"></div>
      } @else if (courses().length) {
        <div class="course-grid">
          @for (course of courses(); track course.id) {
            <app-course-card [course]="course" />
          }
        </div>

        @if (totalPages() > 1) {
          <nav class="pagination" aria-label="Course pages">
            <button type="button" class="btn ghost small" [disabled]="page() <= 1"
                    (click)="goToPage(page() - 1)">← Previous</button>
            @for (p of pageNumbers(); track p) {
              <button type="button" class="btn small" [class.ghost]="p !== page()"
                      (click)="goToPage(p)">{{ p }}</button>
            }
            <button type="button" class="btn ghost small" [disabled]="page() >= totalPages()"
                    (click)="goToPage(page() + 1)">Next →</button>
          </nav>
        }
      } @else {
        <div class="empty card">
          <span class="big">🔍</span>
          No courses match your filters.
          <p><button type="button" class="btn ghost small" (click)="clearFilters()">Clear filters</button></p>
        </div>
      }
    </div>`,
  styles: [`
    .filters { display: flex; gap: 12px; flex-wrap: wrap; align-items: center;
      padding: 16px; margin-bottom: 26px; }
    .filters input { flex: 2 1 240px; min-width: 0; }
    .filters select { flex: 1 1 160px; min-width: 0; width: auto; }
    .pagination { display: flex; gap: 8px; justify-content: center; flex-wrap: wrap; margin: 34px 0 6px; }
  `],
})
export class Courses implements OnInit {
  private readonly api = inject(ApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  readonly levels = COURSE_LEVELS;
  readonly categories = signal<Category[]>([]);
  readonly courses = signal<CourseCard[]>([]);
  readonly loading = signal(true);
  readonly page = signal(1);
  readonly totalPages = signal(1);
  readonly totalCount = signal(0);

  // Filter fields (bound with ngModel; plain properties are fine here).
  search = '';
  categoryId = '';
  level = '';
  sortBy: CourseSort = 'newest';
  private searchTimer: ReturnType<typeof setTimeout> | null = null;

  ngOnInit(): void {
    this.api.getCategories().subscribe({
      next: cats => this.categories.set(cats),
      error: () => { /* filter dropdown just stays empty */ },
    });
    // React to URL changes (home-page category links, back/forward buttons).
    this.route.queryParamMap.subscribe(params => {
      const search = params.get('search') ?? '';
      const categoryId = params.get('categoryId') ?? '';
      const level = params.get('level') ?? '';
      const sortBy = (params.get('sortBy') as CourseSort | null) ?? 'newest';
      const page = Math.max(1, Number(params.get('page')) || 1);
      // Skip if this is just the echo of our own URL update below.
      if (search === this.search && categoryId === this.categoryId && level === this.level
          && sortBy === this.sortBy && page === this.page() && this.courses().length) return;
      this.search = search; this.categoryId = categoryId;
      this.level = level; this.sortBy = sortBy;
      this.page.set(page);
      this.load();
    });
  }

  hasFilters(): boolean {
    return !!(this.search.trim() || this.categoryId || this.level || this.sortBy !== 'newest');
  }

  /** Debounce typing so we don't call the API on every keystroke. */
  onSearchInput(): void {
    if (this.searchTimer) clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(() => this.applyFilters(), 400);
  }

  applyFilters(): void { this.page.set(1); this.syncUrlAndLoad(); }
  clearFilters(): void {
    this.search = ''; this.categoryId = ''; this.level = ''; this.sortBy = 'newest';
    this.applyFilters();
  }
  goToPage(p: number): void {
    if (p < 1 || p > this.totalPages() || p === this.page()) return;
    this.page.set(p);
    this.syncUrlAndLoad();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  /** Window of page buttons around the current page (max 7). */
  pageNumbers(): number[] {
    const total = this.totalPages(), current = this.page();
    const start = Math.max(1, Math.min(current - 3, total - 6));
    const end = Math.min(total, start + 6);
    return Array.from({ length: end - start + 1 }, (_, i) => start + i);
  }

  private syncUrlAndLoad(): void {
    void this.router.navigate([], {
      relativeTo: this.route, replaceUrl: true,
      queryParams: {
        search: this.search.trim() || null,
        categoryId: this.categoryId || null,
        level: this.level || null,
        sortBy: this.sortBy !== 'newest' ? this.sortBy : null,
        page: this.page() > 1 ? this.page() : null,
      },
    });
    this.load();
  }

  private load(): void {
    this.loading.set(true);
    this.api.getCourses({
      search: this.search, categoryId: this.categoryId, level: this.level,
      sortBy: this.sortBy, pageNumber: this.page(), pageSize: 9,
    }).subscribe({
      next: result => {
        this.courses.set(result.items);
        this.totalCount.set(result.totalCount);
        this.totalPages.set(Math.max(1, result.totalPages));
        this.loading.set(false);
      },
      error: err => {
        this.courses.set([]);
        this.loading.set(false);
        this.toast.error(apiErrorMessage(err, 'Could not load courses.'));
      },
    });
  }
}
