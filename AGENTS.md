# Workspace Rules

## `start.prod` Command

When the user says `start.prod`:

1. Ensure `frontend/vite.config.js` allows the hostname `k9x4m2p7q8v3n6t1w5z8b2d4f6h7j9.kulesika.in` (serving `https://k9x4m2p7q8v3n6t1w5z8b2d4f6h7j9.kulesika.in/`) in `preview.allowedHosts`.
2. Build the frontend (`npm --prefix frontend run build`) and start the frontend production preview on port `6000` (`npm --prefix frontend run preview -- --port 6000 --host`) in the background.
3. Start the backend (`cd backend && ./mvnw spring-boot:run`) in the background.
4. Verify both the frontend (port `6000`) and backend (port `8080`) are up and listening.
