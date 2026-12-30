import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ApiService } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { apiErrorMessage } from '../core/interceptors';
import {
  COURSE_LEVELS, Category, CourseCard, CourseDetails, CourseLevel, Lesson,
  Section, formatDuration, priceLabel,
} from '../core/models';
import { ToastService } from '../core/toast.service';
import { Stars } from '../shared/stars';

/* ==========================================================================
   Instructor area: My Courses, Create/Edit course, Curriculum manager.
   (Admins may use these pages too — enforced by roleGuard + the API.)
   ========================================================================== */

@Component({
  selector: 'app-my-courses',
  imports: [RouterLink, Stars],
  template: `
    <div class="container">
      <div class="head">
        <div>
          <h1 class="page-title">My Courses 🧑‍🏫</h1>
          <p class="page-sub">Create courses, build their curriculum, then publish.</p>
        </div>
        <a class="btn" routerLink="/instructor/courses/new">＋ New course</a>
      </div>

      @if (loading()) {
        <div class="spinner" aria-label="Loading your courses"></div>
      } @else if (courses().length) {
        @for (c of courses(); track c.id) {
          <article class="card list-row">
            @if (c.thumbnailUrl) {
              <img class="thumb" [src]="c.thumbnailUrl" [alt]="c.title" loading="lazy" />
            } @else {
              <div class="thumb thumb-fallback">{{ c.title.trim()[0] || '🎓' }}</div>
            }
            <div class="grow">
              <h3>{{ c.title }}
                <span class="badge" [class]="c.status">{{ c.status }}</span>
                <span class="badge" [class]="c.level">{{ c.level }}</span>
              </h3>
              <p class="meta">
                {{ c.categoryName }} · {{ price(c.price) }} · ▶ {{ c.lessonsCount }} lessons
                · ⏱ {{ duration(c.totalDurationMinutes) }} · 👥 {{ c.enrollmentsCount }} enrolled
              </p>
              <p class="meta rating-line">
                <app-stars [rating]="c.averageRating" />
                {{ c.averageRating ? c.averageRating.toFixed(1) : 'No ratings' }}
                ({{ c.reviewsCount }})
              </p>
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
                      (click)="remove(c)">Delete</button>
            </div>
          </article>
        }
      } @else {
        <div class="empty card">
          <span class="big">📝</span>
          You have not created any courses yet.
          <p><a class="btn" routerLink="/instructor/courses/new">Create your first course</a></p>
        </div>
      }
    </div>`,
  styles: [`
    .head { display: flex; justify-content: space-between; align-items: flex-end; gap: 16px; flex-wrap: wrap; }
    .thumb { width: 112px; aspect-ratio: 16/9; object-fit: cover; border-radius: 10px; flex: none; }
    .thumb-fallback { background: var(--gradient); color: rgba(255,255,255,.9);
      display: grid; place-items: center; font-size: 34px; font-weight: 800; text-transform: uppercase; }
    h3 .badge { vertical-align: middle; margin-left: 6px; }
    .rating-line { display: flex; align-items: center; gap: 7px; margin-top: 3px; }
    @media (max-width: 560px) { .thumb { width: 100%; } }
  `],
})
export class MyCourses implements OnInit {
  private readonly api = inject(ApiService);
  private readonly toast = inject(ToastService);
  readonly loading = signal(true);
  readonly courses = signal<CourseCard[]>([]);
  readonly busyId = signal<string | null>(null);
  readonly duration = formatDuration;
  readonly price = priceLabel;

  ngOnInit(): void { this.load(); }

  private load(): void {
    this.loading.set(true);
    this.api.getMyCourses().subscribe({
      next: list => { this.courses.set(list); this.loading.set(false); },
      error: err => {
        this.loading.set(false);
        this.toast.error(apiErrorMessage(err, 'Could not load your courses.'));
      },
    });
  }

