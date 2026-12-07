import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive } from '@angular/router';
import { filter } from 'rxjs';
import { AuthService } from '../../core/auth.service';
import { ToastService } from '../../core/toast.service';
import { marker, t } from '../../core/i18n/i18n';
import { TranslatePipe } from '../../core/i18n/i18n';

@Component({
  selector: 'app-header',
  imports: [TranslatePipe, RouterLink, RouterLinkActive],
  templateUrl: './header.html',
  styleUrl: './header.scss',
})
export class Header {
  private readonly router = inject(Router);
  private readonly toasts = inject(ToastService);
  protected readonly auth = inject(AuthService);
  protected readonly menuOpen = signal(false);

  /** Main menu, plus the personal space of the logged-in user. */
  protected readonly links = computed(() => {
    const links = [
      { path: '/explore', label: marker('Explore') },
      { path: '/guides', label: marker('Guides') },
      { path: '/community', label: marker('Community') },
      { path: '/about', label: marker('About') },
    ];
    const role = this.auth.user()?.role;
    if (role === 'hiker') links.push({ path: '/my-bookings', label: marker('My bookings') });
    if (role === 'guide') links.push({ path: '/dashboard', label: marker('Dashboard') });
    if (role === 'admin') links.push({ path: '/admin', label: marker('Admin') });
    return links;
  });

  constructor() {
    // Close the phone menu once a link has taken us to another page.
    this.router.events
      .pipe(
        filter((event) => event instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe(() => this.closeMenu());
  }

  protected readonly firstName = computed(() => this.auth.user()?.name.split(' ')[0] ?? '');

  protected toggleMenu(): void {
    this.menuOpen.update((open) => !open);
  }

  protected closeMenu(): void {
    this.menuOpen.set(false);
  }

  protected logout(): void {
    this.closeMenu();
    this.auth.logout();
    this.toasts.success(t('You are logged out. See you on the trail!'));
    this.router.navigateByUrl('/');
  }
}
