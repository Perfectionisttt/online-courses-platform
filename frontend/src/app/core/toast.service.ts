import { Injectable, signal } from '@angular/core';

export interface Toast { id: number; message: string; kind: 'success' | 'error'; }

/** Tiny toast notifications — no UI library needed. Rendered by shared/toasts. */
@Injectable({ providedIn: 'root' })
export class ToastService {
  readonly toasts = signal<Toast[]>([]);
  private nextId = 1;

  success(message: string): void { this.push(message, 'success'); }
  error(message: string): void { this.push(message, 'error'); }

  private push(message: string, kind: Toast['kind']): void {
    const id = this.nextId++;
    this.toasts.update(t => [...t, { id, message, kind }]);
    setTimeout(() => this.toasts.update(t => t.filter(x => x.id !== id)), 4500);
  }
}