  togglePublish(course: CourseCard): void {
    this.busyId.set(course.id);
    const request = course.status === 'Published'
      ? this.api.unpublishCourse(course.id)
      : this.api.publishCourse(course.id);
    request.subscribe({
      next: () => {
        this.busyId.set(null);
        this.toast.success(course.status === 'Published'
          ? `“${course.title}” unpublished (now a draft).`
          : `“${course.title}” is now published! 🎉`);
        this.load();
      },
      error: err => {
        this.busyId.set(null);
        this.toast.error(apiErrorMessage(err, 'Could not change publish status.'));
      },
    });
  }

  remove(course: CourseCard): void {
    if (!confirm(`Delete “${course.title}” permanently? This cannot be undone.`)) return;
    this.busyId.set(course.id);
    this.api.deleteCourse(course.id).subscribe({
      next: () => {
        this.busyId.set(null);
        this.courses.update(list => list.filter(c => c.id !== course.id));
        this.toast.success(`“${course.title}” deleted.`);
      },
      error: err => {
        this.busyId.set(null);
        this.toast.error(apiErrorMessage(err, 'Could not delete the course.'));
      },
    });
  }
}

/* -------------------------------------------------------------------------- */

@Component({
  selector: 'app-course-form',
  imports: [ReactiveFormsModule, RouterLink],
  template: `
    <div class="container narrow">
      <p class="crumbs"><a routerLink="/instructor/courses">My Courses</a> /
        {{ editingId() ? 'Edit course' : 'New course' }}</p>
      <h1 class="page-title">{{ editingId() ? 'Edit course' : 'Create a course' }}</h1>
      <p class="page-sub">
        {{ editingId() ? 'Update the course details below.'
                        : 'Fill in the basics — you will add sections and lessons next.' }}
      </p>

      @if (loading()) {
        <div class="spinner" aria-label="Loading course"></div>
      } @else {
        <form class="card form-card" [formGroup]="form" (ngSubmit)="submit()" novalidate>
          <label for="title">Course title *</label>
          <input id="title" type="text" formControlName="title"
                 placeholder="e.g. ASP.NET Core Web API from Zero" />
          @if (showError('title')) { <p class="field-error">Title is required (min 3 characters).</p> }

          <label for="description">Description *</label>
          <textarea id="description" formControlName="description" rows="5"
                    placeholder="What will students learn? Who is this course for?"></textarea>
          @if (showError('description')) { <p class="field-error">Description is required (min 10 characters).</p> }

          <div class="form-row">
            <div>
              <label for="categoryId">Category *</label>
              <select id="categoryId" formControlName="categoryId">
                <option value="">Select a category…</option>
                @for (cat of categories(); track cat.id) {
                  <option [value]="cat.id">{{ cat.name }}</option>
                }
              </select>
              @if (showError('categoryId')) { <p class="field-error">Please choose a category.</p> }
            </div>
            <div>
              <label for="level">Level *</label>
              <select id="level" formControlName="level">
                @for (l of levels; track l) { <option [value]="l">{{ l }}</option> }
              </select>
            </div>
          </div>

          <div class="form-row">
            <div>
              <label for="price">Price (USD) — 0 means Free</label>
              <input id="price" type="number" formControlName="price" min="0" step="0.01" />
              @if (showError('price')) { <p class="field-error">Price cannot be negative.</p> }
            </div>
            <div>
              <label for="thumbnailUrl">Thumbnail image URL (optional)</label>
              <input id="thumbnailUrl" type="url" formControlName="thumbnailUrl"
                     placeholder="https://…/cover.jpg" />
              @if (showError('thumbnailUrl')) { <p class="field-error">Enter a valid http(s) URL, or leave empty.</p> }
            </div>
          </div>

          @if (form.controls.thumbnailUrl.value) {
            <img class="preview" [src]="form.controls.thumbnailUrl.value" alt="Thumbnail preview" />
          }

          @if (error()) { <div class="form-error">{{ error() }}</div> }
          <div class="form-actions">
            <a class="btn ghost" routerLink="/instructor/courses">Cancel</a>
            <button class="btn" type="submit" [disabled]="busy()">
              {{ busy() ? 'Saving…' : editingId() ? 'Save changes' : 'Create course → add lessons' }}
            </button>
          </div>
        </form>
      }
    </div>`,
  styles: [`
    .narrow { max-width: 780px; }
    .crumbs { color: var(--muted); margin: 26px 0 0; font-size: 14px; }
    .form-card { padding: 8px 30px 30px; }
    .preview { width: 100%; max-height: 260px; object-fit: cover; border-radius: 12px; margin-top: 18px; }
    .form-actions { display: flex; justify-content: flex-end; gap: 12px; margin-top: 26px; flex-wrap: wrap; }
    @media (max-width: 560px) { .form-card { padding: 4px 20px 24px; } }
  `],
})
export class CourseForm implements OnInit {
  private readonly api = inject(ApiService);
  private readonly fb = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  readonly levels = COURSE_LEVELS;
  readonly categories = signal<Category[]>([]);
  readonly editingId = signal<string | null>(null);
  readonly loading = signal(false);
  readonly busy = signal(false);
  readonly error = signal('');

