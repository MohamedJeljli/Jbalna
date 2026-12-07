# Jbalna

Jbalna ("our mountains" in Tunisian derja) is a website where hikers can find and book a local mountain guide in Tunisia. Guides post their routes and the dates of their hikes, hikers search, book a spot and leave a review after the hike.

This is our work for Objectives 3 and 4 of the Projet Web course at SUP'COM (2025/2026).

Group 1: Mahmoud Chtourou and Mohamed Jeljli
Supervisor: Dr. Maroua Nouioua

## What we used

- Front-end: Angular 22 with SCSS
- Back-end: Node.js and Express 5, in TypeScript
- Database: MySQL 8
- Login: JWT tokens, passwords hashed with bcrypt

We chose Angular because the site has several pages and two kinds of accounts, so we needed routing with guards (a hiker must not open the guide dashboard) and proper forms with validation. It also lets us write TypeScript on both sides, since the API is in TypeScript too.

For the back-end we kept it small: an Express REST API. Node can run the `.ts` files directly, so the server has no build step.

We went with MySQL because the data is relational (users, routes, hikes, bookings, reviews). Booking uses a transaction so two people can't take the last spot at the same time.

We did not use a UI library. The styles are written by hand in SCSS to match the graphic charter from Objective 2 (same colours, Oswald and Public Sans fonts, difficulty badges).

## Pages

- Home (`/`): quick search and the most booked hikes of the week
- Explore (`/explore`): search with filters (mountain, level, date, max price) and sorting. The filters are saved in the URL so a search can be shared. "Show map" puts the results on a map, one pin per trail.
- Hike details (`/hikes/:id`): information about the hike, the guide, the booking card (date, number of spots, total price) and a map of where the trail starts
- Guides (`/guides`) and guide profile (`/guides/:id`): list of guides with a language filter, then bio, upcoming hikes and reviews
- Sign up and log in (`/signup`, `/login`): the user picks a role, hiker or guide
- My bookings (`/my-bookings`, hikers only): upcoming bookings with cancel, past hikes with "Leave a review"
- Guide dashboard (`/dashboard`, guides only): numbers, upcoming hikes with the list of participants, create a route, publish, edit or cancel a hike (cancelling also cancels its bookings, and hikers see "Cancelled by the guide"), edit the public profile (bio, region, languages, experience)
- Community (`/community`): everyone can read; logged-in hikers, guides and admins write posts and reply to them. Authors delete their own messages, the admin can delete any.
- About and FAQ (`/about`)
- Contact (`/contact`): the messages are saved in the database
- Admin space (`/admin`, admins only): numbers, verify or un-verify guides, read the contact messages

Other things we took care of:

- A notification shows up after each action (booking done, review sent, etc.)
- The site works on phone, tablet and desktop
- Every form field has a label, the site can be used with the keyboard, and the colours respect the contrast from our charter
- Pages are lazy-loaded, except the home page
- The photos are ours, taken during our hikes on the four mountains. A route on a mountain we have no photo of yet gets a drawn illustration instead.

## How to run it

You need Node.js 22.18 or newer and MySQL 8 running on your machine.

1. Install the dependencies (front-end and API):

   ```bash
   npm run setup
   ```

2. Copy `server/.env.example` to `server/.env` and write your MySQL user and password in it.

3. Create the database with the demo data. Careful, this deletes the `jbalna` database if it already exists.

   ```bash
   npm run db:setup
   ```

4. Start the API in one terminal (port 3000):

   ```bash
   npm run api
   ```

5. Start the site in a second terminal (port 4200):

   ```bash
   npm start
   ```

Then open http://localhost:4200.

You can also run `npm run build` and then `npm run api` to get the whole site on http://localhost:3000 with a single terminal.

### Accounts for testing

The password is `jbalna123` for all of them.

- Hiker: `sami@jbalna.tn` (has bookings and one hike to review)
- Guide: `amira@jbalna.tn` (has routes, hikes and reviews)
- Other hikers: `lina@jbalna.tn`, `tom@jbalna.tn`
- Other guides: `karim@jbalna.tn`, `yosra@jbalna.tn`
- Admin: `admin@jbalna.tn`

There are buttons on the login page that fill in the hiker, guide and admin accounts.

## Tests

