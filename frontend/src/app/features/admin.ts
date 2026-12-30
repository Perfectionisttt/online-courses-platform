import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ApiService } from '../core/api.service';
import { apiErrorMessage } from '../core/interceptors';
import { AdminStats, Category, CourseCard, priceLabel } from '../core/models';
import { ToastService } from '../core/toast.service';

/** Admin dashboard: platform stats, category CRUD, and all courses. */
@Component({
  selector: 'app-admin',
  imports: [ReactiveFormsModule, RouterLink],
  template: `
    <div class="container">
      <h1 class="page-title">Admin Dashboard 👑</h1>
      <p class="page-sub">Platform overview, categories, and every course.</p>

      <!-- Stats -->
      @if (stats(); as s) {
        <section class="stats-grid">
          <div class="card stat"><span class="stat-icon">👥</span><strong>{{ s.totalUsers }}</strong><span>Total users</span></div>
          <div class="card stat"><span class="stat-icon">🎓</span><strong>{{ s.totalStudents }}</strong><span>Students</span></div>
          <div class="card stat"><span class="stat-icon">🧑‍🏫</span><strong>{{ s.totalInstructors }}</strong><span>Instructors</span></div>
          <div class="card stat"><span class="stat-icon">📚</span><strong>{{ s.totalCourses }}</strong><span>Total courses</span></div>
          <div class="card stat"><span class="stat-icon">✅</span><strong>{{ s.publishedCourses }}</strong><span>Published</span></div>
          <div class="card stat"><span class="stat-icon">📝</span><strong>{{ s.totalEnrollments }}</strong><span>Enrollments</span></div>
          <div class="card stat revenue"><span class="stat-icon">💰</span>
            <strong>{{ revenue(s.totalRevenue) }}</strong><span>Total revenue</span></div>
        </section>
      } @else if (loadingStats()) {
        <div class="spinner" aria-label="Loading statistics"></div>
      }

      <!-- Categories CRUD -->
      <section class="block">
        <h2 class="section-title">Categories</h2>
        <p class="section-sub">Courses are grouped into these categories.</p>

        <form class="card cat-form" [formGroup]="categoryForm" (ngSubmit)="saveCategory()">
          <h3>{{ editingCategoryId() ? 'Edit category' : '＋ New category' }}</h3>
          <div class="form-row">
            <div>
              <label for="cat-name">Name *</label>
              <input id="cat-name" type="text" formControlName="name" placeholder="e.g. Web Development" />
              @if (categoryForm.controls.name.touched && categoryForm.controls.name.invalid) {
                <p class="field-error">Name is required (min 2 characters).</p>
              }
            </div>
            <div>
              <label for="cat-desc">Description</label>
              <input id="cat-desc" type="text" formControlName="description"
                     placeholder="Short description (optional)" />
            </div>
          </div>
          <div class="row-actions form-actions">
            @if (editingCategoryId()) {
              <button type="button" class="btn ghost small" (click)="cancelEditCategory()">Cancel</button>
            }
            <button class="btn small" type="submit" [disabled]="busy()">
              {{ editingCategoryId() ? 'Save category' : 'Add category' }}</button>
          </div>
        </form>

        @if (loadingCategories()) {
          <div class="spinner" aria-label="Loading categories"></div>
        } @else if (categories().length) {
          @for (cat of categories(); track cat.id) {
            <article class="card list-row">
              <div class="grow">
                <h3>{{ cat.name }}</h3>
                <p class="meta">{{ cat.description || 'No description' }}
                  · {{ cat.coursesCount }} course{{ cat.coursesCount === 1 ? '' : 's' }}</p>
              </div>
              <div class="row-actions">
                <a class="btn ghost small" routerLink="/courses" [queryParams]="{ categoryId: cat.id }">View courses</a>
                <button type="button" class="btn ghost small" (click)="startEditCategory(cat)">Edit</button>
                <button type="button" class="btn danger small" [disabled]="busy()"
                        (click)="removeCategory(cat)">Delete</button>
              </div>
            </article>
          }
        } @else {
          <div class="empty card"><span class="big">🗂️</span>No categories yet — add the first one above.</div>
        }
      </section>

      <!-- All courses -->
      <section class="block">
        <div class="block-head">
          <div>
            <h2 class="section-title">All courses</h2>
            <p class="section-sub">Publish, unpublish, edit, or delete any course.</p>
          </div>
          <a class="btn" routerLink="/instructor/courses/new">＋ New course</a>
        </div>

        @if (loadingCourses()) {
          <div class="spinner" aria-label="Loading courses"></div>
        } @else if (courses().length) {
          @for (c of courses(); track c.id) {
            <article class="card list-row">
              <div class="grow">
                <h3>{{ c.title }}
                  <span class="badge" [class]="c.status">{{ c.status }}</span>
                  <span class="badge" [class]="c.level">{{ c.level }}</span>
                </h3>
                <p class="meta">{{ c.categoryName }} · by {{ c.instructorName }} · {{ price(c.price) }}
                  · ▶ {{ c.lessonsCount }} lessons · 👥 {{ c.enrollmentsCount }} enrolled
                  · ⭐ {{ c.averageRating ? c.averageRating.toFixed(1) : '—' }} ({{ c.reviewsCount }})</p>
              </div>
              <div class="row-actions">
                <a class="btn ghost small" [routerLink]="['/courses', c.id]">View</a>
                <a class="btn ghost small" [routerLink]="['/instructor/courses', c.id, 'edit']">Edit</a>
                <a class="btn ghost small" [routerLink]="['/instructor/courses', c.id, 'curriculum']">Curriculum</a>
                @if (c.status === 'Published') {
                  <button type="button" class="btn ghost small" [disabled]="busyId() === c.id"
                          (click)="togglePublish(c)">Unpublish</button>
                } @else {
                  <button type="button" class="btn success small" [disabled]="busyId() === c.id"
                          (click)="togglePublish(c)">Publish</button>
                }
                <button type="button" class="btn danger small" [disabled]="busyId() === c.id"
                        (click)="removeCourse(c)">Delete</button>
              </div>
            </article>
          }
        } @else {
          <div class="empty card"><span class="big">📚</span>No courses on the platform yet.</div>
        }
      </section>
    </div>`,
  styles: [`
    .stats-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(150px,100%),1fr)); gap: 16px; }
    .stat { text-align: center; padding: 20px 12px; display: flex; flex-direction: column; gap: 2px; }
    .stat-icon { font-size: 26px; }
    .stat strong { font-size: 28px; color: var(--indigo-dark); }
    .stat span:last-child { color: var(--muted); font-size: 13.5px; }
    .stat.revenue { background: var(--gradient); border: 0; }
    .stat.revenue strong, .stat.revenue span:last-child { color: #fff; }
    .block { margin-top: 48px; }
    .block-head { display: flex; justify-content: space-between; align-items: flex-end; gap: 16px; flex-wrap: wrap; }
    .cat-form { padding: 6px 24px 22px; margin-bottom: 18px; }
    .cat-form h3 { margin-bottom: 2px; }
    .form-actions { justify-content: flex-end; margin-top: 16px; }
    h3 .badge { vertical-align: middle; margin-left: 6px; }
  `],
})
export class Admin implements OnInit {
  private readonly api = inject(ApiService);
  private readonly fb = inject(FormBuilder);
  private readonly toast = inject(ToastService);