  readonly form = this.fb.nonNullable.group({
    title: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(200)]],
    description: ['', [Validators.required, Validators.minLength(10)]],
    price: [0, [Validators.required, Validators.min(0)]],
    level: ['Beginner' as CourseLevel, Validators.required],
    thumbnailUrl: ['', Validators.pattern(/^https?:\/\/.+/i)],
    categoryId: ['', Validators.required],
  });

  ngOnInit(): void {
    this.api.getCategories().subscribe({
      next: cats => this.categories.set(cats),
      error: err => this.toast.error(apiErrorMessage(err, 'Could not load categories.')),
    });
    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      this.editingId.set(id);
      this.loading.set(true);
      this.api.getCourse(id).subscribe({
        next: c => {
          this.form.setValue({
            title: c.title, description: c.description, price: c.price,
            level: c.level, thumbnailUrl: c.thumbnailUrl ?? '', categoryId: c.categoryId,
          });
          this.loading.set(false);
        },
        error: err => {
          this.loading.set(false);
          this.toast.error(apiErrorMessage(err, 'Could not load this course.'));
          void this.router.navigate(['/instructor/courses']);
        },
      });
    }
  }

  showError(name: keyof typeof this.form.controls): boolean {
    const c = this.form.controls[name];
    return c.touched && c.invalid;
  }

  submit(): void {
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    this.busy.set(true); this.error.set('');
    const v = this.form.getRawValue();
    const payload = {
      title: v.title.trim(), description: v.description.trim(),
      price: Number(v.price) || 0, level: v.level,
      thumbnailUrl: v.thumbnailUrl.trim() || null, categoryId: v.categoryId,
    };
    const id = this.editingId();
    const request = id ? this.api.updateCourse(id, payload) : this.api.createCourse(payload);
    request.subscribe({
      next: course => {
        this.busy.set(false);
        if (id) {
          this.toast.success('Course updated.');
          void this.router.navigate(['/instructor/courses']);
        } else {
          this.toast.success('Course created as a draft — now add sections & lessons.');
          // Straight into the curriculum manager for the new course.
          void this.router.navigate(course?.id
            ? ['/instructor/courses', course.id, 'curriculum']
            : ['/instructor/courses']);
        }
      },
      error: err => {
        this.busy.set(false);
        this.error.set(apiErrorMessage(err, 'Could not save the course.'));
      },
    });
  }
}

/* -------------------------------------------------------------------------- */

