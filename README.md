# HHS Batch 18 — The Legacy Never Ends

A multi-page responsive alumni website for Hazrabari High School SSC Batch 2018. Built with separate HTML pages, shared and page-specific CSS, vanilla JavaScript modules, Firebase Authentication and **Cloud Firestore**.

## Project structure

```text
HHS-Batch-18-Free/
├── index.html, about.html, members.html, events.html
├── notices.html, register.html, login.html
├── dashboard.html, admin.html
├── firebase-config.js
├── firestore.rules
├── assets/
│   ├── css/          # Shared CSS + individual page CSS files
│   └── js/           # Firebase, auth, members, content, dashboard, admin scripts
├── img/              # Put your own photos and logos here
└── README.md
```

## Firebase setup

This project uses:
- **Firebase Authentication** for email/password registration, login, email verification and password reset.
- **Cloud Firestore** for member profiles, admin permissions, events and notices.
- **Local image files** in `img/` power the Home page Memories carousel. Existing image assets are retained; no gallery image records are modified.
- No Realtime Database, Cloud Functions or server-side service account.

### 1. Enable Authentication
1. Open https://console.firebase.google.com/ and select project `hhs18-52211`.
2. Go to **Authentication → Sign-in method**.
3. Enable **Email/Password**.

### 2. Create Cloud Firestore
1. In Firebase Console, open **Build → Firestore Database**.
2. Click **Create database** and create the default database.
3. Choose a location close to your users. The database location cannot easily be changed later.
4. Start in **production mode**.
5. Open **Rules**, replace the rules with the complete contents of `firestore.rules`, then click **Publish**.

No database URL is needed. The existing Firebase web app configuration is already in `firebase-config.js`.

### 3. Run the website
Open the project folder in VS Code. In the terminal run:

```bash
npx serve .
```

Or use the VS Code Live Server extension. Open the local URL it provides. Do not open HTML files using `file://` because the site uses JavaScript modules.

### 4. Create your first admin
1. Register your own account through `register.html` and verify the email.
2. In Firebase Console, open **Authentication → Users** and copy your account's exact User UID.
3. Open **Firestore Database → Data**.
4. Create a collection named `admins`.
5. Add a document whose document ID is your exact User UID.
6. Add a field: `isAdmin` with type **boolean** and value **true**.
7. Sign out and sign in again, then open `admin.html`.

Admin permissions are assigned manually in the Firebase Console. The website cannot grant admin privileges to itself. An admin can approve/reject member registrations and publish events/notices. New member documents are created with `status: pending`; approved profiles appear in the members directory.

### 5. Firestore collections used

| Collection | Document ID | Purpose |
|---|---|---|
| `members` | Firebase Auth UID | Member profile, email, batch, approval status and join date |
| `admins` | Firebase Auth UID | Admin permission (`isAdmin: true`) |
| `events` | Automatic ID | Batch events |
| `notices` | Automatic ID | Published notices |

### 6. Home page memories photos
The former standalone Gallery page has been retired. The Home page Memories carousel reuses the existing local image files in `img/` and is controlled by `assets/js/memories.js`. To add or replace photos, update the slide markup in `index.html` and keep the image files in `img/`. The first image loads eagerly; subsequent images use lazy loading. No Firebase gallery collection was found in this project, so the existing local image source remains unchanged.


## Free-plan notes

- Cloud Firestore has a no-cost quota with usage limits; monitor usage and current pricing/quotas in Firebase Console. It is not unlimited.
- Firebase Authentication email/password is available subject to Firebase's current limits.
- Profile pictures use externally hosted HTTP/HTTPS image URLs only. No image upload, Firebase Storage, Realtime Database or Cloud Functions are used.
- Events and notices are publicly readable. Member directory profiles are visible only to signed-in users after approval; a member can also read their own profile.
- Never expose service-account credentials or private keys in frontend files.

## Hosting

You can deploy the static website on GitHub Pages, Netlify or Firebase Hosting, subject to each provider's current free-tier limits. Upload the complete project folder and preserve its directory structure.


## Publishing events and notices

The administrator page writes the following document structures:

**`events/{eventId}`**
- `title` (string)
- `date` (string)
- `description` (string)
- `createdAt` (integer timestamp in milliseconds)
- `createdBy` (authenticated administrator UID)

**`notices/{noticeId}`**
- `title` (string)
- `body` (string)
- `createdAt` (integer timestamp in milliseconds)
- `createdBy` (authenticated administrator UID)

