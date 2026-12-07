import { DatePipe, NgTemplateOutlet } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth.service';
import { CommunityService } from '../../core/community.service';
import { apiMessage } from '../../core/load';
import { Post } from '../../core/models';
import { ToastService } from '../../core/toast.service';
import { t } from '../../core/i18n/i18n';
import { TranslatePipe } from '../../core/i18n/i18n';

const MESSAGE = [Validators.required, Validators.minLength(2), Validators.maxLength(1000)];

/** Community: hikers and guides share tips and trip stories, and answer each other. */
@Component({
  selector: 'app-community',
  imports: [TranslatePipe, DatePipe, NgTemplateOutlet, ReactiveFormsModule, RouterLink],
  templateUrl: './community.html',
  styleUrl: './community.scss',
})
export class Community {
  private readonly service = inject(CommunityService);
  private readonly toasts = inject(ToastService);
  protected readonly auth = inject(AuthService);

  protected readonly posts = signal<Post[] | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly sending = signal(false);
  /** The post whose reply box is open. */
  protected readonly replyingTo = signal<number | null>(null);

  // Each box is a FormGroup so that [formGroup] handles the submit (no page reload).
  protected readonly postForm = new FormGroup({
    body: new FormControl('', { nonNullable: true, validators: MESSAGE }),
  });
  protected readonly replyForm = new FormGroup({
    body: new FormControl('', { nonNullable: true, validators: MESSAGE }),
  });
  protected readonly message = this.postForm.controls.body;
  protected readonly reply = this.replyForm.controls.body;

  constructor() {
    this.load();
  }

  protected load(): void {
    this.error.set(null);
    this.service.list().subscribe({
      next: (posts) => this.posts.set(posts),
      error: (error) => this.error.set(apiMessage(error)),
    });
  }

  protected publish(): void {
    if (this.message.invalid) {
      this.message.markAsTouched();
      return;
    }
    this.sending.set(true);
    this.service.create(this.message.value).subscribe({
      next: (post) => {
        this.sending.set(false);
        this.message.reset();
        this.posts.update((posts) => [post, ...(posts ?? [])]);
        this.toasts.success(t('Your post is online.'));
      },
      error: (error) => {
        this.sending.set(false);
        this.toasts.error(apiMessage(error));
      },
    });
  }

  protected openReply(postId: number): void {
    this.replyingTo.set(this.replyingTo() === postId ? null : postId);
    this.reply.reset();
  }

  protected sendReply(post: Post): void {
    if (this.reply.invalid) {
      this.reply.markAsTouched();
      return;
    }
    this.sending.set(true);
    this.service.create(this.reply.value, post.id).subscribe({
      next: (answer) => {
        this.sending.set(false);
        this.replyingTo.set(null);
        this.posts.update((posts) =>
          (posts ?? []).map((p) =>
            p.id === post.id ? { ...p, replies: [...p.replies, answer] } : p,
          ),
        );
        this.toasts.success(t('Reply sent.'));
      },
      error: (error) => {
        this.sending.set(false);
        this.toasts.error(apiMessage(error));
      },
    });
  }

  /** The author can delete their post or reply; an admin can delete any. */
  protected canDelete(post: Post): boolean {
    const user = this.auth.user();
    return !!user && (user.id === post.author.id || user.role === 'admin');
  }

  protected remove(post: Post): void {
    const question = post.replies.length
      ? t('Delete this post and its replies?')
      : t('Delete this message?');
    if (!confirm(question)) return;
    this.service.delete(post.id).subscribe({
      next: () => {
        this.posts.update((posts) =>
          (posts ?? [])
            .filter((p) => p.id !== post.id)
            .map((p) => ({ ...p, replies: p.replies.filter((r) => r.id !== post.id) })),
        );
        this.toasts.success(t('Deleted.'));
      },
      error: (error) => this.toasts.error(apiMessage(error)),
    });
  }

  protected initial(name: string): string {
    return name.charAt(0).toUpperCase();
  }
}
