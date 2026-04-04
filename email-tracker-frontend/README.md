# EmailTracker — React Frontend

A production-grade React dashboard for the EmailTracker backend.

## Tech Stack

| Library | Purpose |
|---|---|
| React 18 | UI framework |
| React Router v6 | Client-side routing |
| Recharts | Charts (area, bar, radar) |
| Socket.io-client | Real-time WebSocket events |
| Axios | API calls with auto token refresh |
| react-hot-toast | Toast notifications |
| date-fns | Date formatting |

## Pages

| Route | Page | Description |
|---|---|---|
| `/dashboard` | Dashboard | Summary stats, charts, recent emails table |
| `/emails` | Email List | Searchable, filterable paginated list |
| `/emails/:id` | Email Detail | Event log, timeline chart, link tracker, device breakdown |
| `/compose` | Compose | HTML email composer with template shortcuts |
| `/analytics` | Analytics | Hourly opens bar chart, radar health, insights |
| `/settings` | Settings | Profile info, password change, privacy |
| `/login` | Login | JWT authentication |
| `/register` | Register | Account creation |

## Setup

```bash
# Install dependencies
npm install

# Configure environment
cp .env.example .env
# Edit .env and set REACT_APP_API_URL to your backend URL

# Start development server
npm start
```

The app runs on http://localhost:3000 and proxies API calls to http://localhost:5000.

## Design System

- **Font**: DM Serif Display (headings) + DM Sans (body) + Space Mono (data/code)
- **Theme**: Dark editorial — `#0a0a0f` base, `#00e1c8` cyan accent
- **CSS Variables**: All design tokens defined in `src/index.css`

## Real-Time Events

The dashboard connects to the backend via Socket.io on mount. After authentication,
it joins a user-specific room and receives:

- `email:opened` → notification bell + count update
- `link:clicked` → notification bell + count update

## Build for Production

```bash
npm run build
# Static files output to /build — serve with nginx or any static host
```