@Component({
  selector: 'app-curriculum-manager',
  imports: [NgTemplateOutlet, ReactiveFormsModule, RouterLink],
  template: `
    <div class="container narrow">
      <p class="crumbs"><a routerLink="/instructor/courses">My Courses</a> / Curriculum</p>

      @if (loading()) {
        <div class="spinner" aria-label="Loading curriculum"></div>
      } @else if (course(); as c) {
        <div class="head">
          <div class="grow">
            <h1 class="page-title">{{ c.title }}
              <span class="badge" [class]="c.status">{{ c.status }}</span></h1>
            <p class="page-sub">{{ c.sections.length }} sections · {{ c.lessonsCount }} lessons
              · {{ duration(c.totalDurationMinutes) }} total</p>
          </div>
          <div class="row-actions">
            <a class="btn ghost small" [routerLink]="['/courses', c.id]">View course</a>
            <a class="btn ghost small" [routerLink]="['/instructor/courses', c.id, 'edit']">Edit details</a>
            @if (c.status === 'Published') {
              <button type="button" class="btn ghost small" [disabled]="busy()" (click)="togglePublish()">Unpublish</button>
            } @else {
              <button type="button" class="btn success small" [disabled]="busy()" (click)="togglePublish()">Publish course</button>
            }
          </div>
        </div>

        <!-- Sections -->
        @for (section of sortedSections(); track section.id) {
          <section class="card section-card">
            @if (editingSectionId() === section.id) {
              <form [formGroup]="sectionForm" (ngSubmit)="saveSection(section)" class="inline-form">
                <div class="grow">
                  <label>Section title</label>
                  <input type="text" formControlName="title" />
                </div>
                <div class="order-field">
                  <label>Order</label>
                  <input type="number" formControlName="order" min="0" />
                </div>
                <div class="row-actions form-btns">
                  <button class="btn small" type="submit" [disabled]="busy()">Save</button>
                  <button class="btn ghost small" type="button" (click)="editingSectionId.set(null)">Cancel</button>
                </div>
              </form>
            } @else {
              <div class="section-head">
                <h2><span class="order-chip">{{ section.order }}</span> {{ section.title }}</h2>
                <div class="row-actions">
                  <button type="button" class="btn ghost small" (click)="startEditSection(section)">Edit</button>
                  <button type="button" class="btn danger small" [disabled]="busy()"
                          (click)="removeSection(section)">Delete</button>
                </div>
              </div>
            }

            <!-- Lessons of this section -->
            <ul class="lessons">
              @for (lesson of sortedLessons(section); track lesson.id) {
                <li>
                  @if (editingLessonId() === lesson.id) {
                    <form [formGroup]="lessonForm" (ngSubmit)="saveLesson(section, lesson)" class="lesson-form">
                      <ng-container *ngTemplateOutlet="lessonFields" />
                      <div class="row-actions">
                        <button class="btn small" type="submit" [disabled]="busy()">Save lesson</button>
                        <button class="btn ghost small" type="button" (click)="editingLessonId.set(null)">Cancel</button>
                      </div>
                    </form>
                  } @else {
                    <span class="lesson-title">
                      <span class="order-chip small-chip">{{ lesson.order }}</span>
                      {{ lesson.title }}
                      @if (lesson.isPreview) { <span class="badge preview">Free preview</span> }
                      <span class="muted">⏱ {{ duration(lesson.durationMinutes) }}</span>
                    </span>
                    <span class="row-actions">
                      <a class="btn ghost small" [href]="lesson.videoUrl" target="_blank" rel="noopener">Video ↗</a>
                      <button type="button" class="btn ghost small" (click)="startEditLesson(lesson)">Edit</button>
                      <button type="button" class="btn danger small" [disabled]="busy()"
                              (click)="removeLesson(section, lesson)">Delete</button>
                    </span>
                  }
                </li>
              } @empty {
                <li class="muted">No lessons yet — add the first one below.</li>
              }
            </ul>

            <!-- Add lesson -->
            @if (addingLessonTo() === section.id) {
              <form [formGroup]="lessonForm" (ngSubmit)="addLesson(section)" class="lesson-form add-form">
                <h3>New lesson in “{{ section.title }}”</h3>
                <ng-container *ngTemplateOutlet="lessonFields" />
                <div class="row-actions">
                  <button class="btn small" type="submit" [disabled]="busy()">Add lesson</button>
                  <button class="btn ghost small" type="button" (click)="addingLessonTo.set(null)">Cancel</button>
                </div>
              </form>
            } @else {
              <button type="button" class="btn ghost small" (click)="startAddLesson(section)">
                ＋ Add lesson</button>
            }
          </section>
        } @empty {
          <div class="empty card"><span class="big">🗂️</span>
            No sections yet. Add your first section below, then add lessons to it.</div>
        }

        <!-- Add section -->
        <form class="card add-section" [formGroup]="newSectionForm" (ngSubmit)="addSection()">
          <h2>＋ Add a section</h2>
          <div class="inline-form">
            <div class="grow">
              <label for="new-section-title">Section title</label>
              <input id="new-section-title" type="text" formControlName="title"
                     placeholder="e.g. Getting Started" />
            </div>
            <div class="order-field">
              <label for="new-section-order">Order</label>
              <input id="new-section-order" type="number" formControlName="order" min="0" />
            </div>
            <div class="row-actions form-btns">
              <button class="btn" type="submit" [disabled]="busy()">Add section</button>
            </div>
          </div>
          @if (newSectionForm.controls.title.touched && newSectionForm.controls.title.invalid) {
            <p class="field-error">Section title is required.</p>
          }
        </form>
      } @else {
        <div class="empty"><span class="big">😕</span><h1>Course not found</h1>
          <p><a class="btn" routerLink="/instructor/courses">Back to My Courses</a></p></div>
      }
    </div>

    <!-- Shared lesson fields (add + edit forms use the same FormGroup) -->
    <ng-template #lessonFields>
      <div [formGroup]="lessonForm">
        <label>Lesson title *</label>
        <input type="text" formControlName="title" placeholder="e.g. Introduction & setup" />
        <label>Video URL (YouTube) *</label>
        <input type="url" formControlName="videoUrl" placeholder="https://www.youtube.com/watch?v=…" />
        <div class="form-row">
          <div>
            <label>Duration (minutes)</label>
            <input type="number" formControlName="durationMinutes" min="0" />
          </div>
          <div>
            <label>Order</label>
            <input type="number" formControlName="order" min="0" />
          </div>
        </div>
        <label class="check-label">
          <input type="checkbox" formControlName="isPreview" />
          Free preview (anyone can watch without enrolling)
        </label>
        @if (lessonForm.touched && lessonForm.invalid) {
          <p class="field-error">Title and a valid video URL are required.</p>
        }
      </div>
    </ng-template>`,
  styles: [`
    .narrow { max-width: 920px; }
    .crumbs { color: var(--muted); margin: 26px 0 0; font-size: 14px; }
    .head { display: flex; justify-content: space-between; align-items: flex-end; gap: 16px; flex-wrap: wrap; }
    .head .grow { flex: 1 1 300px; min-width: 0; }
    .head h1 { overflow-wrap: anywhere; }
    h1 .badge { vertical-align: middle; }
    .section-card { padding: 20px 22px; margin-bottom: 18px; }
    .section-head { display: flex; justify-content: space-between; align-items: center; gap: 14px; flex-wrap: wrap; }
    .section-head h2 { margin: 0; font-size: 19px; overflow-wrap: anywhere; }
    .order-chip { display: inline-grid; place-items: center; min-width: 28px; height: 28px; padding: 0 6px;
      border-radius: 8px; background: var(--indigo-light); color: var(--indigo-dark);
      font-size: 14px; font-weight: 800; vertical-align: middle; }
    .small-chip { min-width: 24px; height: 24px; font-size: 12.5px; }
    .lessons { list-style: none; margin: 14px 0; padding: 0; }
    .lessons li { display: flex; justify-content: space-between; align-items: center; gap: 14px;
      flex-wrap: wrap; padding: 11px 0; border-bottom: 1px solid var(--border); }
    .lessons li:last-child { border-bottom: 0; }
    .lesson-title { display: flex; gap: 9px; align-items: center; flex-wrap: wrap; min-width: 0; overflow-wrap: anywhere; }
    .muted { color: var(--muted); font-size: 14px; }
    .inline-form { display: flex; gap: 14px; align-items: flex-end; flex-wrap: wrap; }
    .inline-form .grow { flex: 1 1 240px; min-width: 0; }
    .inline-form label { margin-top: 0; }
    .order-field { width: 110px; flex: none; }
    .form-btns { padding-bottom: 2px; }
    .lesson-form { width: 100%; }
    .lesson-form h3 { margin: 0 0 4px; }
    .add-form { border-top: 1px dashed var(--border); margin-top: 14px; padding-top: 16px; }
    .lesson-form .row-actions { margin-top: 16px; }
    .check-label { display: flex; align-items: center; gap: 9px; font-weight: 500; cursor: pointer; }
    .add-section { padding: 8px 22px 22px; margin-top: 26px; }
    .add-section h2 { font-size: 19px; }
  `],
})
export class CurriculumManager implements OnInit {
  private readonly api = inject(ApiService);
  private readonly fb = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly toast = inject(ToastService);
  readonly auth = inject(AuthService);

