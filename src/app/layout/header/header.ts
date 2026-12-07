import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive } from '@angular/router';
import { filter } from 'rxjs';
import { AuthService } from '../../core/auth.service';
import { ToastService } from '../../core/toast.service';

@Component({
  selector: 'app-header',
  imports: [RouterLink, RouterLinkActive],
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
      { path: '/explore', label: 'Explore' },
      { path: '/guides', label: 'Guides' },
      { path: '/community', label: 'Community' },
      { path: '/about', label: 'About' },
    ];
    const role = this.auth.user()?.role;
    if (role === 'hiker') links.push({ path: '/my-bookings', label: 'My bookings' });
    if (role === 'guide') links.push({ path: '/dashboard', label: 'Dashboard' });
    if (role === 'admin') links.push({ path: '/admin', label: 'Admin' });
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
    this.toasts.success('You are logged out. See you on the trail!');
    this.router.navigateByUrl('/');
  }
}
