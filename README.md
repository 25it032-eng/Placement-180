# Placement 180

A private, deploy-ready placement preparation web app built with Next.js, Supabase Auth, Supabase Postgres + RLS, and an optional OpenAI-powered study coach.

## Included
- Private email/password sign-in and sign-up
- 180-day pre-planned curriculum with daily learning and practice tasks
- Day navigation, month roadmap, completion tracking and progress bar
- Progress stored per signed-in user in Supabase
- Optional AI coach for beginner-friendly explanations, practice questions and interview preparation
- White + purple responsive interface

## 1. Requirements
- Node.js 20.9+
- A Supabase project
- Optional: OpenAI API key for AI coach

## 2. Install locally
```bash
npm install
cp .env.example .env.local
```
Fill `.env.local` with your Supabase Project URL and anon/public key. Add your OpenAI API key if you want the AI coach.

## 3. Set up Supabase
1. Open your Supabase project.
2. Go to **SQL Editor** and run the complete `supabase/schema.sql` file.
3. In **Authentication → Providers**, enable Email.
4. In **Authentication → URL Configuration**, set the Site URL to your eventual deployment URL (for local testing use `http://localhost:3000`). Add the local and production URLs to Redirect URLs.
5. For a truly private single-user site, turn off public sign-ups after creating your own account. Create/invite your account from Supabase Authentication, or temporarily enable sign-up, create your account, then disable sign-ups. The app login page supports sign-in and sign-up; disabling sign-ups prevents other visitors creating accounts.

**Important:** Do not deploy with public sign-ups enabled if the site must be accessible only to you. Supabase authentication protects the app routes; row-level security restricts progress rows to their owner.

## 4. Run
```bash
npm run dev
```
Open http://localhost:3000.

## 5. Deploy to Vercel
1. Push this folder to a private GitHub repository.
2. Import the repository in Vercel.
3. Add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` as environment variables.
4. Add `OPENAI_API_KEY` and optionally `OPENAI_MODEL` to enable the AI coach.
5. Deploy, then add your Vercel URL to Supabase Auth → URL Configuration.
6. Create your account, verify it if email confirmation is enabled, then disable public sign-ups in Supabase Auth settings.

## Security notes
- The OpenAI key is used only in the server API route and must never be prefixed with `NEXT_PUBLIC_`.
- Never commit `.env.local`.
- Use a strong unique password and enable MFA on your Supabase account.
- If you need strict one-person access, disable sign-ups and create only your own auth user in Supabase.
- The project is deploy-ready, but deployment and account setup require your own Supabase/Vercel credentials; this archive does not contain secrets.

## Curriculum note
The 180-day plan is a guided sequence, not a guarantee of a job or a specific salary. Adjust workload around college, rest and other commitments. The initial daily tasks are intentionally beginner-friendly and become progressively more interview-oriented.
