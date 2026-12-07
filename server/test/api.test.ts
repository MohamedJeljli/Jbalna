/**
 * npm test  (in server/)
 * End-to-end checks of the API: run "npm run db:setup" then "npm run api" first.
 * The tests change the demo data, so run db:setup again before each test run.
 */
import assert from 'node:assert/strict';
import { before, describe, test } from 'node:test';

const API = process.env.API_URL ?? 'http://localhost:3000';
const tokens: Record<string, string> = {};

async function call(method: string, path: string, as?: string, body?: unknown) {
  const res = await fetch(`${API}/api${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(as ? { Authorization: `Bearer ${tokens[as]}` } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : null };
}

before(async () => {
  for (const name of ['sami', 'lina', 'amira', 'karim', 'admin']) {
    const { status, body } = await call('POST', '/auth/login', undefined, {
      email: `${name}@jbalna.tn`,
      password: 'jbalna123',
    });
    assert.equal(status, 200, `login ${name}`);
    tokens[name] = body.token;
  }
});

describe('guide edits and cancels a hike', () => {
  // Amira's first Zaghouan hike: Sami booked 2 spots and Tom 3.
  let hike: { id: number; date: string; booked: number };
  const fields = () => ({
    date: hike.date,
    priceDt: 50,
    spots: 12,
    meetingPoint: 'Water Temple, 7:30',
  });

  before(async () => {
    const { body } = await call('GET', '/guides/me/dashboard', 'amira');
    hike = body.upcoming.find((h: { booked: number }) => h.booked === 5);
    assert.ok(hike, 'demo hike with 5 booked spots');
  });

  test('the owner can change price, spots and meeting point', async () => {
    const { status, body } = await call('PATCH', `/hikes/${hike.id}`, 'amira', fields());
    assert.equal(status, 200);
    assert.equal(body.priceDt, 50);
    assert.equal(body.meetingPoint, 'Water Temple, 7:30');
  });

  test('spots cannot go below the spots already booked', async () => {
    const { status } = await call('PATCH', `/hikes/${hike.id}`, 'amira', { ...fields(), spots: 4 });
    assert.equal(status, 409);
  });

  test('a date in the past is refused', async () => {
    const { status } = await call('PATCH', `/hikes/${hike.id}`, 'amira', {
      ...fields(),
      date: '2020-01-01',
    });
    assert.equal(status, 400);
  });

  test('another guide cannot touch it', async () => {
    assert.equal((await call('PATCH', `/hikes/${hike.id}`, 'karim', fields())).status, 404);
    assert.equal((await call('PATCH', `/hikes/${hike.id}/cancel`, 'karim')).status, 404);
  });

  test('a hiker cannot touch it', async () => {
    assert.equal((await call('PATCH', `/hikes/${hike.id}`, 'sami', fields())).status, 403);
  });

  test('cancelling cancels the bookings and tells the hiker', async () => {
    const { status, body } = await call('PATCH', `/hikes/${hike.id}/cancel`, 'amira');
    assert.equal(status, 200);
    assert.equal(body.cancelledBookings, 2);

    const mine = await call('GET', '/bookings/mine', 'sami');
    const booking = mine.body.find((b: { hikeId: number }) => b.hikeId === hike.id);
    assert.equal(booking.status, 'cancelled');
    assert.equal(booking.hikeCancelled, true);

    const list = await call('GET', '/hikes');
    assert.ok(!list.body.some((h: { id: number }) => h.id === hike.id), 'gone from Explore');
  });

  test('a cancelled hike cannot be edited, cancelled again or booked', async () => {
    assert.equal((await call('PATCH', `/hikes/${hike.id}`, 'amira', fields())).status, 409);
    assert.equal((await call('PATCH', `/hikes/${hike.id}/cancel`, 'amira')).status, 409);
    const booking = await call('POST', '/bookings', 'lina', { hikeId: hike.id, spots: 1 });
    assert.equal(booking.status, 409);
  });
});

describe('community', () => {
  let postId: number;

  test('anyone can read the posts, with their replies', async () => {
    const { status, body } = await call('GET', '/community');
    assert.equal(status, 200);
    assert.ok(body.length >= 2);
    assert.ok(body.some((p: { replies: unknown[] }) => p.replies.length > 0));
  });

  test('a visitor cannot post', async () => {
    assert.equal((await call('POST', '/community', undefined, { body: 'Hello' })).status, 401);
  });

  test('an empty message is refused', async () => {
    assert.equal((await call('POST', '/community', 'sami', { body: '   ' })).status, 400);
  });

  test('a hiker posts, and it comes first', async () => {
    const created = await call('POST', '/community', 'sami', { body: 'Who is up for Zaghouan?' });
    assert.equal(created.status, 201);
    assert.equal(created.body.author.name, 'Sami Haddad');
    postId = created.body.id;

    const { body } = await call('GET', '/community');
    assert.equal(body[0].id, postId);
  });

  test('a guide replies; a reply to a reply goes under the same post', async () => {
    const reply = await call('POST', '/community', 'amira', { body: 'Me!', parentId: postId });
    assert.equal(reply.status, 201);
    const nested = await call('POST', '/community', 'lina', {
      body: 'Me too',
      parentId: reply.body.id,
    });
    assert.equal(nested.body.parentId, postId);

    const { body } = await call('GET', '/community');
    const post = body.find((p: { id: number }) => p.id === postId);
    assert.deepEqual(
      post.replies.map((r: { body: string }) => r.body),
      ['Me!', 'Me too'],
    );
  });

  test('replying to a post that does not exist fails', async () => {
    const { status } = await call('POST', '/community', 'sami', {
      body: 'Hello',
      parentId: 999999,
    });
    assert.equal(status, 404);
  });

  test('only the author or an admin can delete', async () => {
    assert.equal((await call('DELETE', `/community/${postId}`, 'lina')).status, 404);
    assert.equal((await call('DELETE', `/community/${postId}`, 'sami')).status, 204);

    const other = await call('POST', '/community', 'lina', { body: 'Spam spam' });
    assert.equal((await call('DELETE', `/community/${other.body.id}`, 'admin')).status, 204);

    const { body } = await call('GET', '/community');
    assert.ok(!body.some((p: { id: number }) => p.id === postId || p.id === other.body.id));
  });
});

describe('guide profile', () => {
  const profile = {
    bio: 'Mountain leader in Zaghouan for eight years, first-aid trained.',
    region: 'Zaghouan',
    languages: 'Arabic,  French , English,',
    experienceYears: 9,
  };

  test('a guide updates their profile and it shows on the public page', async () => {
    const { status, body } = await call('PATCH', '/guides/me', 'amira', profile);
    assert.equal(status, 200);
    assert.deepEqual(body.languages, ['Arabic', 'French', 'English']);
    const pub = await call('GET', `/guides/${body.id}`);
    assert.equal(pub.body.experienceYears, 9);
  });

  test('a too short bio is refused', async () => {
    const { status } = await call('PATCH', '/guides/me', 'amira', { ...profile, bio: 'Hi' });
    assert.equal(status, 400);
  });

  test('a hiker has no guide profile to edit', async () => {
    assert.equal((await call('PATCH', '/guides/me', 'sami', profile)).status, 403);
  });
});

describe('rate limits', () => {
  test('the 11th wrong password in a row is blocked', async () => {
    const attempt = () =>
      call('POST', '/auth/login', undefined, { email: 'nobody@jbalna.tn', password: 'guess' });
    for (let i = 0; i < 10; i++) assert.equal((await attempt()).status, 401);
    assert.equal((await attempt()).status, 429);
  });

  test('a member cannot post more than 5 messages a minute', async () => {
    for (let i = 1; i <= 5; i++) {
      assert.equal(
        (await call('POST', '/community', 'karim', { body: `Message ${i}` })).status,
        201,
      );
    }
    assert.equal((await call('POST', '/community', 'karim', { body: 'Message 6' })).status, 429);
  });
});

describe('map coordinates', () => {
  const route = {
    title: 'Test trail',
    mountain: 'Djebel Zaghouan',
    region: 'Zaghouan',
    description: 'A test route to check the coordinates of the map.',
    level: 'Easy',
    distanceKm: 5,
    elevationM: 200,
    durationHours: 2,
  };

  test('the demo hikes carry the start of their trail', async () => {
    const { body } = await call('GET', '/hikes');
    assert.ok(body.length > 0);
    for (const hike of body) {
      assert.equal(typeof hike.route.lat, 'number');
      assert.equal(typeof hike.route.lng, 'number');
    }
  });

  test('a route can be created with or without coordinates', async () => {
    const withPoint = await call('POST', '/routes', 'amira', { ...route, lat: 36.35, lng: 10.11 });
    assert.equal(withPoint.status, 201);
    assert.equal(withPoint.body.lat, 36.35);
    const without = await call('POST', '/routes', 'amira', { ...route, lat: null, lng: '' });
    assert.equal(without.status, 201);
    assert.equal(without.body.lat, null);
  });

  test('half a point or a point outside Tunisia is refused', async () => {
    assert.equal((await call('POST', '/routes', 'amira', { ...route, lat: 36.35 })).status, 400);
    assert.equal(
      (await call('POST', '/routes', 'amira', { ...route, lat: 48.85, lng: 2.35 })).status,
      400,
    );
  });
});