  readonly loading = signal(true);
  readonly busy = signal(false);
  readonly course = signal<CourseDetails | null>(null);
  readonly editingSectionId = signal<string | null>(null);
  readonly editingLessonId = signal<string | null>(null);
  readonly addingLessonTo = signal<string | null>(null);
  readonly duration = formatDuration;

  readonly sortedSections = computed(() =>
    [...(this.course()?.sections ?? [])].sort((a, b) => a.order - b.order));

  readonly newSectionForm = this.fb.nonNullable.group({
    title: ['', [Validators.required, Validators.minLength(2)]],
    order: [1, [Validators.required, Validators.min(0)]],
  });
  readonly sectionForm = this.fb.nonNullable.group({
    title: ['', [Validators.required, Validators.minLength(2)]],
    order: [1, [Validators.required, Validators.min(0)]],
  });
  readonly lessonForm = this.fb.nonNullable.group({
    title: ['', [Validators.required, Validators.minLength(2)]],
    videoUrl: ['', [Validators.required, Validators.pattern(/^https?:\/\/.+/i)]],
    durationMinutes: [10, [Validators.required, Validators.min(0)]],
    order: [1, [Validators.required, Validators.min(0)]],
    isPreview: [false],
  });

  private courseId = '';

  ngOnInit(): void {
    this.route.paramMap.subscribe(params => {
      const id = params.get('id');
      if (id) { this.courseId = id; this.load(); }
    });
  }

