import { inject } from '@angular/core';
import { Router, Routes } from '@angular/router';
import { roleGuard } from './core/auth.guard';
import { marker } from './core/i18n/i18n';
import { Home } from './pages/home/home';

// Sitemap of Objective 2. Pages other than Home are loaded on demand (lazy loading)
// to keep the first download small.
export const routes: Routes = [
  { path: '', component: Home, title: marker('Jbalna · Find your guide, conquer your mountain') },

  // Public pages
  {
    path: 'explore',
    title: marker('Explore hikes · Jbalna'),
    loadComponent: () => import('./pages/explore/explore').then((m) => m.Explore),
  },
  {
    path: 'hikes/:id',
    title: marker('Hike · Jbalna'),
    loadComponent: () => import('./pages/hike-detail/hike-detail').then((m) => m.HikeDetailPage),
  },
  {
    path: 'guides',
    title: marker('Guides · Jbalna'),
    loadComponent: () => import('./pages/guides/guides').then((m) => m.Guides),
  },
  {
    path: 'guides/:id',
    title: marker('Guide profile · Jbalna'),
    loadComponent: () =>
      import('./pages/guide-profile/guide-profile').then((m) => m.GuideProfilePage),
  },
  {
    path: 'community',
    title: marker('Community · Jbalna'),
    loadComponent: () => import('./pages/community/community').then((m) => m.Community),
  },
  {
    path: 'about',
    title: marker('About us · Jbalna'),
    loadComponent: () => import('./pages/about/about').then((m) => m.About),
  },
  {
    path: 'contact',
    title: marker('Contact · Jbalna'),
    loadComponent: () => import('./pages/contact/contact').then((m) => m.Contact),
  },
  {
    path: 'login',
    title: marker('Log in · Jbalna'),
    loadComponent: () => import('./pages/login/login').then((m) => m.Login),
  },
  {
    path: 'signup',
    title: marker('Sign up · Jbalna'),
    loadComponent: () => import('./pages/signup/signup').then((m) => m.Signup),
  },
  {
    path: 'become-a-guide',
    redirectTo: () => inject(Router).createUrlTree(['/signup'], { queryParams: { role: 'guide' } }),
  },

  // Hiker space
  {
    path: 'my-bookings',
    title: marker('My bookings · Jbalna'),
    canActivate: [roleGuard('hiker')],
    loadComponent: () => import('./pages/my-bookings/my-bookings').then((m) => m.MyBookings),
  },

  // Guide space
  {
    path: 'dashboard',
    title: marker('Guide dashboard · Jbalna'),
    canActivate: [roleGuard('guide')],
    loadComponent: () =>
      import('./pages/guide-dashboard/guide-dashboard').then((m) => m.GuideDashboardPage),
  },

  // Admin space
  {
    path: 'admin',
    title: marker('Admin · Jbalna'),
    canActivate: [roleGuard('admin')],
    loadComponent: () => import('./pages/admin/admin').then((m) => m.AdminPage),
  },

  {
    path: '**',
    title: marker('Page not found · Jbalna'),
    loadComponent: () => import('./pages/not-found/not-found').then((m) => m.NotFound),
  },
];
