# 🪼 Jellyfish Frontend

The web interface for Jellyfish. Enter a background colour and one or more opaque colours, and it shows the translucent equivalents that look the same against that background.

Colour conversion happens in the [Jellyfish backend](https://github.com/Jesse-Box/jellyfish-backend), which this app calls over HTTP.

## Run

Requires Node 26.

```bash
npm install
npm run dev
```

This serves `http://localhost:8000`.

## Configuration

The backend URL comes from `VITE_API_BASE_URL`. A committed `.env` points it at the deployed backend:

```
VITE_API_BASE_URL=https://jellyfish-backend.onrender.com/api/colors/
```

To use a backend running locally, override it in `.env.local`, which is gitignored and takes precedence:

```
VITE_API_BASE_URL=http://127.0.0.1:5000/api/colors/
```

## Tests

```bash
npm test
npm run typecheck
```

## Build

```bash
npm run build
```

## Usage

1. Choose a colour format.
2. Enter the background colour.
3. Enter one or more foreground colours. Use the `+` button to add more.
4. Submit, and each foreground colour appears above its translucent equivalent.

Every colour in a request must be written in the format chosen in step 1 — `named`, `hex`, `rgb`, `hsl`, `hwb`, `lab`, `lch`, `oklab` or `oklch`. The backend rejects a colour written in any other format, and the error appears at the top of the form.
