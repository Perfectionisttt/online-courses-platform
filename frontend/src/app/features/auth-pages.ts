import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../core/auth.service';
import { apiErrorMessage } from '../core/interceptors';
import { AuthResponse } from '../core/models';
import { ToastService } from '../core/toast.service';

/** Seeded demo accounts (also shown on the login page for one-click fill). */
const DEMO_ACCOUNTS = [
  { label: '👑 Admin', email: 'admin@courses.local', password: 'Admin123!' },
  { label: '🧑‍🏫 Instructor', email: 'instructor1@courses.local', password: 'Instructor123!' },
  { label: '🎓 Student', email: 'student@courses.local', password: 'Student123!' },
];

/** Where each role lands after login when there is no returnUrl. */
function roleHome(user: AuthResponse): string {
  switch (user.role) {
    case 'Admin': return '/admin';
    case 'Instructor': return '/instructor/courses';
    default: return '/my-learning';
  }
}

/** Shared by Login/Register (kept in one place so both look identical). */
const authStyles = `
  .narrow { max-width: 520px; }
  .auth-card { padding: 36px 34px; margin: 48px 0; }
  h1 { margin: 0 0 4px; font-size: 28px; }
  .sub { color: var(--muted); margin: 0 0 10px; }
  .submit { margin-top: 22px; padding: 13px; font-size: 16px; }
  .switch { text-align: center; color: var(--muted); margin: 20px 0 0; }
  .demo { margin-top: 26px; border-top: 1px dashed var(--border); padding-top: 16px; }
  .demo p { margin: 0 0 10px; font-size: 14px; color: var(--muted); }
  .demo-btn { display: block; width: 100%; text-align: left; margin-bottom: 8px; cursor: pointer;
    background: var(--indigo-light); color: var(--indigo-dark); border: 0; border-radius: 9px;
    padding: 9px 12px; font-size: 13.5px; font-family: inherit; overflow-wrap: anywhere; }
  .demo-btn:hover { background: var(--violet-light); }
  .role-choice { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
  .role-card { display: flex; flex-direction: column; align-items: center; gap: 2px; text-align: center;
    border: 2px solid var(--border); border-radius: 14px; padding: 18px 12px; cursor: pointer; margin: 0; }
  .role-card input { position: absolute; opacity: 0; }
  .role-card.selected { border-color: var(--indigo); background: var(--indigo-light); }
  .role-icon { font-size: 30px; }
  .role-card small { color: var(--muted); font-weight: 400; }
  @media (max-width: 480px) { .auth-card { padding: 28px 20px; margin: 28px 0; } }
`;

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule, RouterLink],
  template: `
    <div class="container narrow">
      <div class="card auth-card">
        <h1>Welcome back 👋</h1>
        <p class="sub">Log in to continue learning.</p>

        <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
          <label for="email">Email</label>
          <input id="email" type="email" formControlName="email" autocomplete="email"
                 placeholder="you@example.com" />
          @if (showError('email')) { <p class="field-error">Enter a valid email address.</p> }

          <label for="password">Password</label>
          <input id="password" type="password" formControlName="password"
                 autocomplete="current-password" placeholder="Your password" />
          @if (showError('password')) { <p class="field-error">Password is required.</p> }

          @if (error()) { <div class="form-error">{{ error() }}</div> }
          <button class="btn block submit" type="submit" [disabled]="busy()">
            {{ busy() ? 'Logging in…' : 'Log in' }}
          </button>
        </form>

        <p class="switch">New to LearnHub? <a routerLink="/register">Create an account</a></p>

        <div class="demo">
          <p><strong>Demo accounts</strong> — click to fill:</p>
          @for (d of demo; track d.email) {
            <button type="button" class="demo-btn" (click)="fill(d.email, d.password)">
              {{ d.label }} · {{ d.email }} / {{ d.password }}
            </button>
          }
        </div>
      </div>
    </div>`,
  styles: [authStyles],
})
export class Login {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly toast = inject(ToastService);

