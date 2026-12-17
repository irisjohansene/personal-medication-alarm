# Daily Dose

A privacy-first, installable medication reminder web app with an Android and iOS shell. The first version stores medication schedules and dose logs in the browser's local storage; no account or backend is required.

## Run locally

Install Node.js 22 or later, then run:

```sh
npm install
npm run dev
```

## Free startup hosting

Cloudflare Pages supports static site deployment on its Free plan. Connect the repository and set the build command to `pnpm build` (or `npm run build`) and the output directory to `dist`. `public/_redirects` provides an SPA fallback. A custom domain is optional; a `pages.dev` address is enough to start. Check current plan limits before launch.

Vercel configuration is also included for compatibility. Vercel's free Hobby plan is restricted to personal, non-commercial use, so use it only for a non-commercial prototype or choose a suitable paid plan for a startup deployment.

## Mobile shells

After installing dependencies and creating a web build:

```sh
npx cap add android
npx cap add ios
npm run cap:sync
npm run cap:android
npm run cap:ios
```

Android development needs Android Studio and the Android SDK. iOS builds require macOS and Xcode. Configure and test notification permissions on actual devices. For more precise Android schedules, after generating the Android project, add `android.permission.SCHEDULE_EXACT_ALARM` in `android/app/src/main/AndroidManifest.xml` and guide users to allow exact alarms in system settings. Android may otherwise deliver scheduled notifications inexactly. Notifications can also be denied or suppressed by device settings.

## Reminder and storage limits

- The native shells use local notifications and do not need a push server.
- The browser build can show a reminder while the app page is open and notifications are permitted. A web page cannot guarantee reminders while closed or suspended. Use the Android or iOS app for scheduled device notifications.
- Native reminders currently queue up to 60 future occurrences per medication when added. Reopen the app after a schedule change to refresh its queue.
- Local storage is tied to the browser/device. Clearing app data removes schedules and history. Cloud sync and backups are not included.
- This is a reminder and logging tool, not medical advice or a substitute for a prescription.

## MVP scope

- Register a personal profile with name, sex, birthday, nationality, status, contact number, home address, and email address.
- Add and edit diagnoses, then associate medications with an optional diagnosis.
- Add a medication name, amount/strength, form, medication type, dosage frequency, daily alarm times, course dates, date-specific reminders, and optional instructions.
- Review today's schedule, log a dose as taken or skipped, and see recent dose history.
- Choose light, dark, or system theme. Keyboard focus indicators, a skip link, labeled controls, and reduced-motion preferences support accessible use.
- Keep profile, diagnoses, medication, and dose data in this browser/device by default. Local storage is not encrypted or synced. The interface is designed with accessibility in mind; it is not a claim of formal ADA or WCAG certification.

## Later before public release

Add data export/restore, edit-medication flow, reminder rescheduling on edits/time changes, accessible permission education, privacy policy, and platform-specific notification behavior testing. Do not rely on a browser timer as a dependable alarm.

## Household pilot and background alerts

Version 0.3.0 stores separate records for each household member on the current device. Set the total stock and units per dose to start tracking a medicine. Only doses recorded as taken after the count reduce stock. Link a prescribing doctor and record checkups under the selected family member.

To provision the alert service, bundle the entry point at push/worker.mjs with its dependencies and deploy it as a Cloudflare Worker with Node.js compatibility enabled. Apply push/schema.sql to a D1 database and bind it as DB. Add a cron trigger (for example, every five minutes). Configure APP_ORIGIN for the exact HTTPS web app origin and VAPID_SUBJECT for the operator's contact URI. Configure VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, and a randomly generated ENROLLMENT_KEY through the deployment environment. Keep the private key and enrollment key out of the source and client build.

Set VITE_PUSH_API_URL to the deployed Worker origin before building the web app. On a supported device, enter the enrollment key in the alert setup field, enable notifications, and send a test. Verify actual delivery after closing the app. Verify refill and visit schedules, offline delays, and repeat prevention before using the pilot for family reminders. The scheduler stores generic alert types, timestamps and device subscription details. Avoid sharing the pilot enrollment key outside the intended household.

The pilot estimates refills from recurring schedule times within the treatment dates. One-off doses recorded as taken reduce stock, but future one-off doses are not included in the estimate. Shared login, cross-device record sync, doctor and visit editing, prescription upload and reviewed extraction, and a household-wide summary remain follow-up work.

### Public beta notification enrollment

New testers use the bell or launch prompt to enable notifications without a setup code. Enable PUBLIC_BETA=true on the alert Worker only when BETA_RATE_LIMIT is bound. Configure a Cloudflare rate limit with a distinct namespace ID and a starting limit of 10 requests per 60 seconds. The public path accepts scheduled alerts and rejects immediate test sends. Existing pilot devices may continue using their saved enrollment credential. The notification service does not collect family profiles, medication names or feedback for the beta.
