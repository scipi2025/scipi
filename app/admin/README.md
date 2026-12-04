# Admin Dashboard

This directory contains the admin dashboard for the SCIPI Medical Society website.

## Structure

```
admin/
├── layout.tsx                    # Main admin layout with sidebar
├── login/
│   └── page.tsx                 # Admin login page
├── page.tsx                     # Dashboard home page
├── partners/
│   └── page.tsx                 # Partners management (placeholder)
├── projects/
│   └── page.tsx                 # Projects management (placeholder)
├── events/
│   └── page.tsx                 # Events management (placeholder)
├── resources/
│   └── page.tsx                 # Resources management (placeholder)
└── contact-submissions/
    └── page.tsx                 # Contact submissions (placeholder)
```

## Features

### Authentication
- **Login Page**: `/login` - Email/password authentication, shared with platform users (`/admin/login` redirects there)
- **Protected Routes**: All admin routes require authentication
- **Session Management**: JWT-based sessions with 7-day expiry
- **Auto-redirect**: Authenticated users are redirected from login to dashboard
- **Change Password**: "Schimbă parola" in the sidebar footer (`PUT /api/admin/account/password`). The new password needs at least 10 characters and must differ from the current one; the account's other sessions are logged out, the current one stays

### Dashboard Layout
- **Responsive Sidebar**: Collapsible sidebar navigation using shadcn/ui
- **Navigation Items**:
  - Dashboard (home)
  - Parteneri (Partners)
  - Proiecte (Projects)
  - Evenimente (Events)
  - Resurse (Resources)
  - Mesaje Contact (Contact Submissions)
- **User Profile**: Shows admin name and email in sidebar footer
- **Change Password**: "Schimbă parola" button in sidebar footer
- **Logout**: Easy logout button in sidebar footer

### Dashboard Home
- **Statistics Cards**: Overview of all content types
  - Total partners
  - Total projects
  - Total events
  - Total resources
  - Unread contact messages
- **Quick Actions**: Direct links to management pages
- **Responsive Design**: Mobile-first approach

## Components

### AdminSidebar (`/components/admin/admin-sidebar.tsx`)
- Client component for sidebar navigation
- Active route highlighting
- Responsive mobile menu
- User profile display
- Logout functionality

## Authentication Flow

1. User visits `/admin/*` route
2. The proxy checks for `auth-token` cookie
3. If no token or invalid token, redirect to `/login`
4. User enters credentials
5. API validates credentials and creates session
6. Token stored in HTTP-only cookie
7. User redirected to `/admin` dashboard
8. All subsequent requests include token for validation

## Middleware Protection

The proxy (`/proxy.ts`, Next.js 16 middleware) protects:
- All `/admin/*` routes
- Admin API routes (`/api/partners`, `/api/projects`, `/api/admin/*`, etc.); handlers also check the session with `requireAdmin`

## Next Steps

The following pages need full CRUD implementation:
- [ ] Partners management
- [ ] Projects management
- [ ] Events management
- [ ] Resources management
- [ ] Contact submissions viewer

## Usage

### Starting the Dev Server
```bash
npm run dev
```

### Admin Accounts
`npm run db:seed` creates the two admin accounts (`admin@scipi.ro`, `web.scipi@yahoo.com`) only if they don't exist yet.
Passwords are never stored in the code (the repository is public):
- set `SEED_ADMIN_PASSWORD` and `SEED_ADMIN2_PASSWORD` (at least 10 characters) when running the seed, or
- leave them unset: a strong random password is generated and printed once in the terminal. Save it in a password manager.

Run the seed from your own terminal, not in CI or a build, so passwords don't end up in logs.
Re-running the seed never changes the password of an existing admin: to change a password, log in and use
**Schimbă parola** at the bottom of the admin sidebar.

For local testing only, `npm run db:seed:test` creates a test admin and a test platform user (see `prisma/seed-test-accounts.ts`).

### Accessing the Admin Panel
Navigate to: `http://localhost:3005/login`

