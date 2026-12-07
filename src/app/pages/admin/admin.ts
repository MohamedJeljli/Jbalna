import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AdminService } from '../../core/admin.service';
import { apiMessage } from '../../core/load';
import { AdminGuide, AdminOverview } from '../../core/models';
import { ToastService } from '../../core/toast.service';
import { t } from '../../core/i18n/i18n';
import { TranslatePipe } from '../../core/i18n/i18n';

/** Admin space (sitemap of Objective 2): verify the guides and read the contact messages. */
@Component({
  selector: 'app-admin',
  imports: [TranslatePipe, RouterLink, DatePipe],
  templateUrl: './admin.html',
  styleUrl: './admin.scss',
})
export class AdminPage {
  private readonly service = inject(AdminService);
  private readonly toasts = inject(ToastService);

  protected readonly data = signal<AdminOverview | null>(null);
  protected readonly error = signal<string | null>(null);
  /** Guide whose verification is being saved (disables its button). */
  protected readonly busy = signal<number | null>(null);

  constructor() {
    this.load();
  }

  protected load(): void {
    this.error.set(null);
    this.service.overview().subscribe({
      next: (data) => this.data.set(data),
      error: (error) => this.error.set(apiMessage(error)),
    });
  }

  protected toggleVerified(guide: AdminGuide): void {
    const verified = !guide.verified;
    this.busy.set(guide.id);
    this.service.setVerified(guide.id, verified).subscribe({
      next: () => {
        this.busy.set(null);
        // Update the table and the "pending" counter without reloading everything.
        this.data.update(
          (d) =>
            d && {
              ...d,
              stats: { ...d.stats, pendingGuides: d.stats.pendingGuides + (verified ? -1 : 1) },
              guides: d.guides.map((g) => (g.id === guide.id ? { ...g, verified } : g)),
            },
        );
        this.toasts.success(
          verified
            ? t('{name} is now a verified guide.', { name: guide.name })
            : t('{name} is back to pending.', { name: guide.name }),
        );
      },
      error: (error) => {
        this.busy.set(null);
        this.toasts.error(apiMessage(error));
      },
    });
  }
}
