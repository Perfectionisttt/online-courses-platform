import { Component, computed, input } from '@angular/core';

/** Read-only 5-star display, e.g. <app-stars [rating]="4.6" /> -> ★★★★★ (4 full + 1 dim). */
@Component({
  selector: 'app-stars',
  template: `
    <span class="stars" role="img" [attr.aria-label]="'Rated ' + rating() + ' out of 5'">
      <span class="filled">{{ filled() }}</span><span class="dim">{{ dim() }}</span>
    </span>`,
  styles: [`
    .stars { letter-spacing: 1px; font-size: 15px; white-space: nowrap; }
    .filled { color: var(--star); }
    .dim { color: #d8d6ea; }
  `],
})
export class Stars {
  readonly rating = input(0);
  private readonly full = computed(() => Math.max(0, Math.min(5, Math.round(this.rating()))));
  readonly filled = computed(() => '★'.repeat(this.full()));
  readonly dim = computed(() => '★'.repeat(5 - this.full()));
}
