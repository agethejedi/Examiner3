# Riskxlab SaturdayNightSpecial — Enhanced

Polished build with all requested layout & features:
- Exhibit Submission (Email/Text, Checks, Crypto Wallet) on the left
- Risk Score panel on the right — **same height** as Exhibit Submission
- Risk Analysis switched to a **smaller Pie** chart
- Identified Risks list **vertical with descriptions**
- **OCR** (Tesseract.js), **Edge detection** with sensitivity sliders
- Email/domain checks with `.gov/.mil` flagging
- **ABA checksum + API** hook
- **Balanced scoring engine** tuned (TX DMV-style phish ≈ 98)
- Crypto wallet analyzer (networks checklist); Etherscan via Worker

## Configure
Edit `config.js` to point at your Cloudflare Worker:
```js
export const CONFIG = {
  WHOIS_API_URL: 'https://<your-worker>.workers.dev/whois?domain=',
  ABA_API_URL: 'https://<your-worker>.workers.dev/aba?rn=',
  ETHERSCAN_API_KEY: '' // leave empty if proxying
};
```

## Run locally
Use a static server for scripts to load cleanly:
```bash
python3 -m http.server 8000
# open http://localhost:8000/
```

## Deploy
Push to GitHub Pages or your static host of choice.
