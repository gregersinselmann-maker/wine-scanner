# Wine Scanner

A web app that identifies wines from a photo of the bottle or label. Uses Claude's vision API with structured outputs to return the maker, vintage, country, region, varietal, and tasting notes.

## Setup

1. Install Node.js 18+
2. Install dependencies:
   ```sh
   npm install
   ```
3. Set your Anthropic API key:
   ```sh
   export ANTHROPIC_API_KEY=sk-ant-...
   ```
   (or copy `.env.example` to `.env` and `source` it)
4. Start the server:
   ```sh
   npm start
   ```
5. Open http://localhost:3000

## How it works

- Frontend captures a photo (camera or file upload), downscales it to ≤1568px on the long edge, and POSTs the base64 to `/api/scan`.
- The server calls `claude-opus-4-7` via the Anthropic SDK with the image plus a sommelier system prompt.
- Structured output (Zod schema) guarantees the response matches the expected fields, so the UI can render reliably.

## Notes

- Camera access requires HTTPS in production browsers (localhost is exempt).
- File uploads work everywhere, no camera permission needed.
