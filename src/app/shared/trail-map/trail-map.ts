import {
  Component,
  DestroyRef,
  ElementRef,
  ViewEncapsulation,
  afterNextRender,
  effect,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { Router } from '@angular/router';
import type * as Leaflet from 'leaflet';

/** One pin on the map. Its popup shows the title, the subtitle and the links. */
export interface MapPoint {
  lat: number;
  lng: number;
  title: string;
  subtitle?: string;
  links?: { label: string; url: string }[];
}

const TUNISIA: [number, number] = [36.2, 9.9];

/**
 * Leaflet's CSS is built as its own file (angular.json, "inject": false) and added to the page
 * the first time a map is shown, instead of being loaded on every page.
 */
function loadLeafletCss(): void {
  if (document.getElementById('leaflet-css')) return;
  const link = document.createElement('link');
  link.id = 'leaflet-css';
  link.rel = 'stylesheet';
  link.href = 'leaflet.css';
  document.head.appendChild(link);
}

/**
 * Interactive map (Leaflet + OpenStreetMap tiles) with one pin per point.
 * Leaflet is downloaded only when a page shows a map, so other pages stay light.
 */
@Component({
  selector: 'app-trail-map',
  template: `<div #map class="trail-map" role="region" [attr.aria-label]="label()"></div>`,
  styleUrl: './trail-map.scss',
  // Leaflet builds its own HTML, which Angular's scoped styles cannot reach.
  encapsulation: ViewEncapsulation.None,
})
export class TrailMap {
  readonly points = input.required<MapPoint[]>();
  readonly label = input('Map');
  /** Zoom used when there is a single point. */
  readonly zoom = input(12);

  private readonly router = inject(Router);
  private readonly container = viewChild.required<ElementRef<HTMLElement>>('map');
  private readonly leaflet = signal<typeof Leaflet | null>(null);
  private map?: Leaflet.Map;
  private pins?: Leaflet.LayerGroup;
  private resize?: ResizeObserver;

  constructor() {
    afterNextRender(async () => {
      loadLeafletCss();
      // Leaflet is a CommonJS package: the dynamic import puts it under "default".
      const { default: L } = await import('leaflet');
      this.map = L.map(this.container().nativeElement, { scrollWheelZoom: false });
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 18,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      }).addTo(this.map);
      this.pins = L.layerGroup().addTo(this.map);
      // Leaflet measures its box once; tell it when the box changes size (layout, rotation).
      this.resize = new ResizeObserver(() => this.map?.invalidateSize());
      this.resize.observe(this.container().nativeElement);
      this.leaflet.set(L);
    });

    // Redraw the pins each time the points change (e.g. new search filters).
    effect(() => {
      const L = this.leaflet();
      const points = this.points();
      if (L) this.draw(L, points);
    });

    inject(DestroyRef).onDestroy(() => {
      this.resize?.disconnect();
      this.map?.remove();
    });
  }

  private draw(L: typeof Leaflet, points: MapPoint[]): void {
    const map = this.map!;
    this.pins!.clearLayers();
    // A div icon instead of Leaflet's default image: styled by our CSS, and focusable with Tab.
    const icon = L.divIcon({ className: 'trail-map__pin', iconSize: [22, 22] });
    for (const point of points) {
      L.marker([point.lat, point.lng], { icon, title: point.title, alt: point.title })
        .bindPopup(() => this.popup(point))
        .addTo(this.pins!);
    }

    if (points.length === 0) map.setView(TUNISIA, 7);
    else if (points.length === 1) map.setView([points[0].lat, points[0].lng], this.zoom());
    else map.fitBounds(L.latLngBounds(points.map((p) => [p.lat, p.lng])), { padding: [40, 40] });
  }

  /** Built with textContent, never innerHTML: titles are typed by guides. */
  private popup(point: MapPoint): HTMLElement {
    const box = document.createElement('div');
    const title = box.appendChild(document.createElement('strong'));
    title.textContent = point.title;
    if (point.subtitle) {
      box.appendChild(document.createElement('div')).textContent = point.subtitle;
    }
    if (point.links?.length) {
      const list = box.appendChild(document.createElement('ul'));
      for (const link of point.links) {
        const a = list
          .appendChild(document.createElement('li'))
          .appendChild(document.createElement('a'));
        a.href = link.url;
        a.textContent = link.label;
        // Stay in the Angular app instead of reloading the whole page.
        a.addEventListener('click', (event) => {
          event.preventDefault();
          this.router.navigateByUrl(link.url);
        });
      }
    }
    return box;
  }
}
