# Mii mama Daily Report — Google Drive manual saving setup

## Behavior
- Users sign in with their own Google account.
- No automatic report save to Google Drive, Firestore, IndexedDB, or localStorage.
- The button **រក្សាទុកទៅ Google Drive** creates or updates the report's own JSON file containing all form fields and embedded image data.
- **របាយការណ៍របស់ខ្ញុំ** lists the files that the app created in that account's **Mii mama Daily Reports** folder. Clicking **បើក / កែ** restores the original editable form.
- The My Reports view presents **virtual folders by report year and month** using the date in each report filename. The newest dates appear first, and users can search by name/date. All Drive list pages are read. **No existing Drive file is moved, deleted, or renamed** as part of the view.
- After an active Drive authorization, the Google reconnect button is hidden. If the session needs fresh Drive authorization, a short Google sign-in action is shown instead.
- The visible **New Report** and **Demo Data** shortcuts have been removed from the toolbar. Existing report editing and PDF/Excel exports remain.
- Export PDF and Excel are unchanged; they are still standalone downloads, not automatically uploaded to Drive.
- Previously saved browser drafts are still read for one-time recovery, and are never silently deleted or auto-uploaded.
- No Google Drive access token is stored in localStorage/IndexedDB or in Firestore.

## Required Google/Firebase console settings
1. In **Firebase Console → Authentication → Sign-in method**, enable **Google**. Keep only the providers you intend to support.
2. In **Firebase Console → Authentication → Settings → Authorized domains**, confirm `miimamadailyreport.web.app`.
3. In **Google Cloud Console**, open the same project (`miimamadailyreport`), enable **Google Drive API**.
4. In **Google Auth Platform (OAuth consent)**, configure branding and audience and the scope `https://www.googleapis.com/auth/drive.file`. During Testing, add the Google emails that should be allowed. External public users may require publishing/verification as appropriate.
5. Confirm the Firebase Hosting reserved configuration endpoint `https://miimamadailyreport.web.app/__/firebase/init.json` is available; cloud-reports.js reads the existing project's public web-app config from it.
6. Set a secure **Cloud Firestore** rule for the metadata index. **Merge** the following block into the existing `match /databases/{database}/documents {` rather than replacing existing rules:

```rules
match /users/{userId}/dailyReports/{reportId} {
  allow read: if request.auth != null && request.auth.uid == userId;
  allow create, update: if request.auth != null
    && request.auth.uid == userId
    && request.resource.data.ownerUid == userId
    && request.resource.data.driveFileId == reportId;
  allow delete: if request.auth != null && request.auth.uid == userId;
}
```

Do not use a global allow-all rule. The Drive JSON file is the **editable source of truth**; Firestore stores only metadata for per-user indexing and is optional when running solely with Drive listing.
7. Log in, save a report explicitly, reopen from **My Reports** on a second device with the same Google account, and verify image captions and PDF/Excel export. Test two separate Google accounts and confirm there is no cross-account access.

## Known considerations
- Firebase Google login alone is not equivalent to Drive permission: a separate Drive OAuth scope is requested on the **user's sign-in click**.
- The Drive access token is kept in memory and expires. If saving after a long session, click **ភ្ជាប់សិទ្ធិ Drive ឡើងវិញ**.
- Google Drive provides each Google account's remaining storage, shared with Gmail and Google Photos.
- A report may contain photos, so the application currently restricts a single editable snapshot to approximately 22 MB.
- Do not describe a mere GitHub Actions success as proof that all OAuth providers, Google Cloud APIs, and Firestore security rules are enabled. These external settings require console configuration and real-account tests.
