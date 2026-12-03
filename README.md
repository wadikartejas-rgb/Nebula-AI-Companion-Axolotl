# Mystery Friend — corrected starter files

## Important security step
The original pasted source contained a Groq API key in browser code. Revoke that key in your Groq account and create a new one. Do not reuse the exposed key. Put the new key only in a local `.env` file (never commit `.env`).

## Install dependencies
Frontend (Vite React TypeScript project):
```bash
npm install three @react-three/fiber @react-three/drei
npm install -D @types/three
```

Backend:
```bash
npm install express cors dotenv
```
The backend uses Node 18+ for built-in `fetch`. Add `"type": "module"` to the backend package.json.

## Files
- `App.tsx`: replacement React component. Put it in `src/App.tsx`.
- `server.js`: backend API. Run it from the backend project directory.
- `.env.example`: copy to `.env` and add your newly generated Groq key.
- `vite.config.example.ts`: merge the proxy configuration into your Vite config.

## 3D model
Put your `axolotl.glb` file in `src/`, alongside `App.tsx`, because the component imports `./axolotl.glb?url`.

## Run
Start backend:
```bash
node server.js
```
Start Vite in another terminal:
```bash
npm run dev
```

The UI calls `/api/chat`; the server forwards requests to Groq. The API key is never sent to the browser.

## Notes
- Microphone input generally requires HTTPS or localhost and browser permission.
- Speech synthesis voice availability depends on the operating system/browser.
- The supplied original paste stopped immediately after the opening JSX `<div>` in the return statement, so the remaining UI had to be completed.
