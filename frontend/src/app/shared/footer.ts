import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-footer',
  imports: [RouterLink],
  template: `
    <footer>
      <div class="container cols">
        <div>
          <p class="brand">🎓 Learn<span>Hub</span></p>
          <p class="muted">Practical online courses with progress tracking
             and certificates anyone can verify.</p>
        </div>
        <nav>
          <h4>Explore</h4>
          <a routerLink="/courses">All courses</a>
          <a routerLink="/verify">Verify a certificate</a>
          <a routerLink="/register">Create account</a>
        </nav>
        <nav>
          <h4>Teach</h4>
          <a routerLink="/register">Become an instructor</a>
          <a routerLink="/instructor/courses">Instructor dashboard</a>
          <a routerLink="/login">Log in</a>
        </nav>
      </div>
      <div class="container legal">© {{ year }} LearnHub — built with ASP.NET Core + Angular.</div>
    </footer>`,
  styles: [`
    footer { margin-top: 70px; background: var(--ink); color: #cfcdea; }
    .cols { display: grid; grid-template-columns: 2fr 1fr 1fr; gap: 30px; padding: 44px 20px 26px; }
    .brand { font-size: 22px; font-weight: 800; color: #fff; margin: 0 0 8px; }
    .brand span { color: #a5b4fc; }
    .muted { margin: 0; max-width: 380px; font-size: 14.5px; }
    h4 { color: #fff; margin: 4px 0 12px; font-size: 15px; }
    nav a { display: block; color: #cfcdea; margin-bottom: 8px; font-size: 14.5px; }
    nav a:hover { color: #fff; }
    .legal { border-top: 1px solid rgba(255,255,255,.14); padding: 16px 20px 22px; font-size: 13.5px; }
    @media (max-width: 720px) { .cols { grid-template-columns: 1fr; gap: 22px; } }
  `],
})
export class Footer {
  readonly year = new Date().getFullYear();
}
