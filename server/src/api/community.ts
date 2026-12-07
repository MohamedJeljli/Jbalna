import { Router } from 'express';
import type { ResultSetHeader, RowDataPacket } from 'mysql2';
import { currentUser, requireAuth } from '../auth.ts';
import { pool } from '../db/pool.ts';
import { HttpError, requireId, requireText } from '../http-error.ts';
import { rateLimit } from '../rate-limit.ts';

export const communityRouter = Router();

const POST_SELECT = `
  SELECT p.id, p.parent_id AS parentId, p.body,
         DATE_FORMAT(p.created_at, '%Y-%m-%dT%H:%i:%s') AS createdAt,
         u.id AS authorId, u.name AS authorName, u.role AS authorRole, u.verified AS authorVerified
  FROM posts p JOIN users u ON u.id = p.user_id
`;

function toPost(row: RowDataPacket) {
  return {
    id: row['id'] as number,
    body: row['body'] as string,
    createdAt: row['createdAt'] as string,
    author: {
      id: row['authorId'] as number,
      name: row['authorName'] as string,
      role: row['authorRole'] as string,
      verified: Boolean(row['authorVerified']),
    },
  };
}

// GET /api/community  -> the 50 latest posts, newest first, each with its replies (oldest first)
communityRouter.get('/', async (_req, res) => {
  const [posts] = await pool.query<RowDataPacket[]>(
    `${POST_SELECT} WHERE p.parent_id IS NULL ORDER BY p.created_at DESC, p.id DESC LIMIT 50`,
  );
  const ids = posts.map((p) => p['id']);
  const [replies] = ids.length
    ? await pool.query<RowDataPacket[]>(
        `${POST_SELECT} WHERE p.parent_id IN (?) ORDER BY p.created_at, p.id`,
        [ids],
      )
    : [[] as RowDataPacket[]];

  res.json(
    posts.map((post) => ({
      ...toPost(post),
      replies: replies.filter((r) => r['parentId'] === post['id']).map(toPost),
    })),
  );
});

// Against spam: 5 messages per member per minute.
const postLimit = rateLimit({
  max: 5,
  windowMs: 60_000,
  key: (_req, res) => String(currentUser(res).id),
  message: 'You are posting too fast. Please wait a minute.',
});

// POST /api/community  (logged in)  { body, parentId? }  -> a new post, or a reply to a post
communityRouter.post('/', requireAuth(), postLimit, async (req, res) => {
  const user = currentUser(res);
  const body = requireText(req.body?.body, 'Message', 2, 1000);
  let parentId: number | null = null;
  if (req.body?.parentId != null) {
    const [parent] = await pool.query<RowDataPacket[]>(
      'SELECT id, parent_id AS parentId FROM posts WHERE id = ?',
      [requireId(req.body.parentId)],
    );
    if (!parent[0]) throw new HttpError(404, 'This post no longer exists.');
    parentId = parent[0]['parentId'] ?? parent[0]['id'];
  }

  const [result] = await pool.query<ResultSetHeader>(
    'INSERT INTO posts (user_id, parent_id, body) VALUES (?, ?, ?)',
    [user.id, parentId, body],
  );
  const [rows] = await pool.query<RowDataPacket[]>(`${POST_SELECT} WHERE p.id = ?`, [
    result.insertId,
  ]);
  res.status(201).json({ ...toPost(rows[0]!), parentId, replies: [] });
});

// DELETE /api/community/:id  (its author, or an admin)  -> its replies are deleted with it
communityRouter.delete('/:id', requireAuth(), async (req, res) => {
  const user = currentUser(res);
  const id = requireId(req.params.id);
  const [result] = await pool.query<ResultSetHeader>(
    'DELETE FROM posts WHERE id = ? AND (user_id = ? OR ? = TRUE)',
    [id, user.id, user.role === 'admin'],
  );
  if (result.affectedRows === 0) throw new HttpError(404, 'Post not found among yours.');
  res.status(204).end();
});