  private load(): void {
    this.loading.set(true);
    this.api.getCourse(this.courseId).subscribe({
      next: course => {
        this.course.set(course);
        this.loading.set(false);
        // Suggest the next order number for a new section.
        const next = Math.max(0, ...course.sections.map(s => s.order)) + 1;
        this.newSectionForm.controls.order.setValue(next);
      },
      error: err => {
        this.loading.set(false);
        this.toast.error(apiErrorMessage(err, 'Could not load this course.'));
      },
    });
  }

  /** After any curriculum change, reload so counts/orders are always fresh. */
  private reload(message: string): void {
    this.busy.set(false);
    this.editingSectionId.set(null);
    this.editingLessonId.set(null);
    this.addingLessonTo.set(null);
    this.toast.success(message);
    this.load();
  }
  private fail(err: unknown, fallback: string): void {
    this.busy.set(false);
    this.toast.error(apiErrorMessage(err, fallback));
  }

  sortedLessons(section: Section): Lesson[] {
    return [...section.lessons].sort((a, b) => a.order - b.order);
  }

  togglePublish(): void {
    const c = this.course();
    if (!c) return;
    this.busy.set(true);
    const request = c.status === 'Published'
      ? this.api.unpublishCourse(c.id) : this.api.publishCourse(c.id);
    request.subscribe({
      next: () => this.reload(c.status === 'Published'
        ? 'Course unpublished (now a draft).' : 'Course published! 🎉'),
      error: err => this.fail(err, 'Could not change publish status.'),
    });
  }

