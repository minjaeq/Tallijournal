# Mobile horse journal starter

This is the first phone-friendly version of Tallipäiväkirja. It stores data in the browser on the current device and can import or export the same `{"hevoset": [...]}` JSON format used by the desktop app.

## Try it on a computer

From this folder, run `python -m http.server 8000`, then open `http://localhost:8000` in a browser. The service worker enables offline use on localhost after the app has loaded once.

## Use on a phone

For installation and offline use on iPhone and Android, the files need to be hosted at an HTTPS address. That hosting step has not been configured yet. Once hosted, open the address in Safari on iPhone and choose **Add to Home Screen**, or use the browser's install option on Android.

## Move data between devices

Import your desktop `talli_muisti.json` from **Asetukset → Tuo tallin tiedot**. The app keeps changes locally; use **Asetukset → Vie varmuuskopio** to export an updated JSON file. Importing replaces the data stored in that browser, so keep a backup.

There is no automatic cloud sync yet. Take care not to overwrite newer data when moving backups between devices.
