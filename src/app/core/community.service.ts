import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { Post } from './models';

@Injectable({ providedIn: 'root' })
export class CommunityService {
  private readonly http = inject(HttpClient);

  list(): Observable<Post[]> {
    return this.http.get<Post[]>('/api/community');
  }

  /** A new post, or a reply when parentId is given. */
  create(body: string, parentId?: number): Observable<Post> {
    return this.http.post<Post>('/api/community', { body, parentId });
  }

  delete(id: number): Observable<unknown> {
    return this.http.delete(`/api/community/${id}`);
  }
}