  readonly demo = DEMO_ACCOUNTS;
  readonly busy = signal(false);
  readonly error = signal('');
  readonly form = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', Validators.required],
  });

  showError(name: 'email' | 'password'): boolean {
    const c = this.form.controls[name];
    return c.touched && c.invalid;
  }
  fill(email: string, password: string): void {
    this.form.setValue({ email, password });
    this.error.set('');
  }
  submit(): void {
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    this.busy.set(true); this.error.set('');
    const { email, password } = this.form.getRawValue();
    this.auth.login(email.trim(), password).subscribe({
      next: user => {
        this.toast.success(`Welcome back, ${user.fullName}!`);
        const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl');
        void this.router.navigateByUrl(returnUrl || roleHome(user));
      },
      error: err => {
        this.busy.set(false);
        this.error.set(apiErrorMessage(err, 'Login failed. Check your email and password.'));
      },
    });
  }
}

@Component({
  selector: 'app-register',
  imports: [ReactiveFormsModule, RouterLink],
  template: `
    <div class="container narrow">
      <div class="card auth-card">
        <h1>Join LearnHub 🎓</h1>
        <p class="sub">Create your account to start learning — or teaching.</p>

        <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
          <label>I want to…</label>
          <div class="role-choice">
            <label class="role-card" [class.selected]="form.controls.role.value === 'Student'">
              <input type="radio" formControlName="role" value="Student" />
              <span class="role-icon">🎓</span><strong>Learn</strong>
              <small>Enroll in courses &amp; earn certificates</small>
            </label>
            <label class="role-card" [class.selected]="form.controls.role.value === 'Instructor'">
              <input type="radio" formControlName="role" value="Instructor" />
              <span class="role-icon">🧑‍🏫</span><strong>Teach</strong>
              <small>Publish courses for students</small>
            </label>
          </div>

          <label for="fullName">Full name</label>
          <input id="fullName" type="text" formControlName="fullName" autocomplete="name"
                 placeholder="e.g. Mahmoud Ahmed" />
          @if (showError('fullName')) { <p class="field-error">Enter your name (at least 3 characters).</p> }

          <label for="email">Email</label>
          <input id="email" type="email" formControlName="email" autocomplete="email"
                 placeholder="you@example.com" />
          @if (showError('email')) { <p class="field-error">Enter a valid email address.</p> }

          <label for="password">Password</label>
          <input id="password" type="password" formControlName="password"
                 autocomplete="new-password" placeholder="At least 6 characters" />
          @if (showError('password')) { <p class="field-error">Password must be at least 6 characters.</p> }

          @if (error()) { <div class="form-error">{{ error() }}</div> }
          <button class="btn block submit" type="submit" [disabled]="busy()">
            {{ busy() ? 'Creating account…' : 'Create account' }}
          </button>
        </form>

        <p class="switch">Already have an account? <a routerLink="/login">Log in</a></p>
      </div>
    </div>`,
  styles: [authStyles],
})
export class Register {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly toast = inject(ToastService);

  readonly busy = signal(false);
  readonly error = signal('');
  readonly form = this.fb.nonNullable.group({
    fullName: ['', [Validators.required, Validators.minLength(3)]],
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(6)]],
    role: ['Student' as 'Student' | 'Instructor', Validators.required],
  });

  showError(name: 'fullName' | 'email' | 'password'): boolean {
    const c = this.form.controls[name];
    return c.touched && c.invalid;
  }
  submit(): void {
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    this.busy.set(true); this.error.set('');
    const v = this.form.getRawValue();
    this.auth.register({
      fullName: v.fullName.trim(), email: v.email.trim(),
      password: v.password, role: v.role,
    }).subscribe({
      next: user => {
        this.toast.success(`Welcome to LearnHub, ${user.fullName}!`);
        const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl');
        void this.router.navigateByUrl(returnUrl || roleHome(user));
      },
      error: err => {
        this.busy.set(false);
        this.error.set(apiErrorMessage(err, 'Registration failed. Please try again.'));
      },
    });
  }
}
