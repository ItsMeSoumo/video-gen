# Video Gen

AI explainer video generator that scripts, narrates, and renders scene-based videos (such as Stickman Explainer) with word-level timestamps.

## Tech Stack
- **Framework:** Next.js 16, React 19, TypeScript, Tailwind CSS v4
- **AI & Rendering:** Google GenAI (`@google/genai`), Playwright (`playwright-core`), `@resvg/resvg-js`, FFmpeg (`fluent-ffmpeg` / `ffmpeg-static`)
- **Database:** Prisma ORM with SQLite (`prisma/schema.prisma`)

## Data Model
The `Project` model stores `topic`, `style`, `title`, `fullNarration`, serialized `scenesJson`, `timestampsJson`, optional `audioBase64`, and render `status`.

## Local Development
```bash
npm install
npx prisma generate
npm run dev
```

Set `DATABASE_URL` and your Google GenAI API key in `.env` before running locally.