  // ---- Sections -----------------------------------------------------------
  addSection(): void {
    if (this.newSectionForm.invalid) { this.newSectionForm.markAllAsTouched(); return; }
    this.busy.set(true);
    const v = this.newSectionForm.getRawValue();
    this.api.createSection(this.courseId, { title: v.title.trim(), order: Number(v.order) || 0 })
      .subscribe({
        next: () => { this.newSectionForm.controls.title.reset(''); this.reload('Section added.'); },
        error: err => this.fail(err, 'Could not add the section.'),
      });
  }
  startEditSection(section: Section): void {
    this.editingSectionId.set(section.id);
    this.sectionForm.setValue({ title: section.title, order: section.order });
  }
  saveSection(section: Section): void {
    if (this.sectionForm.invalid) { this.sectionForm.markAllAsTouched(); return; }
    this.busy.set(true);
    const v = this.sectionForm.getRawValue();
    this.api.updateSection(this.courseId, section.id,
      { title: v.title.trim(), order: Number(v.order) || 0 }).subscribe({
      next: () => this.reload('Section updated.'),
      error: err => this.fail(err, 'Could not update the section.'),
    });
  }
  removeSection(section: Section): void {
    if (!confirm(`Delete section “${section.title}” and all its lessons?`)) return;
    this.busy.set(true);
    this.api.deleteSection(this.courseId, section.id).subscribe({
      next: () => this.reload('Section deleted.'),
      error: err => this.fail(err, 'Could not delete the section.'),
    });
  }

  // ---- Lessons ------------------------------------------------------------
  startAddLesson(section: Section): void {
    this.editingLessonId.set(null);
    this.addingLessonTo.set(section.id);
    const next = Math.max(0, ...section.lessons.map(l => l.order)) + 1;
    this.lessonForm.reset({
      title: '', videoUrl: '', durationMinutes: 10, order: next, isPreview: false,
    });
  }
  addLesson(section: Section): void {
    if (this.lessonForm.invalid) { this.lessonForm.markAllAsTouched(); return; }
    this.busy.set(true);
    this.api.createLesson(this.courseId, section.id, this.lessonPayload()).subscribe({
      next: () => this.reload('Lesson added.'),
      error: err => this.fail(err, 'Could not add the lesson.'),
    });
  }
  startEditLesson(lesson: Lesson): void {
    this.addingLessonTo.set(null);
    this.editingLessonId.set(lesson.id);
    this.lessonForm.setValue({
      title: lesson.title, videoUrl: lesson.videoUrl ?? '',
      durationMinutes: lesson.durationMinutes, order: lesson.order,
      isPreview: lesson.isPreview,
    });
  }
  saveLesson(section: Section, lesson: Lesson): void {
    if (this.lessonForm.invalid) { this.lessonForm.markAllAsTouched(); return; }
    this.busy.set(true);
    this.api.updateLesson(this.courseId, section.id, lesson.id, this.lessonPayload()).subscribe({
      next: () => this.reload('Lesson updated.'),
      error: err => this.fail(err, 'Could not update the lesson.'),
    });
  }
  removeLesson(section: Section, lesson: Lesson): void {
    if (!confirm(`Delete lesson “${lesson.title}”?`)) return;
    this.busy.set(true);
    this.api.deleteLesson(this.courseId, section.id, lesson.id).subscribe({
      next: () => this.reload('Lesson deleted.'),
      error: err => this.fail(err, 'Could not delete the lesson.'),
    });
  }

  private lessonPayload() {
    const v = this.lessonForm.getRawValue();
    return {
      title: v.title.trim(), videoUrl: v.videoUrl.trim(),
      durationMinutes: Number(v.durationMinutes) || 0,
      order: Number(v.order) || 0, isPreview: v.isPreview,
    };
  }
}
