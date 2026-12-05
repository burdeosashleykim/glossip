# Glossip

Spill the look, tag the products, find the dupe. A makeup look sharing, product tagging,
and dupe discovery community platform.

React (Vite) frontend + Express backend + JSON file database.

## Folder structure

```
glossip/
├── backend/
│   ├── config/          config.js (settings and rules), db.js (JSON database + seed data)
│   ├── middleware/      auth.js (login, suspended, admin checks)
│   ├── routes/          one file per resource
│   │   ├── auth.js        sign up, verify email, log in, profile, delete account
│   │   ├── posts.js       looks and likes
│   │   ├── comments.js    compliments and tips, helpful marks
│   │   ├── tags.js        ready-made and custom tags
│   │   ├── products.js    catalog, filters, product requests, similar products
│   │   ├── dupes.js       submit dupes and vote
│   │   ├── reports.js     report posts, comments, dupes (auto-hide)
│   │   └── admin.js       stats, moderation queue, product approval, user status
│   ├── utils/           tags.js (tag cleaning), dupes.js (score and savings), reportTargets.js
│   ├── .env             port, secret, admin password
│   ├── package.json
│   └── server.js        starts the API and connects the routes
└── frontend/
    ├── public/          favicon
    ├── src/
    │   ├── components/    Navbar.jsx, PostCard.jsx
    │   ├── context/       AuthContext.jsx (who is logged in)
    │   ├── pages/         Home, Login, Register, NewPost, PostPage, Products,
    │   │                  ProductPage, Profile, Admin
    │   ├── services/      api.js (all calls to the backend)
    │   ├── utils/         format.js (peso formatting)
    │   ├── App.css        layout and components
    │   ├── App.jsx        routes
    │   ├── index.css      colors, fonts, buttons, form fields
    │   └── main.jsx       entry point
    ├── .gitignore
    ├── eslint.config.js
    ├── index.html
    ├── package.json
    ├── README.md
    └── vite.config.js
```

`backend/data/` (the database file) and `backend/uploads/` (photos) are created automatically
the first time the server runs.

## Run it (two terminals)

Terminal 1, the backend:

```
cd backend
npm install
npm run dev
```

Terminal 2, the frontend:

```
cd frontend
npm install
npm run dev
```

Open http://localhost:5173. The backend runs on http://localhost:3001 and the frontend
forwards /api and /uploads requests to it (see vite.config.js).

## API overview

| Path | What it does |
|---|---|
| /api/auth | register, verify, login, me (profile), delete account |
| /api/posts | list, create, view, delete, like |
| /api/posts/:id/comments | add compliment or tip, delete, mark helpful |
| /api/tags | search and list tags |
| /api/products | list with filters, filters list, request a product, product page |
| /api/dupes | submit a dupe, vote on a dupe |
| /api/reports | report a post, comment, dupe, or product |
| /api/admin | stats, reports queue, product approval, user status, promote tag |

## Accounts

- Admin: username `admin`, password from `ADMIN_PASSWORD` in backend/.env (default `admin123`).
  The admin account is created the first time the database is created, so if you change the
  password later, delete backend/data/db.json and restart.
- New users must verify their email. In development the verification link prints in the
  backend terminal. Copy it into your browser.

## Settings you can change

- `backend/.env`: PORT, JWT_SECRET, ADMIN_PASSWORD, CLIENT_URL
- `backend/config/config.js`: tag limit, image limit, minimum votes for a dupe score,
  reports before auto-hide, blocked-word list
- `backend/config/db.js`: starter tags and products (add 100-200 real products here)
- `frontend/src/index.css`: colors and fonts (the `:root` block at the top)

## Not built yet

Follow and feed, collections, trending, My Kit, wishlist, product reviews, in-app
notifications, comment replies and editing, appeals, image resizing, real email sending,
and moving the JSON file to MySQL.

## Scripts

Backend: `npm run dev` (auto-restart) and `npm start`.
Frontend: `npm run dev`, `npm run build`, `npm run lint`, `npm run preview`.
