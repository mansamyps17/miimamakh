# Mii mama Daily Report — Google Drive manual saving setup

## Behavior
- Users sign in with their own Google account.
- No automatic report save to Google Drive, Firestore, IndexedDB, or localStorage.
- The button **រក្សាទុកទៅ Google Drive** creates or updates the report's own JSON file containing all form fields and embedded image data.
- **របាយការណ៍របស់ខ្ញុំ** lists app-accessible JSON files from the signed-in Google account across Drive folders (not just the original **Mii mama Daily Reports** folder). It also shows legacy IndexedDB archives from this same browser, labelled **Browser ចាស់**. The list does not imply permission to scan all unrelated Drive files: the `drive.file` scope is unchanged.
- The My Reports view presents **virtual folders by report year and month** using the date in each report filename. The newest dates appear first, and users can search by name/date. All Drive list pages are read. **No existing Drive file is moved, deleted, or renamed** as part of the view.
- Firebase authentication uses LOCAL persistence, so refreshing the page keeps the account signed in. The Google sign-in button is hidden while signed in; **Save** and **My Reports** request Drive permission on a user click only if the in-memory access token is missing or expired. Google may still display a brief OAuth popup after refresh: a frontend-only app cannot silently keep renewing Drive tokens indefinitely.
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


## Report library and confirmed deletion
- **My Reports** groups entries under **Project → Year → Month** virtual folders, newest report date first. Projects are identified from the Browser archive project field or Drive filename. No Drive file is moved or renamed.
- Each report has **មើល (View)** and **លុប (Delete)** buttons. **View** opens a read-only display of the report, including resources, activities and photos, without replacing the active editable draft.
- Only pressing **កែ (Edit)** from the viewer loads the report into the editable form. The form then shows a contextual **Save to Drive / Delete** toolbar. Existing PDF and Excel export flows remain.
- Every deletion requires a confirmation prompt. Drive files are moved to Google Drive Trash via PATCH with trashed=true (not permanent deletion). Browser archives are moved into recoverable local IndexedDB records prefixed with trash:, not permanently deleted.
- Deleting a report currently opened for editing clears its document link, so subsequent Save never writes to the trashed file. Viewing or closing a report does not save or delete data.
- Browser Trash retains a recoverable copy, but a built-in Browser Trash restore interface is not yet provided.

## Known considerations
- Firebase Google login alone is not equivalent to Drive permission: a separate Drive OAuth scope is requested on the **user's sign-in click**.
- The Drive access token is kept in memory and expires; after reload or token expiry, click **Save** or **My Reports**. A Google popup may appear once to renew access; no separate reconnect control or background OAuth is used.
- Google Drive provides each Google account's remaining storage, shared with Gmail and Google Photos.
- A report may contain photos, so the application currently restricts a single editable snapshot to approximately 22 MB.
- Do not describe a mere GitHub Actions success as proof that all OAuth providers, Google Cloud APIs, and Firestore security rules are enabled. These external settings require console configuration and real-account tests.

## Avoiding missing or overwritten reports
- Saving a new report with a **different date or project name** now creates a distinct Drive JSON file. Saving another edit for the **same open report and unchanged date/project** updates that file.
- The app does not automatically migrate or upload old Browser archives. To migrate, open a **Browser ចាស់** report in **My Reports**, then explicitly click **Save to Google Drive**. The old IndexedDB archive is never deleted.
- Files saved before Google Drive was introduced may exist only in the original browser, or as downloaded PDF/Excel files. Only app-accessible JSON Drive files and local IndexedDB archives appear in **My Reports**.
- Versions already overwritten before this update cannot be reconstructed from the new listing alone. Check Google Drive file version history, if still retained, before assuming those old versions were lost.
- A user who needs a completely silent, indefinitely renewable Google Drive authorization requires a properly secured server-side OAuth authorization-code flow with refresh-token handling; never store Google refresh tokens in browser storage.

