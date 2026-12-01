# Mii mama — For Construction

Source for the Construction workspace and Daily Report V12.

- Dashboard: `index.html`
- Daily Report: `daily-report/index.html`
- Firebase project: `miimamadailyreport`; production deploy uses the GitHub Actions workflow when Firebase service account secret is configured.
- Data: Browser local storage, no account required. Data is **not shared** between `github.io` and `web.app` origins.

## Hosting

GitHub Pages preview (depending on repository Pages settings):
https://mansamyps17.github.io/miimamakh/construction/

Firebase production URL:
https://miimamadailyreport.web.app

The workflow `.github/workflows/deploy-construction-firebase.yml` uses GitHub secret `FIREBASE_SERVICE_ACCOUNT_MIIMAMADAILYREPORT`. Keep credentials private; never commit them into this repository. The deployment job result is authoritative for whether the website was updated.

To preserve reports, export PDF and Excel from the original browser/origin before changing websites.