The API has end-to-end tests (Node's built-in test runner, no extra package). They change the demo data, so reset it first:

```bash
npm run db:setup
npm run api          # in another terminal
npm --prefix server test
```

## Code style

The code is formatted with Prettier (`.prettierrc`):

```bash
npm run format        # format every file
npm run format:check  # only check, changes nothing
```

and checked with ESLint (`eslint.config.js`, the angular-eslint rules, accessibility rules included):

```bash
npm run lint
```

## Languages (English, French, Arabic)

The footer switches the site between EN, FR and AR (Arabic is shown right to left). The choice is saved in the browser; the first visit uses the browser's language.

- English text is the key: templates write `{{ 'Book now' | t }}`, code writes `t('Hi, {name}', { name })`. `src/app/core/i18n/fr.json` and `ar.json` hold the translations.
- Only the dictionary of the chosen language is downloaded (about 9 kB). Switching reloads the page.
- Dates and numbers follow the language (Angular `LOCALE_ID`). The CSS uses logical properties (`margin-inline-start` instead of `margin-left`) so the layout mirrors in Arabic.
- The API's error messages are translated on the site. Content written by users (route titles, bios, posts) stays as written.

After changing a text, check that every text has its French and Arabic translation:

```bash
npm run i18n:check
```

## Security and performance

- Login is limited to 10 tries per account every 15 minutes, and community posts to 5 per minute (`server/src/rate-limit.ts`).
- The maps use Leaflet with OpenStreetMap tiles. Leaflet and its CSS are downloaded only when a map is shown (button on Explore, `@defer (on viewport)` on the hike page), so the other pages stay light.
- The API compresses its answers with gzip, which divides the size of the JS bundle by about 4.
- Lighthouse mobile, performance: home 66 → 96, explore 65 → 86 (accessibility, best practices and SEO: 100).

## Folders

```
src/app/core/      models, services, login (guard and interceptor)
src/app/layout/    header and footer
src/app/shared/    components used in several pages (hike card, stars...)
src/app/pages/     one folder per page
src/styles.scss    colours, fonts, buttons, forms
server/src/api/    the API routes, one file per resource
server/src/db/     the SQL schema and the script that fills the database
```

## API

| Method | Route                         | Who             | What it does                                                            |
| ------ | ----------------------------- | --------------- | ----------------------------------------------------------------------- |
| POST   | `/api/auth/register`          | everyone        | create an account                                                       |
| POST   | `/api/auth/login`             | everyone        | log in                                                                  |
| GET    | `/api/auth/me`                | logged in       | current user                                                            |
| GET    | `/api/hikes`                  | everyone        | list of upcoming hikes, with filters                                    |
| GET    | `/api/hikes/mountains`        | everyone        | mountains for the filter                                                |
| GET    | `/api/hikes/:id`              | everyone        | one hike                                                                |
| POST   | `/api/hikes`                  | guide           | publish a hike                                                          |
| PATCH  | `/api/hikes/:id`              | guide (owner)   | change date, price, spots, meeting point                                |
| PATCH  | `/api/hikes/:id/cancel`       | guide (owner)   | cancel the hike and its bookings                                        |
| GET    | `/api/hikes/:id/participants` | guide           | hikers booked on the hike                                               |
| GET    | `/api/routes/mine`            | guide           | my routes                                                               |
| POST   | `/api/routes`                 | guide           | create a route (optional `lat`, `lng`: start of the trail, for the map) |
| GET    | `/api/guides`                 | everyone        | list of guides                                                          |
| GET    | `/api/guides/:id`             | everyone        | guide profile                                                           |
| GET    | `/api/guides/me/dashboard`    | guide           | data for the dashboard                                                  |
| PATCH  | `/api/guides/me`              | guide           | edit my public profile                                                  |
| POST   | `/api/bookings`               | hiker           | book a hike                                                             |
| GET    | `/api/bookings/mine`          | hiker           | my bookings                                                             |
| PATCH  | `/api/bookings/:id/cancel`    | hiker           | cancel a booking                                                        |
| POST   | `/api/bookings/:id/review`    | hiker           | review the guide                                                        |
| POST   | `/api/contact`                | everyone        | send a message                                                          |
| GET    | `/api/community`              | everyone        | latest posts with their replies                                         |
| POST   | `/api/community`              | logged in       | write a post, or a reply (`parentId`)                                   |
| DELETE | `/api/community/:id`          | author or admin | delete a post or reply                                                  |
| GET    | `/api/admin/overview`         | admin           | numbers, guides, contact messages                                       |
| PATCH  | `/api/admin/guides/:id`       | admin           | verify a guide or remove the badge                                      |

## What is left to do

- Admin: manage hiker accounts (block, delete)
- Favourites and messages between hikers and guides
