# EasyPrescribe · Rx OS 2.0

A fast, futuristic digital prescription pad for doctors. It runs entirely in the browser, with no server, database or login, so it works on any static host (GitHub Pages).

**Live:** https://ramini2504.github.io/EasyPrescribeV1/

## What's new in v2

| | |
|---|---|
| **Organ focus map** | A holographic body map lights up the organs each medicine targets (cyan) and the organs to monitor for side effects (amber). Hover a medicine to isolate it. The same map is printed on the prescription. |
| **184-medicine library** | Generic names with common Indian brand aliases (search "Dolo", "Pan-D", "Augmentin"…), class, form, usual strengths and organ mapping. Custom medicines are supported: tag their organs by tapping the map. |
| **Doctor-speed entry** | `/` to search, `Enter` to pick, `Enter` to add. Tap-to-cycle 1-0-1 frequency (0 · 1 · ½ · 2), OD/BD/TDS/HS/SOS presets, food-timing chips, duration chips, auto tablet quantity. |
| **Safety alerts** | Allergy matches, duplicate therapy (e.g. two paracetamol sources), QT-prolongation stacking, bleeding risk, hyperkalaemia, CYP2C19 clopidogrel/PPI, serotonergic and sedative stacking, "triple whammy", weekly-dose drugs. |
| **Clinical notes** | Vitals with out-of-range flags, complaint and advice chips, voice dictation (Chrome/Edge), follow-up quick dates. |
| **Prescription output** | Live A4 preview, print, one-tap PDF, WhatsApp sending of the prescription **as a PDF document** (phone share sheet, or download + patient chat on desktop), and a QR code with the prescription text. Five accent colours. |
| **Clinic profile** | Doctor, qualifications, registration, clinic details, logo and a hand-drawn signature. Hospital details saved by v1 in the same browser are picked up automatically. |
| **History & templates** | Every printed or sent Rx is saved; search, reopen or "Repeat Rx". Save common regimens as templates. Export and import a JSON backup. |
| **Works everywhere** | Desktop three-pane layout, tablet layout, and phone layout with a bottom tab bar. |

## Privacy

All data stays in the browser's `localStorage` on the device in use. Nothing is uploaded. Use **History → Export backup** to move data between devices.

## Disclaimer

The organ map and alerts are reference aids for licensed prescribers. They are not a complete drug-interaction database and do not replace clinical judgement or the product label.

## Run locally

Any static server works:

```bash
python3 -m http.server 8080
# open http://localhost:8080
```

## Structure

```
index.html          app shell
css/app.css         UI + printable prescription styles
js/drugs.js         medicine library & organ mapping
js/app.js           application logic
vendor/             qrcode-generator (MIT), html2pdf.js bundle (MIT) — lazy-loaded
fonts/              Space Grotesk & JetBrains Mono (OFL)
```

## Changes from v1

- Removed the PHP/MySQL medicine search and the Node email server. Neither could run on a static host, and the server had a Gmail app password committed in plain text.
- Fixed the crash when Morning + Afternoon were both selected (`line` was undefined).
- Print no longer wipes the page's event handlers (v1 replaced `document.body.innerHTML`).
- Removed committed `node_modules/` and `uploads/`.
