import { Router } from 'express';
import type { ResultSetHeader, RowDataPacket } from 'mysql2';
import { requireAuth } from '../auth.ts';
import { pool } from '../db/pool.ts';
import { HttpError, requireId } from '../http-error.ts';

/** Admin space: check the guides and read the contact messages. */
export const adminRouter = Router();
adminRouter.use(requireAuth('admin'));

// GET /api/admin/overview  -> key figures, every guide (pending first), latest contact messages
adminRouter.get('/overview', async (_req, res) => {
  const [[counts]] = await pool.query<RowDataPacket[]>(
    `SELECT (SELECT COUNT(*) FROM users WHERE role = 'hiker') AS hikers,
            (SELECT COUNT(*) FROM users WHERE role = 'guide') AS guides,
            (SELECT COUNT(*) FROM users WHERE role = 'guide' AND NOT verified) AS pendingGuides,
            (SELECT COUNT(*) FROM bookings WHERE status = 'confirmed') AS bookings`,
  );
  const [guides] = await pool.query<RowDataPacket[]>(
    `SELECT id, name, email, region, experience_years AS experienceYears, verified,
            DATE_FORMAT(created_at, '%Y-%m-%d') AS joinedAt
     FROM users WHERE role = 'guide'
     ORDER BY verified, created_at DESC`,
  );
  const [messages] = await pool.query<RowDataPacket[]>(
    `SELECT id, name, email, subject, message, DATE_FORMAT(created_at, '%Y-%m-%d') AS sentAt
     FROM contact_messages ORDER BY created_at DESC, id DESC LIMIT 20`,
  );

  res.json({
    stats: {
      hikers: Number(counts!['hikers']),
      guides: Number(counts!['guides']),
      pendingGuides: Number(counts!['pendingGuides']),
      bookings: Number(counts!['bookings']),
    },
    guides: guides.map((g) => ({ ...g, verified: Boolean(g['verified']) })),
    messages,
  });
});

// PATCH /api/admin/guides/:id  { verified: boolean }  -> verify a guide, or take the badge back
adminRouter.patch('/guides/:id', async (req, res) => {
  const id = requireId(req.params.id);
  const verified = req.body?.verified;
  if (typeof verified !== 'boolean') throw new HttpError(400, 'verified must be true or false.');

  const [result] = await pool.query<ResultSetHeader>(
    "UPDATE users SET verified = ? WHERE id = ? AND role = 'guide'",
    [verified, id],
  );
  if (result.affectedRows === 0) throw new HttpError(404, 'This guide does not exist.');
  res.json({ id, verified });
});