## PDF-style viewing, safe Back and automatic return to folders
- **View** uses the same A4 HTML page generator as the Daily Report PDF preview (including multi-page work and photo pages), instead of a separate summary card. Rendering temporarily uses saved report data but restores the active editor state and original preview markup immediately. Merely viewing never edits or uploads a report.
- **Edit** captures the editor's current state, dirty flag, Drive file association, and saved draft before loading the chosen report. The contextual **← ថយក្រោយ** button goes back to **My Reports** and restores that original editor state. If the selected report has actually been changed, a confirmation warns that unsaved edits will be discarded.
- After a **successful manual Google Drive Save of a report opened from My Reports**, the app updates only that report in the in-memory folder list, restores the earlier working draft and displays My Reports automatically. No other file is moved, renamed or deleted. When Save fails, the editor and unsaved edits remain open.
- Standalone Save of a report that was not opened using My Reports still retains its normal behavior. The unchanged PDF and Excel download actions remain available.

## Individual and combined PDF downloads
- **Each report** in My Reports has a **⬇ PDF** button, next to View and Delete. It downloads the selected Drive or Browser archive report, with all A4 report and photo pages.
- Each **Project**, **Year (within that project)** and **Month (within that project and year)** virtual folder has a **⬇ PDF រួម** (combine into one PDF) action. For example: `Gold Residence_All-Reports.pdf`, `Gold Residence_2026.pdf`, or `Gold Residence_2026-12.pdf`.
- Grouped PDF creation includes **all** reports in that selected virtual folder, even if a name search is active (search is only a display filter). Reports are ordered newest to oldest by report date. A report saved in Google Drive and a separate local Browser archive on the same date are each included as separate reports.
- The exporter reads one report at a time, generates the very same A4 pages used for the existing PDF download, and appends them sequentially to one jsPDF file. It preserves photo pages, letterboxing, existing PNG/JPEG behavior and Khmer font loading. Nothing is uploaded to or altered in Drive by PDF export. The working editor and manual Save behavior are not changed.
- **All-or-nothing**: if a report cannot be retrieved, parsed or rendered, it shows an error and does not offer a misleading incomplete combined PDF.
- On iPhone/iPad, the existing PDF share/save sheet still opens when the combined PDF is ready. Very large annual/project PDFs can take time or use significant phone memory; export by month if the device struggles.

## Chronological combined PDFs, storage quota and phone A4 display
- Combined **Project / Year / Month** PDFs are merged in **chronological date order (oldest → newest)**. My Reports folder listings themselves remain **newest first** for browsing. Dates come from the saved report filenames, not Drive's modified timestamps. Reports on the same date use deterministic name/file-ID ordering.
- **My Reports** displays the Google Account's **total used / limit / remaining storage** and a progress meter using the Google Drive API **about.get** endpoint with `fields=storageQuota(limit,usage,usageInDrive,usageInDriveTrash)`. It also shows the usage attributed specifically to Drive. Total usage includes Drive, Gmail and Google Photos; it is not just the app's report folder. The existing `drive.file` scope supports this method, with no broader OAuth permission.
- If an account has no published limit (e.g. a pooled/unlimited account), the UI does not invent a remaining amount and hides the progress meter. API failures show an unavailable message without preventing access to Reports. Users may refresh quota using the **↻** button. Quota is fetched only after explicit My Reports / Refresh actions; Drive credentials are never stored in browser storage.
- Mobile **View Report** uses the **same 794x1123 A4 page geometry** as the desktop/PDF HTML renderer; entire pages are visually scaled proportionally to fit the dialog without changing text layout, page breaks or photo proportions. Buttons **Fit A4 / − / +** and a percentage allow zooming and horizontal scrolling when magnified. Screen rotation resizes fit mode.
- Source Drive JSON, local Browser archives, Save/Delete behavior, and PDF page contents are unchanged by these display-only changes.

