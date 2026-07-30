# MemoryLane 🌿

Your personal cloud storage powered by Telegram — unlimited, free, and built for sharing memories.

## Setup (5 minutes)

### 1. Get MTProto Credentials
- Go to [my.telegram.org/apps](https://my.telegram.org/apps)
- Create an app → copy `API_ID` and `API_HASH`

### 2. Set up Firebase Realtime Database
- [console.firebase.google.com](https://console.firebase.google.com) → New project
- Build → Realtime Database → Create in **test mode**
- Copy the 4 config values from Project Settings

### 3. Configure `.env.local`
```env
# MTProto (for group channel creation)
TELEGRAM_API_ID=your_api_id
TELEGRAM_API_HASH=your_api_hash
TELEGRAM_SESSION=         # generated at /setup

# Bot API (for personal uploads)
TELEGRAM_BOT_TOKEN=your_bot_token
TELEGRAM_CHAT_ID=your_chat_id

# Firebase
NEXT_PUBLIC_FIREBASE_API_KEY=
NEXT_PUBLIC_FIREBASE_PROJECT_ID=
NEXT_PUBLIC_FIREBASE_DATABASE_URL=https://your-project-rtdb.firebaseio.com
NEXT_PUBLIC_FIREBASE_APP_ID=
```

### 4. Run & Login
```bash
npm install
npm run dev
```
Go to **http://localhost:3000/setup** → login with your Telegram phone number → copy the session string → add to `.env.local` → restart.

### 5. Deploy to Vercel (free)
```bash
npx vercel
```
Add all env vars in Vercel dashboard → Settings → Environment Variables.

---

## Features
- 📁 Personal file storage (Bot API)
- 👥 Group storage — each group gets its own Telegram supergroup (MTProto)
- 🔗 Shareable invite links for groups
- ⚡ Real-time file sync via Firebase
- 📱 Mobile-first responsive design
- 🔒 Session stored only server-side

## Tech Stack
**Next.js 15** · **TypeScript** · **Tailwind CSS** · **GramJS (MTProto)** · **Firebase Realtime DB**
