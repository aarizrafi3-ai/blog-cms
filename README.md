# Blog CMS

Authors, categories and posts. A full-stack web app built by **Aariz Rafi**.

## Features
- Sign up / log in with hashed passwords (scrypt) and token sessions
- 3 linked data modules with create, read, update, delete and search
- Server-side validation (required fields, numbers, dates, emails, dropdown values, links between records)
- Dashboard with counts, totals and charts
- SQLite database with foreign keys, created automatically with demo data
- Responsive UI

## Tech stack
- **Backend:** Node.js (built-in `http`, `node:sqlite`, `crypto`) — no npm packages
- **Database:** SQLite
- **Frontend:** HTML, CSS, vanilla JavaScript

## Run it
Needs Node.js 22.5 or newer.

```bash
npm start
```

Open http://localhost:3000 and log in with the demo account `demo@example.com` / `demo1234`, or create your own.

## Data model
- **Authors**: `name` (required), `email` (required), `bio`
- **Categorys**: `name` (required)
- **Posts**: `title` (required), `author` (required) → Author, `category` → Category, `status` [Draft/Published], `content` (required)

## API
All routes except auth need the header `Authorization: Bearer <token>`.

| Method | Route | What it does |
|---|---|---|
| POST | `/api/auth/register` | Create account |
| POST | `/api/auth/login` | Log in, returns token |
| POST | `/api/auth/logout` | Log out |
| GET | `/api/auth/me` | Current user |
| GET | `/api/stats` | Dashboard numbers |
| GET | `/api/authors?q=` | List / search authors |
| GET | `/api/authors/:id` | Get one |
| POST | `/api/authors` | Create |
| PUT | `/api/authors/:id` | Update |
| DELETE | `/api/authors/:id` | Delete |
| GET | `/api/categorys?q=` | List / search categorys |
| GET | `/api/categorys/:id` | Get one |
| POST | `/api/categorys` | Create |
| PUT | `/api/categorys/:id` | Update |
| DELETE | `/api/categorys/:id` | Delete |
| GET | `/api/posts?q=` | List / search posts |
| GET | `/api/posts/:id` | Get one |
| POST | `/api/posts` | Create |
| PUT | `/api/posts/:id` | Update |
| DELETE | `/api/posts/:id` | Delete |

## Author
**Aariz Rafi** — © 2026 Aariz Rafi. All rights reserved. See `LICENSE`.
