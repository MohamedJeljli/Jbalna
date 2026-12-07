import { DatePipe } from '@angular/common';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, ParamMap, Router, RouterLink } from '@angular/router';
import { catchError, debounceTime, map, of, switchMap } from 'rxjs';
import { HikeService } from '../../core/hike.service';
import { LOADING, load } from '../../core/load';
import { Hike, HikeFilters, LEVELS } from '../../core/models';
import { HikePhoto } from '../../shared/hike-photo/hike-photo';
import { Stars } from '../../shared/stars/stars';
import { MapPoint, TrailMap } from '../../shared/trail-map/trail-map';
import { TranslatePipe, locale, t } from '../../core/i18n/i18n';

const NO_PRICE_LIMIT = 100;

/**
 * Explore hikes (wireframe 2/5). The filters live in the URL (?mountain=...&level=...),
 * so a search from the home page or a shared link opens the same results.
 */
@Component({
  selector: 'app-explore',
  imports: [TranslatePipe, ReactiveFormsModule, RouterLink, DatePipe, HikePhoto, Stars, TrailMap],
  templateUrl: './explore.html',
  styleUrl: './explore.scss',
})
export class Explore {
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly hikes = inject(HikeService);

  protected readonly levels = LEVELS;
  protected readonly noPriceLimit = NO_PRICE_LIMIT;
  protected readonly today = new Date().toISOString().slice(0, 10);
  protected readonly filtersOpen = signal(false);
  /** The map is hidden at first, so Leaflet is only downloaded by people who open it. */
  protected readonly showMap = signal(false);

  protected readonly filters = inject(FormBuilder).nonNullable.group({
    q: '',
    mountain: '',
    level: '',
    date: '',
    maxPrice: NO_PRICE_LIMIT,
    sort: 'date',
  });

  protected readonly mountains = toSignal(this.hikes.mountains().pipe(catchError(() => of([]))), {
    initialValue: [],
  });

  /** Results follow the URL: each change of query params runs a new search. */
  protected readonly results = toSignal(
    this.route.queryParamMap.pipe(
      map(toFilters),
      switchMap((filters) => load(this.hikes.list(filters))),
    ),
    { initialValue: LOADING },
  );

  /** One pin per trail of the results, listing its dates. */
  protected readonly mapPoints = computed(() => toMapPoints(this.results().data ?? []));

  constructor() {
    const destroyRef = inject(DestroyRef);

    // URL -> form (first load, home page search, back button)
    this.route.queryParamMap.pipe(takeUntilDestroyed(destroyRef)).subscribe((params) => {
      this.filters.patchValue(
        {
          q: params.get('q') ?? '',
          mountain: params.get('mountain') ?? '',
          level: params.get('level') ?? '',
          date: params.get('date') ?? '',
          maxPrice: Number(params.get('maxPrice')) || NO_PRICE_LIMIT,
          sort: params.get('sort') ?? 'date',
        },
        { emitEvent: false },
      );
    });

    // Form -> URL (debounced so typing in the search box does not fire a request per key)
    this.filters.valueChanges
      .pipe(debounceTime(250), takeUntilDestroyed(destroyRef))
      .subscribe(() => {
        const value = this.filters.getRawValue();
        const queryParams: Record<string, string> = {};
        if (value.q.trim()) queryParams['q'] = value.q.trim();
        if (value.mountain) queryParams['mountain'] = value.mountain;
        if (value.level) queryParams['level'] = value.level;
        if (value.date) queryParams['date'] = value.date;
        if (value.maxPrice < NO_PRICE_LIMIT) queryParams['maxPrice'] = String(value.maxPrice);
        if (value.sort !== 'date') queryParams['sort'] = value.sort;
        this.router.navigate([], { relativeTo: this.route, queryParams, replaceUrl: true });
      });
  }

  protected reset(): void {
    this.filters.reset();
  }

  protected toggleFilters(): void {
    this.filtersOpen.update((open) => !open);
  }
}

function toMapPoints(hikes: Hike[]): MapPoint[] {
  const byRoute = new Map<number, MapPoint>();
  for (const hike of hikes) {
    const { route } = hike;
    if (route.lat === null || route.lng === null) continue;
    const point = byRoute.get(route.id) ?? {
      lat: route.lat,
      lng: route.lng,
      title: route.title,
      subtitle: `${route.mountain} · ${t(route.level)}`,
      links: [],
    };
    const day = new Date(`${hike.date}T00:00`).toLocaleDateString(locale, {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
    });
    point.links!.push({
      label: `${day} · ${t('{n} DT', { n: hike.priceDt })} →`,
      url: `/hikes/${hike.id}`,
    });
    byRoute.set(route.id, point);
  }
  return [...byRoute.values()];
}

function toFilters(params: ParamMap): HikeFilters {
  const filters: HikeFilters = {};
  for (const key of ['q', 'mountain', 'level', 'date', 'maxPrice', 'sort'] as const) {
    const value = params.get(key);
    if (value) filters[key] = value;
  }
  return filters;
}
