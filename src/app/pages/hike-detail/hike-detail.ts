import { DatePipe } from '@angular/common';
import { Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { switchMap } from 'rxjs';
import { AuthService } from '../../core/auth.service';
import { BookingService } from '../../core/booking.service';
import { HikeService } from '../../core/hike.service';
import { LOADING, apiMessage, load } from '../../core/load';
import { photosOf } from '../../core/photos';
import { ToastService } from '../../core/toast.service';
import { MountainArt } from '../../shared/mountain-art/mountain-art';
import { Stars } from '../../shared/stars/stars';
import { MapPoint, TrailMap } from '../../shared/trail-map/trail-map';
import { TranslatePipe, locale, t } from '../../core/i18n/i18n';

const MAX_SPOTS_PER_BOOKING = 10;

/** Hike page (wireframe 3/5): facts, description, meeting point, guide card and booking card. */
@Component({
  selector: 'app-hike-detail',
  imports: [TranslatePipe, RouterLink, DatePipe, MountainArt, Stars, TrailMap],
  templateUrl: './hike-detail.html',
  styleUrl: './hike-detail.scss',
})
export class HikeDetailPage {
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);
  private readonly bookings = inject(BookingService);
  private readonly toasts = inject(ToastService);
  private readonly hikes = inject(HikeService);

  /** The ":id" of the URL (component input binding). */
  readonly id = input.required<string>();

  protected readonly state = toSignal(
    toObservable(this.id).pipe(switchMap((id) => load(this.hikes.get(id)))),
    {
      initialValue: LOADING,
    },
  );
  protected readonly hike = computed(() => this.state().data);

  /** Gallery: photos of the mountain, and the one shown in large (back to the first on another hike). */
  protected readonly photos = computed(() => {
    const route = this.hike()?.route;
    return route ? photosOf(route.mountain, route.level) : [];
  });
  protected readonly photoIndex = linkedSignal(() => (this.photos(), 0));
  protected readonly shown = computed(() => this.photos()[this.photoIndex()] ?? null);

  /** Date chosen in the booking card: this hike by default, or another date of the same route. */
  protected readonly selectedId = linkedSignal(() => {
    const hike = this.hike();
    if (!hike) return null;
    return hike.dates.some((d) => d.id === hike.id) ? hike.id : (hike.dates[0]?.id ?? null);
  });
  protected readonly selected = computed(
    () => this.hike()?.dates.find((d) => d.id === this.selectedId()) ?? null,
  );

  protected readonly spots = linkedSignal<number>(() => (this.selectedId() ? 1 : 0));
  protected readonly maxSpots = computed(() =>
    Math.min(this.selected()?.spotsLeft ?? 0, MAX_SPOTS_PER_BOOKING),
  );
  protected readonly total = computed(() => (this.selected()?.priceDt ?? 0) * this.spots());
  protected readonly booking = signal(false);

  protected readonly user = this.auth.user;
  /** The start of the trail on the map, when the guide gave its coordinates. */
  protected readonly mapPoints = computed<MapPoint[]>(() => {
    const route = this.hike()?.route;
    if (!route || route.lat === null || route.lng === null) return [];
    return [{ lat: route.lat, lng: route.lng, title: route.title, subtitle: route.mountain }];
  });

  protected readonly languages = computed(() =>
    new Intl.ListFormat(locale).format(
      (this.hike()?.guide.languages ?? '').split(',').map((language) => t(language.trim())),
    ),
  );

  protected changeSpots(delta: number): void {
    this.spots.update((n) => Math.min(Math.max(1, n + delta), this.maxSpots()));
  }

  protected book(): void {
    const selected = this.selected();
    if (!selected) return;

    const user = this.user();
    if (!user) {
      this.router.navigate(['/login'], { queryParams: { returnUrl: this.router.url } });
      return;
    }
    if (user.role !== 'hiker') {
      this.toasts.error(t('Bookings are made with a hiker account.'));
      return;
    }

    this.booking.set(true);
    this.bookings.book(selected.id, this.spots()).subscribe({
      next: () => {
        const n = this.spots();
        this.toasts.success(
          t(n === 1 ? 'Booked! 1 spot on {mountain}.' : 'Booked! {n} spots on {mountain}.', {
            n,
            mountain: this.hike()?.route.mountain ?? '',
          }),
        );
        this.router.navigateByUrl('/my-bookings');
      },
      error: (error) => {
        this.booking.set(false);
        this.toasts.error(apiMessage(error));
      },
    });
  }
}
