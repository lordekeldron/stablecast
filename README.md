# Stablecast

Stablecast is a responsive livestream-platform prototype focused on direct stablecoin support and native creator alerts.

## Run locally

Open `index.html` in a browser, or serve this directory with any static file server, for example:

```sh
python3 -m http.server 8000
```

Then visit `http://localhost:8000`.

## Prototype features

- Livestream-style viewing page with chat, featured channels, and responsive layout.
- USDC donation form with preset amounts, a Base network selector, and optional message.
- In-page donation event and native stream alert preview.
- Creator Studio controls for alert visibility, minimum alert amount, and stream goals.
- Follow, chat, sharing, and player controls for a clickable product demo.

## Important

This is a front-end demo. Wallet connection, chat delivery, livestream video, and on-chain donations are not connected to production services. Submitting a donation only updates the page locally; it does not send funds or create a blockchain transaction. A production launch needs a reviewed wallet/contract integration, server-side event verification, and secure livestream/chat infrastructure.
