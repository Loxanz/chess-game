# Kingswood Chess

Fully playable chess in the browser — against the computer (4 difficulty levels) or online with a friend.

## Quick start

```bash
npm install
npm run dev
```

Then open **http://localhost:5173**

`npm run dev` starts both the web app and the multiplayer server (port 3001).

## How to play

### vs Computer
1. Choose **Play Computer**
2. Pick difficulty: Easy, Medium, Hard, or Grandmaster
3. Choose White or Black
4. Start game — click a piece, then a highlighted square

### Online
1. Choose **Play Online**
2. Host: pick your color → **Create room** → share the 6-letter code
3. Guest: enter the code → **Join**
4. Take turns; use Offer draw / Resign as needed

## Scripts

| Command | What it does |
|---------|----------------|
| `npm run dev` | Client + multiplayer server |
| `npm run dev:client` | Client only |
| `npm run server` | Multiplayer server only |
| `npm run build` | Production build |
| `npm start` | Serve built app + multiplayer |

## Notes

- Computer play works offline (no server needed if you use `npm run dev:client`)
- Online play requires the server on port 3001
- Castling, en passant, promotion, check, checkmate, and draws are all supported