## Restored original compact PDF quality (2026-12-03)
- On owner request, PDF export has been **reverted to the exact original standard-size renderer settings before PR #9**: html2canvas scale **3.3x**, photo letterboxing **2.2x** capped at **1200 × 1100**, intermediate photo JPEG quality **0.98**, and final photo page JPEG quality **0.99**. Text/table page images remain **lossless PNG**, just as before the HD enhancement.
- Applies consistently to single PDF, project/month/year merged PDFs and iOS. The same A4 layout, Khmer typeface, chronological combined PDF ordering and Drive/Browser source content remain unchanged.
- This reverts only the HD quality change; it does **not** delete/modify saved reports. Existing HD PDF files that users previously downloaded on their device remain there unchanged.
- File size depends on the number of pages and photos, so files may still be large for long combined projects.

## High-quality printable A4 PDFs (December 2026)
- On the owner's latest request, PDF output is now tuned for **sharp A4 printing**. This only changes the **downloaded PDF**. It does not change, re-upload or overwrite the saved JSON reports or any files on Google Drive.
- Desktop: text/table A4 pages capture at **4.25x** with lossless PNG; photo pages capture at **3.75x** using high-quality JPEG (0.995). Photo letterboxing samples up to **2000×1900** pixels to reduce blur.
- iOS: uses **3.70x** text / **3.45x** photo pages to reduce risk of Safari canvas memory errors. Large combined exports (more than eight reports) use memory-conscious print-quality scaling (desktop 3.70x text/3.35x photos; iOS 3.45x text/3.20x photos).
- The existing **Download PDF** action (now labeled for printing), individual report downloads and merged project/year/month PDFs all use the same A4 renderer. Preserve date ordering, Khmer fonts, page layout, photo aspect ratio, and image attachments.
- The **Google Account Storage** widget shows account storage consumption, not the size of PDFs merely downloaded to the user's computer/phone. Downloaded PDFs **do not use Drive space** unless the user subsequently uploads them to Drive. Source photos already saved inside report JSON do count toward Drive storage. HD PDF files can consume substantially more **local device storage** and take longer to produce. Increasing export resolution cannot restore detail absent from the original photos.

## Duplicate filename warning on manual Google Drive Save
- Before creating or updating a report, the app fetches the **complete, paginated list** of app-visible non-trashed Google Drive JSON reports, ensuring detection across folders and devices even when the local My Reports list is stale.
- Saved report filenames are `YYYY-MM-DD - Project Name.json`. When the name exactly matches an existing Drive report (case-insensitive and Unicode-normalized), the user receives a visible Khmer alert identifying the existing filename, and **Save is cancelled** (no new file and no accidental overwrite).
- When the user explicitly opens an existing Drive report to Edit and the project/date filename is unchanged, Save updates **that same Drive file ID**; it is excluded from duplicate checks. If an edited report changes its project/date to collide with another file, the Save is blocked. Changing to a unique filename can create a new file without touching the original.
- The working editor content remains unchanged when blocked; this does not rename, delete, or migrate existing Drive or local Browser reports. Google Drive allows same-name files, so this is an application-side warning rather than a Drive-wide uniqueness guarantee.

## Recover working Daily Report drafts after refresh (December 2026)
- Text changes are written immediately into the same Browser localStorage used by earlier versions. The full report, including photos and captions, is saved automatically into the existing IndexedDB draft record, debounced by 500ms. Photo import and deletion trigger immediate persistence.
- This is **device-local draft autosave only**. It does NOT save or upload to Google Drive, which continues to require the explicit manual Save to Google Drive button.
- On page reload the editor restores the latest locally saved draft. Text saved immediately can take precedence over an older IndexedDB photo snapshot. Photos are only merged if the project and date still match, avoiding stale photos from unrelated reports.
- Going to the background or refreshing attempts a final local flush. Very recent photos may require IndexedDB write completion, and storage can fail in private mode or when the device is full.
- Opening or saving a Google Drive report, returning from edits, or starting a new report updates the local recovery snapshot. Older Browser archives and Google Drive report files are never deleted or migrated by this change.
- Browser data cleanup, private mode or another device can lose local drafts; manual Save to Google Drive is still the cross-device backup.
