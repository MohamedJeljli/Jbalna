import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '../../core/i18n/i18n';

@Component({
  selector: 'app-not-found',
  imports: [RouterLink, TranslatePipe],
  template: `
    <section class="container page lost">
      <p class="eyebrow">{{ 'Error 404' | t }}</p>
      <h1>{{ 'This trail does not exist.' | t }}</h1>
      <p>{{ 'The page may have moved, or the link is wrong.' | t }}</p>
      <div class="lost__actions">
        <a class="btn btn--primary" routerLink="/">{{ 'Back to home' | t }}</a>
        <a class="btn btn--outline" routerLink="/explore">{{ 'Explore hikes' | t }}</a>
      </div>
    </section>
  `,
  styles: `
    .lost {
      display: grid;
      justify-items: start;
      gap: 14px;
      min-height: 50vh;
      align-content: center;
    }
    .lost__actions {
      display: flex;
      flex-wrap: wrap;
      gap: 10px;
      margin-top: 8px;
    }
  `,
})
export class NotFound {}
