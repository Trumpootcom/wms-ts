# WMS Tool Suite

WMS Tool Suite is a browser app for preparing tabletop maps for print. Upload an image, tune the output size and grid, preview the page slices, then export a PDF.

## Run Locally

From the project root in PowerShell, run the launcher to install dependencies, start Vite, and open the app in your browser.

```powershell
.\RUN_ME.ps1
```

If PowerShell blocks the script, run the npm commands directly.

```powershell
npm.cmd install
npm.cmd run dev -- --open
```

Press `Ctrl+C` to stop the dev server.

## Google Drive Project Storage

VTT Slicer can store `.wmsts` projects in an app-created `VTT Slicer Projects`
folder in the user's Google Drive. The app can create nested folders below that
home folder and never exposes navigation above it.

To enable Drive storage:

1. Create or select a project in Google Cloud Console.
2. Enable the **Google Drive API**.
3. Configure the OAuth consent screen.
4. Create an OAuth 2.0 Client ID with application type **Web application**.
5. Add the development and deployed sites to **Authorized JavaScript origins**,
   for example `http://localhost:5173` and the production Cloudflare URL.
6. Copy `.env.example` to `.env.local` and set the client ID:

```powershell
Copy-Item .env.example .env.local
```

```text
VITE_GOOGLE_DRIVE_CLIENT_ID=your-client-id.apps.googleusercontent.com
```

The client ID is public application configuration, not a client secret. Never
put a Google OAuth client secret in this browser application.

For Cloudflare, define `VITE_GOOGLE_DRIVE_CLIENT_ID` as a build environment
variable. The app requests the narrow `drive.file` scope and works only with
folders and project files it creates or that the user explicitly grants to it.

## Build For The Web

Create a production build:

```powershell
npm run build
```

The finished static site is written to `dist/`. You can host that folder with any static web host.

Preview the production build locally:

```powershell
npm run preview
```

## Deploy On Cloudflare Pages

This repo is ready for Cloudflare Pages using the GitHub integration.

In Cloudflare:

1. Go to **Workers & Pages**.
2. Choose **Create application**.
3. Choose **Pages**.
4. Choose **Import an existing Git repository**.
5. Connect the GitHub repo: `hayesjm/vtt_slicer`.
6. Use these build settings:

| Setting | Value |
| --- | --- |
| Framework preset | React or Vite |
| Production branch | `main` |
| Build command | `npm run build` |
| Build output directory | `dist` |
| Root directory | `/` |
| Node version | `22.16.0` |

Cloudflare will build and deploy the site automatically whenever changes are pushed to the production branch.

## Deploy On Cloudflare Workers

Cloudflare's newer Worker project setup uses `wrangler.jsonc` instead of a separate "build output directory" field. The `wrangler.jsonc` file in this repo tells Cloudflare to deploy `dist/` as static assets.

Use these settings on the Worker setup screen:

| Setting | Value |
| --- | --- |
| Project name | `vtt-slicer` |
| Build command | `npm run build` |
| Deploy command | `npx wrangler deploy` |
| Non-production branch deploy command | `npx wrangler versions upload` |
| Path | `/` |

Leave the extra environment variable fields blank unless you add features that need secrets later.
