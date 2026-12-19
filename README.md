# Samesecond

Watch a video with friends at exactly the same moment. Open a room, share the link, and anyone in it can play, pause, skip and chat.

**Live:** https://watch-party-henna.vercel.app

It plays YouTube links, direct `.mp4` and `.webm` links, Google Drive videos and uploads.

## How it works

Each room has one record: which video, playing or paused, and the position at a server time. Pressing a button updates that record, and Redis passes it to every open connection (server-sent events). Each browser works out where the video should be now and corrects itself. Vercel closes connections after five minutes; the browser reconnects and gets the full room again.

- `lib/store.ts`: room storage (Redis, or memory in development)
- `lib/players.ts`: YouTube and file players behind one interface
- `components/theater.tsx`: the sync logic and controls
- `app/api/`: room commands, live events, uploads, clean-up

## Run it on your computer

```
npm install
npm run dev
```

Open http://localhost:3000. Rooms are kept in memory, so no accounts are needed. Uploads and Drive links stay off until their keys are set. Run the tests with `npm test`.

## Put it online (Vercel)

1. Put this folder in a GitHub repository and import it at vercel.com/new. (Or run `npx vercel` here.)
2. **Required:** in the project, open Storage and add **Upstash for Redis** (free plan). It sets `REDIS_URL` for you.
3. Redeploy, so the new setting is picked up.

YouTube links and direct `.mp4` / `.webm` links now work for everyone.

### Optional: Google Drive links and YouTube section markers

1. In Google Cloud Console, create a project, enable the **Google Drive API** and the **YouTube Data API v3**, and create an API key.
2. Restrict the key to those two APIs **and** to your site's address (`https://your-site.vercel.app/*`). Viewers' browsers can see this key, so do not skip this.
3. Add it in Vercel as `GOOGLE_API_KEY` and redeploy.
4. For Drive, share each video as "Anyone with the link". It must be MP4 (H.264) or WebM.

Google limits how much it serves. If a video stops with an error, use YouTube (Unlisted) instead.

### Optional: uploads

1. In Storage, create a Blob store with **Public** access and tick **Add a read-write token env var to this connection**. Vercel does not add the token unless you tick it.
2. Add `UPLOAD_PASSCODE` (8+ characters). Give it only to people who may upload.
3. Add `CRON_SECRET` (16+ random letters and numbers). It lets the daily clean-up run.
4. Redeploy.

The free plan includes 1 GB stored and **10 GB watched per month**. Every viewer counts: a 500 MB film with five people uses about 2.5 GB. Going over locks Blob for 30 days.

## Good to know

- The room link is the only key. Anyone who has it can watch, chat and control the video.
- Rooms and chat disappear a day after the last activity. Uploads are deleted after one to two days.
- Some YouTube videos cannot be played on other sites. That is the owner's choice.
- YouTube adverts differ per person. Whoever gets one is brought back in step when it ends.
- **Load** opens a link now for everyone. **Queue** plays it after the current video. The queue holds 50 videos, and anyone can remove or skip to one.
- Section markers appear when a YouTube video lists timestamps in its description.
- Hovering the timeline shows a picture for .mp4, Drive and uploaded videos. YouTube does not offer this to other sites; there, drag the handle to see the picture in the player. Friends only move when you let go.
- YouTube live streams are not kept in sync.

## Credits

The landscape is a photo of Hikawa, Kumamoto, by [DeltaWorks](https://pixabay.com/photos/mountain-sunset-countryside-natural-8602437/) (Pixabay Content License), muted and cut into layers by `scripts/photo.mjs`. The logo's letters come from Bungee (SIL Open Font License).

The two viewers in the logo are hand-drawn SVG fan art of Rin Okumura (Blue Exorcist) and Yumeko Jabami (Kakegurui). The characters belong to their creators; this site is not affiliated with them.
