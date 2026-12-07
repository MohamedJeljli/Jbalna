import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { Footer } from './layout/footer/footer';
import { Header } from './layout/header/header';
import { Toasts } from './shared/toasts/toasts';
import { TranslatePipe } from './core/i18n/i18n';

@Component({
  imports: [TranslatePipe, RouterOutlet, Header, Footer, Toasts],
  selector: 'app-root',
  styleUrl: './app.scss',
  templateUrl: './app.html',
})
export class App {}