The Firestore rules in `firestore.rules` are aligned with these exact field names.
The admin permission check supports either `isAdmin: true` or `role: "admin"`
on a document in the `admins` collection whose document ID is the administrator's
Firebase Authentication UID.

After replacing the rules in Firebase Console, click **Publish**. Sign out and
sign in again before testing the administrator page. If publishing is denied,
open the browser developer console and inspect the Firebase error code.


## Website logo

The shared header and footer logo is `img/hhs18-logo.svg`. It is a scalable
vector asset, so it stays sharp on desktop and mobile screens. To use a different
logo, replace this SVG file with your own asset and update the `src` value in
the `.brand-logo` image elements if you change its filename.


## Branding and responsive layout

All header and footer brand marks use the official HHS Batch 18 PNG hosted in the project GitHub repository:

`https://raw.githubusercontent.com/rokibhasanroni07/HHS18/main/img/hhs18-logo.png`

The shared stylesheet includes responsive navigation, flexible grids, mobile form sizing, image constraints, and reduced-motion support.


## Member profiles, privacy and URL-based profile pictures

The updated member experience uses these collections:

| Collection | Access | Purpose |
|---|---|---|
| `members/{uid}` | Member can read/update their own record; admins can manage all | Authentication-linked membership record and approval status. Existing records are retained. |
| `publicProfiles/{uid}` | Public read for approved profiles; admins manage | Sanitized profile projection used by the public directory and profile pages. |
| `memberPrivate/{uid}` | Only that member and admins | Contact details while the member has not enabled public contact visibility. |

The public Members directory and individual profile pages read `publicProfiles`, not the authentication-linked `members` documents. Firestore rules are document-level, so private account data must never be copied into the public projection. Public email and phone are copied only when the member explicitly enables contact visibility. Visitors do not need to sign in to view approved profiles.

### Existing member migration

No existing member document is deleted. After deploying the new Firestore rules, sign in as an administrator and open `admin.html`. The admin script synchronizes already-approved legacy `members` records into `publicProfiles`. Newly approved registrations are synchronized automatically. Every approved member is synchronized to the public projection; pending and rejected members are never published.

### Deploy Firestore rules

Review and publish `firestore.rules` in Firebase Console, or use Firebase CLI:

```bash
firebase deploy --only firestore:rules
```

Keep the existing `admins/{uid}` documents. Admin access still requires `isAdmin: true` or `role: "admin"` on the document whose ID matches the Firebase Auth UID.

### Profile picture URLs

Members add or change a profile picture by pasting an externally hosted HTTP/HTTPS image URL into the **Profile Picture URL** field in the dashboard. The browser validates the URL and previews it before saving. Empty URLs remove the picture and the interface falls back to an initials avatar. File selection, drag-and-drop, Firebase Storage and paid image-hosting integrations are not used.

### Important security note

The browser app never writes passwords to Firestore. Firebase Authentication manages credentials. Contact fields are stored in `memberPrivate/{uid}` unless the member explicitly makes them public. Firestore rules must be published in Firebase Console; editing the local rules file alone does not change deployed access.

\n## Meet Our Developers page

The public `developers.html` page is linked from the main navigation on every page. The page displays a featured Team Lead card first, followed by the remaining team member cards. Names, roles and descriptions intentionally use editable placeholders because no confirmed developer identities, portraits or social links were present in the supplied project. Replace the placeholder text and `img/developer-placeholder.svg` references with confirmed team information and images. Add social links only when verified URLs are available. The page uses `assets/css/developers.css` and is compatible with the existing static hosting setup.

## Approved-member directory and profile access

- The Members directory and individual member profiles require Firebase Authentication and an `approved` member status. Authorized administrators retain administrative access.
- The directory and individual profile pages use Firestore `onSnapshot` listeners so approved profile edits are reflected live without a manual refresh.
- Profile pictures use direct HTTPS GitHub raw image URLs on `raw.githubusercontent.com`; file uploads and Firebase Storage are not used.
- Contact details are included in the approved-member profile projection only when the member enables contact visibility.

### Deploy Firestore rules

Review `firestore.rules`, then publish it to the Firebase project before deploying the website:

```bash
firebase deploy --only firestore:rules
```

The directory query intentionally filters `publicProfiles` by `status == "approved"`. Firestore Rules are not query filters; keep this constraint in the query. An administrator should open the existing admin dashboard once after deployment to synchronize existing approved member records into the `publicProfiles` projection.
