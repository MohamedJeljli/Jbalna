import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LANGS, Lang, TranslatePipe, lang, marker, setLang } from '../../core/i18n/i18n';

@Component({
  selector: 'app-footer',
  imports: [RouterLink, TranslatePipe],
  templateUrl: './footer.html',
  styleUrl: './footer.scss',
})
export class Footer {
  protected readonly year = new Date().getFullYear();

  protected readonly links: { path: string; label: string; fragment?: string }[] = [
    { path: '/about', label: marker('About') },
    { path: '/contact', label: marker('Contact') },
    { path: '/become-a-guide', label: marker('Become a guide') },
    { path: '/about', label: marker('FAQ'), fragment: 'faq' },
  ];

  protected readonly languages = LANGS;
  protected readonly current = lang;

  protected choose(code: Lang): void {
    if (code !== this.current) setLang(code);
  }
}
