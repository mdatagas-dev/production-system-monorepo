This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://github.com/vercel/next.js/tree/canary/packages/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.js`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

## Application URL Prefix

The application uses `/studio` as its Next.js base path. For the default development port, open `http://localhost:3000/studio/dashboard`; login is at `http://localhost:3000/auth/login`. Middleware serves the login page outside the base path and redirects the former `/studio/auth/login` URL to `/auth/login`. Restart the development server after changing `next.config.mjs`. Production requires a new build and process restart because the base path is embedded in the bundle.

Use application-relative paths with Next.js Link/router APIs; Next.js adds the base path. Browser redirects to login must use `/auth/login` directly. Other browser redirects, public assets and production API requests explicitly use `/studio`. The production API proxy is `/studio/api/*`, forwarding to the configured backend without changing backend route paths. External proxies must forward both `/auth/login` and `/studio/*` to this frontend; the former `/scan-ac` prefix is no longer served.

## Public Production Display

The production monitor is public at `/display`, with line details at `/display/{id}`, and does not require login. The former `/studio/display` URL redirects there while preserving query parameters. External proxies must forward `/display` and `/display/*` to this frontend along with `/auth/login` and `/studio/*`.

## Scan Exports

The scan console groups Back, Excel Template, and Import Excel in the page header. Import Excel opens an in-page modal with file selection, preview, sequential submission, stop/resume controls, and per-row results. The modal uses the current registration, clears its contents when reopened, and refreshes scan totals when closed. Closing is blocked while an import request is running. The former standalone upload URL remains available using the same shared importer. Columns match the active scan inputs in the registration, including SN Carton even when it is absent from the BOM rows. Header descriptions are placed in the instructions sheet, without Excel comment popups. The first sheet, Data Scan, contains only column headers and 200 blank text-formatted rows; the second sheet contains production identity, instructions, and an example kept separate from input rows. Download the template while the registration is available, then use it for temporary offline recording. Template export does not submit scans or change the import workflow.

Download scan data from the Export action on a Scanning row (`/studio/manage/scannings`). Production exports retain the former Data Scan grouping by model, unit type, order, PO, and line. Rework exports use the selected registration's complete history. The former `/studio/manage/datascans` URL redirects to Scanning.

QC can view the Scanning list and export data. Registration management, scanning, and history-editing actions are hidden for QC, direct management URLs return to the list, and the backend rejects QC writes to registration and scan endpoints. QC can view registrations created by other users; other roles retain their existing list scope.

## Scale Connection

Select the USB scale once with Connect scale on the scan page. After a successful connection, the browser remembers its USB vendor/product IDs and automatically reopens an already-authorized matching port after page refresh or returning to Scanning. Fresh weight data is required after every reconnect. Unplugging clears the current reading; reconnecting the selected device resumes automatic recovery.

Automatic reconnect across refresh requires a browser that retains serial-port permission, such as Chrome desktop. Zen/Firefox currently discards that permission when the document is replaced: the saved scale choice remains in site storage, but `navigator.serial.getPorts()` returns an empty list. The operator must select the port again in that browser. Mozilla documents this as an intentional permission behavior in [issue 2010938](https://bugzilla.mozilla.org/show_bug.cgi?id=2010938#c3); application code cannot silently grant the permission again.

Disconnect scale clears the saved choice and pauses automatic recovery until Connect scale is used again. Clearing site storage, revoking device permission, or changing the application origin requires selecting the scale again. If multiple authorized adapters share the same USB IDs, or a device exposes no USB identity, selection remains manual to avoid opening the wrong device. The serial debug page and Andon keep their existing manual connection behavior.
