import { Component, OnInit, inject, input, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ApiService } from '../core/api.service';
import { apiErrorMessage } from '../core/interceptors';
import { Certificate, CertificateVerification } from '../core/models';
import { ToastService } from '../core/toast.service';

/** Shared verify-by-code form + result card (used by both pages above). */
@Component({
  selector: 'app-verify-form',
  imports: [DatePipe, ReactiveFormsModule],
  template: `
    <form class="card verify-card" [formGroup]="form" (ngSubmit)="submit()">
      <label for="cert-code">Certificate code</label>
      <div class="verify-row">
        <input id="cert-code" type="text" formControlName="code"
               placeholder="e.g. CERT-2026-XXXXXX" autocomplete="off" />
        <button class="btn" type="submit" [disabled]="busy()">
          {{ busy() ? 'Checking…' : 'Verify' }}</button>
      </div>
      @if (form.controls.code.touched && form.controls.code.invalid) {
        <p class="field-error">Enter a certificate code.</p>
      }
    </form>

    @if (result(); as r) {
      @if (r.valid) {
        <div class="card result valid">
          <span class="result-icon">✅</span>
          <h3>Valid certificate</h3>
          <p><strong>{{ r.studentName }}</strong> completed
             <strong>{{ r.courseTitle }}</strong></p>
          <p class="muted">Issued {{ r.issuedAtUtc | date:'mediumDate' }} · Code <code>{{ r.code }}</code></p>
        </div>
      } @else {
        <div class="card result invalid">
          <span class="result-icon">❌</span>
          <h3>Not a valid certificate</h3>
          <p class="muted">Code <code>{{ r.code }}</code> does not match an issued certificate.
             Check for typos and try again.</p>
        </div>
      }
    }`,
  styles: [`
    .verify-card { padding: 22px; }
    .verify-card label { margin-top: 0; }
    .verify-row { display: flex; gap: 10px; }
    .verify-row input { flex: 1; min-width: 0; text-transform: uppercase; }
    .result { text-align: center; padding: 32px 24px; margin-top: 18px; }
    .result.valid { border: 2px solid var(--success); }
    .result.invalid { border: 2px solid var(--danger); }
    .result-icon { font-size: 44px; }
    .result h3 { margin: 8px 0; font-size: 22px; }
    .result p { margin: 4px 0; overflow-wrap: anywhere; }
    .muted { color: var(--muted); }
    code { background: var(--indigo-light); color: var(--indigo-dark);
      padding: 2px 9px; border-radius: 7px; font-weight: 700; overflow-wrap: anywhere; }
    @media (max-width: 520px) { .verify-row { flex-direction: column; } }
  `],
})
export class VerifyForm implements OnInit {
  private readonly api = inject(ApiService);
  private readonly fb = inject(FormBuilder);

  /** Pre-filled code (from ?code= on the public page). Set via input binding below. */
  readonly initialCode = input('');
  readonly busy = signal(false);
  readonly result = signal<CertificateVerification | null>(null);
  readonly form = this.fb.nonNullable.group({
    code: ['', [Validators.required, Validators.minLength(3)]],
  });

  ngOnInit(): void {
    if (this.initialCode()) {
      this.form.controls.code.setValue(this.initialCode());
      this.submit();
    }
  }

  submit(): void {
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    const code = this.form.controls.code.value.trim();
    this.busy.set(true);
    this.result.set(null);
    this.api.verifyCertificate(code).subscribe({
      next: r => { this.busy.set(false); this.result.set(r); },
      error: err => {
        this.busy.set(false);
        // 404 = unknown code: show the "invalid" card instead of an error toast.
        if ((err as { status?: number })?.status === 404) {
          this.result.set({ code, studentName: '', courseTitle: '', issuedAtUtc: '', valid: false });
        } else {
          this.result.set({ code, studentName: '', courseTitle: '', issuedAtUtc: '', valid: false });
        }
      },
    });
  }
}

