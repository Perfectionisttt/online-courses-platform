import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { Navbar } from './shared/navbar';
import { Footer } from './shared/footer';
import { Toasts } from './shared/toasts';

/** App shell: navbar + routed page + footer + toast stack. */
@Component({
  selector: 'app-root',
  imports: [RouterOutlet, Navbar, Footer, Toasts],
  template: `
    <app-navbar />
    <main><router-outlet /></main>
    <app-footer />
    <app-toasts />`,
  styles: [`main { min-height: 62vh; }`],
})
export class App {}