  readonly stats = signal<AdminStats | null>(null);
  readonly categories = signal<Category[]>([]);
  readonly courses = signal<CourseCard[]>([]);
  readonly loadingStats = signal(true);
  readonly loadingCategories = signal(true);
  readonly loadingCourses = signal(true);
  readonly busy = signal(false);
  readonly busyId = signal<string | null>(null);
  readonly editingCategoryId = signal<string | null>(null);
  readonly price = priceLabel;

  readonly categoryForm = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(100)]],
    description: ['', Validators.maxLength(500)],
  });

  ngOnInit(): void {
    this.loadStats();
    this.loadCategories();
    this.loadCourses();
  }

  revenue(value: number): string {
    return '$' + (value ?? 0).toLocaleString(undefined, { maximumFractionDigits: 2 });
  }

  private loadStats(): void {
    this.api.getAdminStats().subscribe({
      next: s => { this.stats.set(s); this.loadingStats.set(false); },
      error: err => {
        this.loadingStats.set(false);
        this.toast.error(apiErrorMessage(err, 'Could not load statistics.'));
      },
    });
  }
  private loadCategories(): void {
    this.loadingCategories.set(true);
    this.api.getCategories().subscribe({
      next: list => { this.categories.set(list); this.loadingCategories.set(false); },
      error: err => {
        this.loadingCategories.set(false);
        this.toast.error(apiErrorMessage(err, 'Could not load categories.'));
      },
    });
  }
  private loadCourses(): void {
    this.loadingCourses.set(true);
    // For an Admin, GET /courses/my returns ALL courses (per API contract).
    this.api.getMyCourses().subscribe({
      next: list => { this.courses.set(list); this.loadingCourses.set(false); },
      error: err => {
        this.loadingCourses.set(false);
        this.toast.error(apiErrorMessage(err, 'Could not load courses.'));
      },
    });
  }

  // ---- Categories ---------------------------------------------------------
  startEditCategory(cat: Category): void {
    this.editingCategoryId.set(cat.id);
    this.categoryForm.setValue({ name: cat.name, description: cat.description ?? '' });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  cancelEditCategory(): void {
    this.editingCategoryId.set(null);
    this.categoryForm.reset({ name: '', description: '' });
  }
  saveCategory(): void {
    if (this.categoryForm.invalid) { this.categoryForm.markAllAsTouched(); return; }
    this.busy.set(true);
    const v = this.categoryForm.getRawValue();
    const payload = { name: v.name.trim(), description: v.description.trim() || null };
    const id = this.editingCategoryId();
    const request = id
      ? this.api.updateCategory(id, payload)
      : this.api.createCategory(payload);
    request.subscribe({
      next: () => {
        this.busy.set(false);
        this.toast.success(id ? 'Category updated.' : 'Category added.');
        this.cancelEditCategory();
        this.loadCategories();
      },
      error: err => {
        this.busy.set(false);
        this.toast.error(apiErrorMessage(err, 'Could not save the category.'));
      },
    });
  }
  removeCategory(cat: Category): void {
    if (!confirm(`Delete category “${cat.name}”? Courses in it may block deletion.`)) return;
    this.busy.set(true);
    this.api.deleteCategory(cat.id).subscribe({
      next: () => {
        this.busy.set(false);
        this.toast.success(`Category “${cat.name}” deleted.`);
        this.loadCategories();
      },
      error: err => {
        this.busy.set(false);
        this.toast.error(apiErrorMessage(err, 'Could not delete the category.'));
      },
    });
  }

  // ---- Courses ------------------------------------------------------------
  togglePublish(course: CourseCard): void {
    this.busyId.set(course.id);
    const request = course.status === 'Published'
      ? this.api.unpublishCourse(course.id)
      : this.api.publishCourse(course.id);
    request.subscribe({
      next: () => {
        this.busyId.set(null);
        this.toast.success(course.status === 'Published'
          ? `“${course.title}” unpublished.` : `“${course.title}” published! 🎉`);
        this.loadCourses();
        this.loadStats();
      },
      error: err => {
        this.busyId.set(null);
        this.toast.error(apiErrorMessage(err, 'Could not change publish status.'));
      },
    });
  }
  removeCourse(course: CourseCard): void {
    if (!confirm(`Delete “${course.title}” permanently? This cannot be undone.`)) return;
    this.busyId.set(course.id);
    this.api.deleteCourse(course.id).subscribe({
      next: () => {
        this.busyId.set(null);
        this.courses.update(list => list.filter(c => c.id !== course.id));
        this.toast.success(`“${course.title}” deleted.`);
        this.loadStats();
      },
      error: err => {
        this.busyId.set(null);
        this.toast.error(apiErrorMessage(err, 'Could not delete the course.'));
      },
    });
  }
}
