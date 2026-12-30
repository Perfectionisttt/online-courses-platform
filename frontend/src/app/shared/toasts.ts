import { Component, inject } from '@angular/core';
import { ToastService } from '../core/toast.service';

/** Renders the toast stack (bottom-right; full-width-ish on small screens). */
@Component({
  selector: 'app-toasts',
  template: `
    <div class="stack" aria-live="polite">
      @for (t of toast.toasts(); track t.id) {
        <div class="toast" [class.error]="t.kind === 'error'">
          {{ t.kind === 'success' ? '✅' : '⚠️' }} {{ t.message }}
        </div>
      }
    </div>`,
  styles: [`
    .stack { position: fixed; right: 18px; bottom: 18px; z-index: 200;
      display: flex; flex-direction: column; gap: 10px; max-width: min(380px, calc(100vw - 36px)); }
    .toast { background: var(--ink); color: #fff; padding: 13px 17px; border-radius: 12px;
      box-shadow: var(--shadow-lg); font-size: 14.5px; overflow-wrap: anywhere;
      animation: slide-in .2s ease; }
    .toast.error { background: var(--danger); }
    @keyframes slide-in { from { transform: translateY(10px); opacity: 0; } }
  `],
})
export class Toasts {
  readonly toast = inject(ToastService);
}