const certStyles = `
  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(340px,100%),1fr)); gap: 22px; }
  .cert { padding: 28px 24px; text-align: center; border-top: 6px solid var(--violet); }
  .cert-icon { font-size: 46px; }
  .cert-label { text-transform: uppercase; letter-spacing: .12em; font-size: 12px;
    color: var(--violet); font-weight: 800; margin: 8px 0 4px; }
  .cert h3 { margin: 0 0 8px; font-size: 20px; overflow-wrap: anywhere; }
  .muted { color: var(--muted); margin: 0; }
  .code-row { display: flex; justify-content: center; align-items: center; gap: 10px; flex-wrap: wrap; margin: 16px 0; }
  code { background: var(--indigo-light); color: var(--indigo-dark);
    padding: 5px 12px; border-radius: 8px; font-weight: 800; overflow-wrap: anywhere; }
  .verify-section { margin-top: 52px; max-width: 680px; }
`;

/** Student's earned certificates + a verify-by-code form. */
@Component({
  selector: 'app-my-certificates',
  imports: [DatePipe, RouterLink, VerifyForm],
  template: `
    <div class="container">
      <h1 class="page-title">My Certificates 🏆</h1>
      <p class="page-sub">Certificates you earned by finishing a course 100%.
         Anyone can verify a code on the <a routerLink="/verify">public verify page</a>.</p>

      @if (loading()) {
        <div class="spinner" aria-label="Loading certificates"></div>
      } @else if (certificates().length) {
        <div class="grid">
          @for (cert of certificates(); track cert.id) {
            <article class="card cert">
              <span class="cert-icon">🎓</span>
              <p class="cert-label">Certificate of completion</p>
              <h3>{{ cert.courseTitle }}</h3>
              <p class="muted">Awarded to <strong>{{ cert.studentName }}</strong><br />
                 Issued {{ cert.issuedAtUtc | date:'mediumDate' }}</p>
              <p class="code-row"><code>{{ cert.code }}</code>
                <button type="button" class="btn ghost small" (click)="copy(cert.code)">Copy</button>
              </p>
              <a class="btn small" routerLink="/verify" [queryParams]="{ code: cert.code }">
                Verify this certificate</a>
            </article>
          }
        </div>
      } @else {
        <div class="empty card">
          <span class="big">🏅</span>
          No certificates yet — finish a course to earn your first one.
          <p><a class="btn" routerLink="/my-learning">Go to My Learning</a></p>
        </div>
      }

      <section class="verify-section">
        <h2 class="section-title">Verify a certificate</h2>
        <p class="section-sub">Enter any LearnHub certificate code to check it.</p>
        <app-verify-form />
      </section>
    </div>`,
  styles: [certStyles],
})
export class MyCertificates implements OnInit {
  private readonly api = inject(ApiService);
  private readonly toast = inject(ToastService);
  readonly loading = signal(true);
  readonly certificates = signal<Certificate[]>([]);

  ngOnInit(): void {
    this.api.getMyCertificates().subscribe({
      next: list => { this.certificates.set(list); this.loading.set(false); },
      error: err => {
        this.loading.set(false);
        this.toast.error(apiErrorMessage(err, 'Could not load your certificates.'));
      },
    });
  }

  copy(code: string): void {
    // Clipboard API needs a secure context; fall back to a toast with the code.
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(code)
        .then(() => this.toast.success('Certificate code copied.'))
        .catch(() => this.toast.success(`Certificate code: ${code}`));
    } else {
      this.toast.success(`Certificate code: ${code}`);
    }
  }
}

/** Public page: verify any certificate code (no login needed). */
@Component({
  selector: 'app-verify-certificate',
  imports: [VerifyForm],
  template: `
    <div class="container narrow">
      <h1 class="page-title">Verify a certificate 🔎</h1>
      <p class="page-sub">Enter the code printed on a LearnHub certificate
         to confirm it is genuine.</p>
      <app-verify-form [initialCode]="initialCode" />
    </div>`,
  styles: [`.narrow { max-width: 680px; }`],
})
export class VerifyCertificate {
  private readonly route = inject(ActivatedRoute);
  readonly initialCode = this.route.snapshot.queryParamMap.get('code') ?? '';
}

