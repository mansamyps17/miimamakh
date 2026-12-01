# Mii mama — For Construction

Source for the Construction workspace and Daily Report V12.

- Dashboard: `index.html`
- Daily Report: `daily-report/index.html`
- Firebase project: `miimamadailyreport` (not automatically deployed yet)
- Data: Browser local storage, no account required. Data is **not shared** between `github.io` and `web.app` origins.

## Hosting

GitHub Pages preview (depending on repository Pages settings):
https://mansamyps17.github.io/miimamakh/construction/

Firebase production URL:
https://miimamadailyreport.web.app

The workflow `.github/workflows/deploy-construction-firebase.yml` is prepared but will not deploy until GitHub secret `FIREBASE_SERVICE_ACCOUNT_MIIMAMADAILYREPORT` is explicitly configured by the owner. Never commit credentials into this repository.

To preserve reports, export PDF and Excel from the original browser/origin before changing websites.