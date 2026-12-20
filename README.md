# Blog!

A full-stack blog where people can write, read, like and discuss stories. Built with MongoDB, Express, React and Node.js.

**Live site:** https://blog-frontend-aoqn.onrender.com

The live site runs on a free plan, so the first visit can take up to a minute while the server wakes up.

## Features

- **Accounts:** sign up, log in and stay logged in for 30 days
- **Stories:** write, edit and delete your own, with cover photos, tags, text formatting, a preview and saved drafts
- **Reading:** comments, likes, read-aloud, related stories and share links
- **Finding stories:** title search, tag and author pages, saved stories, sorting and a random pick
- **Live updates:** new stories, likes and comments appear within about 5 seconds, without a refresh
- **Admin page:** site totals, blocking users, and deleting any story or comment
- **Design:** light and dark mode, works on phones, and draws a cartoon for every story without a photo

## Tech stack

| Part | Built with |
|---|---|
| Frontend | React 19, Vite |
| Backend | Node.js, Express 5 |
| Database | MongoDB with Mongoose |

## Run it on your computer

You need [Node.js](https://nodejs.org) 22.12 or newer and a MongoDB database, such as a free [MongoDB Atlas](https://www.mongodb.com/atlas) cluster.

### 1. Get the code

```bash
git clone https://github.com/shubhamj19191-dev/blog-app.git
cd blog-app
```

### 2. Start the backend

Create a file named `.env` in the `backend` folder:

```env
MONGO_URI=your-mongodb-connection-string
PORT=5000
ADMIN_EMAIL=you@example.com
```

Then run:

```bash
cd backend
npm install
npm start
```

It's ready when you see `MongoDB connected`.

### 3. Start the frontend

In a second terminal, from the `blog-app` folder:

```bash
cd frontend/frontend
npm install
npm run dev
```

Open http://localhost:5173.

## Settings

| Where | Name | Required | What it does |
|---|---|---|---|
| Backend | `MONGO_URI` | Yes | MongoDB connection string |
| Backend | `PORT` | No | Port for the API. Default: `5000` |
| Backend | `ADMIN_EMAIL` | No | Email of the account that becomes the admin |
| Frontend | `VITE_API_URL` | When deployed | Address of the backend, without `/api` or a `/` at the end. Default: `http://localhost:5000` |

Never commit `.env`. It holds your database password, and git is set up to ignore it.

## Set up the admin

1. Sign up on the site with the email you want to use. Do this first, because emails aren't verified.
2. Set `ADMIN_EMAIL` to exactly that email, without quotes or extra characters.
3. Restart the backend, or redeploy it if it's hosted.
4. Refresh the site, click your initials and choose **Admin page**, or open `/#/admin`.

If the page says "This account isn't an admin", check that `ADMIN_EMAIL` is set on the **backend** and that the backend was restarted afterwards.

## Deploy on Render

Create two services from this repository.

| | Backend | Frontend |
|---|---|---|
| Type | Web Service | Static Site |
| Root directory | `backend` | `frontend/frontend` |
| Build command | `npm install` | `npm install && npm run build` |
| Start command | `npm start` | – |
| Publish directory | – | `dist` |
| Environment variables | `MONGO_URI`, `ADMIN_EMAIL` | `VITE_API_URL` |

- Deploy the backend first, then use its address as `VITE_API_URL`.
- Allow Render's outbound IP addresses in Atlas under **Network Access**.
- Redeploy a service after changing its environment variables.

## API

All routes start with `/api`. Routes marked 🔒 need the header `Authorization: Bearer <token>`, using the token returned by sign-up or login.

| Method | Route | What it does |
|---|---|---|
| POST | `/auth/signup` | Create an account |
| POST | `/auth/login` | Log in |
| GET | `/auth/me` 🔒 | The logged-in user |
| POST | `/auth/logout` 🔒 | Log out |
| GET | `/posts` | List stories. Options: `search`, `tag`, `owner`, `author`, `ids`, `sort`, `limit` |
| GET | `/posts/tags` | Most used tags |
| GET | `/posts/random` | A random story's ID |
| GET | `/posts/:id` | One story |
| POST | `/posts` 🔒 | Publish a story |
| PUT | `/posts/:id` 🔒 | Edit your story |
| DELETE | `/posts/:id` 🔒 | Delete your story, or any story as admin |
| POST | `/posts/:id/view` | Count a view |
| PUT, DELETE | `/posts/:id/like` 🔒 | Like or unlike |
| GET | `/posts/:id/comments` | List comments |
| POST | `/posts/:id/comments` 🔒 | Add a comment |
| DELETE | `/posts/:id/comments/:commentId` 🔒 | Delete a comment |
| POST | `/images` 🔒 | Upload a JPG, PNG or WebP image, up to 2 MB |
| GET | `/images/:id` | Get an image |
| GET | `/admin/stats`, `/admin/users`, `/admin/comments` 🔒 | Admin only: totals and lists |
| PUT | `/admin/users/:id/blocked` 🔒 | Admin only: block or unblock a user |

`sort` can be `newest`, `liked`, `discussed` or `viewed`.

## Project structure

```
backend/
  config/        Database connection
  controllers/   What each route does
  middleware/    Login and admin checks
  models/        User, Session, Post, Comment and Image
  routes/        API addresses
  utils/         Shared helpers
  server.js      Starts the API
frontend/frontend/
  src/
    App.jsx      Main page
    Reader.jsx   Reading view and comments
    Editor.jsx   Write and edit stories
    Admin.jsx    Admin page
    Auth.jsx     Login and sign-up
    Cover.jsx    Cartoon characters
    Markdown.jsx Text formatting
    api.js       Calls to the backend
```

## Not included yet

- Password reset and email verification
- Automated tests
