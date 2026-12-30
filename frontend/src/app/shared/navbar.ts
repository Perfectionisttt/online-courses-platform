import { Component, inject, signal } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../core/auth.service';

/**
 * Role-based navbar. On mobile (<=900px) the links + actions collapse behind a
 * hamburger button and open as a vertical panel under the bar — the bar itself
 * only ever shows brand + hamburger, so it can never overflow horizontally.
 */
@Component({
  selector: 'app-navbar',
  imports: [RouterLink, RouterLinkActive, NgTemplateOutlet],
  template: `
    <header class="nav">
      <div class="container bar">
        <a routerLink="/" class="brand" (click)="close()">🎓 Learn<span>Hub</span></a>

        <!-- Desktop links -->
        <nav class="links" aria-label="Main">
          <ng-container *ngTemplateOutlet="navLinks" />
        </nav>
        <div class="actions">
          <ng-container *ngTemplateOutlet="authActions" />
        </div>

        <!-- Mobile hamburger -->
        <button type="button" class="burger" (click)="toggle()"
                [attr.aria-expanded]="open()" aria-label="Toggle navigation menu">
          {{ open() ? '✕' : '☰' }}
        </button>
      </div>

      <!-- Mobile panel -->
      @if (open()) {
        <div class="mobile-panel">
          <nav aria-label="Mobile">
            <ng-container *ngTemplateOutlet="navLinks" />
          </nav>
          <div class="mobile-actions">
            <ng-container *ngTemplateOutlet="authActions" />
          </div>
        </div>
      }
    </header>

    <!-- Shared link/action blocks (rendered in desktop bar OR mobile panel) -->
    <ng-template #navLinks>
      <a routerLink="/" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }" (click)="close()">Home</a>
      <a routerLink="/courses" routerLinkActive="active" (click)="close()">Courses</a>
      @if (auth.hasRole('Student')) {
        <a routerLink="/my-learning" routerLinkActive="active" (click)="close()">My Learning</a>
        <a routerLink="/my-certificates" routerLinkActive="active" (click)="close()">Certificates</a>
      }
      @if (auth.hasRole('Instructor', 'Admin')) {
        <a routerLink="/instructor/courses" routerLinkActive="active" (click)="close()">My Courses</a>
      }
      @if (auth.hasRole('Admin')) {
        <a routerLink="/admin" routerLinkActive="active" (click)="close()">Admin</a>
      }
      <a routerLink="/verify" routerLinkActive="active" (click)="close()">Verify</a>
    </ng-template>

    <ng-template #authActions>
      @if (auth.user(); as user) {
        <span class="who">{{ user.fullName }} <em>({{ user.role }})</em></span>
        <button type="button" class="btn ghost small" (click)="logout()">Log out</button>
      } @else {
        <a routerLink="/login" class="btn ghost small" (click)="close()">Log in</a>
        <a routerLink="/register" class="btn small" (click)="close()">Register</a>
      }
    </ng-template>`,
  styles: [`
    .nav { background: #fff; border-bottom: 1px solid var(--border); position: sticky; top: 0; z-index: 100; }
    .bar { display: flex; align-items: center; gap: 26px; min-height: 66px; }
    .brand { font-size: 22px; font-weight: 800; color: var(--ink); white-space: nowrap; }
    .brand span { color: var(--violet); }
    .brand:hover { text-decoration: none; }
    .links { display: flex; gap: 20px; flex: 1; }
    .links a { color: var(--ink); font-weight: 600; font-size: 15px; white-space: nowrap; }
    .links a.active, .links a:hover { color: var(--indigo); text-decoration: none; }
    .actions { display: flex; align-items: center; gap: 10px; margin-left: auto; }
    .who { font-size: 14px; font-weight: 600; white-space: nowrap; }
    .who em { color: var(--muted); font-style: normal; font-weight: 500; }
    .burger { display: none; margin-left: auto; background: var(--indigo-light); color: var(--indigo-dark);
      border: 0; border-radius: 10px; width: 44px; height: 44px; font-size: 22px; cursor: pointer; flex: none; }
    .mobile-panel { display: none; }

    @media (max-width: 900px) {
      .links, .actions { display: none; }
      .burger { display: block; }
      .mobile-panel { display: block; border-top: 1px solid var(--border);
        padding: 10px 20px 18px; background: #fff; max-height: calc(100dvh - 66px); overflow-y: auto; }
      .mobile-panel nav a { display: block; padding: 12px 4px; font-weight: 600; font-size: 16px;
        color: var(--ink); border-bottom: 1px solid var(--border); }
      .mobile-panel nav a.active { color: var(--indigo); }
      .mobile-actions { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; padding-top: 16px; }
      .mobile-actions .who { white-space: normal; overflow-wrap: anywhere; }
    }
  `],
})
export class Navbar {
  readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  readonly open = signal(false);

  toggle(): void { this.open.update(v => !v); }
  close(): void { this.open.set(false); }
  logout(): void {
    this.close();
    this.auth.logout();
    void this.router.navigate(['/']);
  }
}
