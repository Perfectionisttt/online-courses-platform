import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-not-found',
  imports: [RouterLink],
  template: `
    <div class="container empty">
      <span class="big">🧭</span>
      <h1>404 — Page not found</h1>
      <p>The page you are looking for does not exist (or moved).</p>
      <p><a class="btn" routerLink="/">Back to home</a></p>
    </div>`,
})
export class NotFound {}
