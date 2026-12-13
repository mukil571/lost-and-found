# Campus Lost & Found

A lost-and-found website for a college, built with plain HTML, CSS and JavaScript. [Supabase](https://supabase.com) handles login, the database, photo storage and real-time chat, and the site itself is hosted for free on GitHub Pages.

## Features
- **Report items:** post lost or found items with a photo, category, campus location and date.
- **Browse and search:** separate Lost and Found tabs, keyword search, category chips, and filters for location and date. Searches are saved in the URL, so they can be shared.
- **Claims:** to claim a found item, a user answers the finder's verification question. Users can also say "I found this" on a lost item. The person who posted the item accepts or rejects each claim.
- **Chat:** once a claim is accepted, the two people get a real-time chat to arrange the hand-over. The poster can then mark the item as returned.
- **My items:** shows your own posts, claims on your posts, and claims you've sent.
- **Admin dashboard:** shows stats and a queue of reported posts. Admins can remove or restore posts, log items handed in at the security office, and manage admin roles.

## Pages
| Page | Purpose |
|---|---|
| `index.html` | Browse, search and filter items |
| `item.html?id=…` | Item details, claim form, report button |
| `post.html` | Report an item (`?edit=id` to edit a post, `?office=1` for admins logging office items) |
| `login.html` | Log in, sign up, reset password |
| `my-items.html` | Your posts and claims |
| `messages.html` | Chats for accepted claims |
| `admin.html` | Admin dashboard (admins only) |

## Setup (about 5 minutes, free, no card)

### 1. Create the Supabase project
1. Sign up at https://supabase.com and create a **New project**. Pick a region near your college and save the database password somewhere safe.
2. Open **SQL Editor → New query**, paste the whole of [`supabase/schema.sql`](supabase/schema.sql) and click **Run**. This creates the tables, security policies, the photo bucket and live chat.
3. Open **Project Settings → API** and copy the **Project URL** and the **anon / publishable key** into [`js/supabase-client.js`](js/supabase-client.js).
   The anon key is designed to be public, because Row Level Security protects the data. **Never** put the `service_role` or secret key in this project.

### 2. Run it locally
```bash
npx http-server . -p 5000 -c-1
```
Open http://127.0.0.1:5000. The site must be served over http(s); opening the files directly won't work.

### 3. Point Supabase's emails at your site
Go to **Authentication → URL Configuration** in Supabase:
- **Site URL:** your live address, for example `https://<your-username>.github.io/lost-and-found/`
- **Redirect URLs:** add `http://127.0.0.1:5000/**` and `https://<your-username>.github.io/lost-and-found/**`

These make the confirmation and password-reset links come back to your site.

> While testing you can turn off **Authentication → Providers → Email → Confirm email** to skip the confirmation step. Turn it back on before real students use the site.

### 4. Make yourself an admin
Sign up on the site. Then, in Supabase, open **Table Editor → profiles**, change your `role` from `student` to `admin`, and reload the site.

### 5. Go live with GitHub Pages
On GitHub, open the repository's **Settings → Pages**. Under **Build and deployment**, choose **Deploy from a branch**, then set the branch to **main** and the folder to **/ (root)**. After a minute the site is live at `https://<your-username>.github.io/lost-and-found/`, and every push to `main` updates it.

## Moderation
- Any signed-in user can **report a post** from its page (reason + optional details). Each person can report a post once.
- Admins see open reports on the **Admin** page, grouped by post, and can **Remove post**, **Ban** the poster, or **Dismiss**. Reports are kept with their outcome.
- A **banned** account can't post, claim, chat or report, sees a "suspended" banner, and its posts are hidden from everyone else. Admins can **Unban** from the Users table, which brings the posts back. Admins can't be banned.
- Existing projects: run [`supabase/moderation.sql`](supabase/moderation.sql) once in the SQL Editor to add this. (New projects get it from `schema.sql`.)

## How the data is protected
All access rules live in [`supabase/schema.sql`](supabase/schema.sql) as Postgres Row Level Security policies and triggers:
- Anyone can browse open items. Posts removed by an admin are visible only to their owner and to admins.
- Only the owner or an admin can edit or delete an item. Owners can't un-remove a post or mark it as an office item.
- A claim is visible only to the claimant, the poster and admins. Only the poster decides on it, and each person can claim an item once.
- Chat messages are visible only to the two people on an accepted claim.
- Users can't make themselves admins. New accounts are always `student`.
- Photos go in the public `item-photos` bucket. Each user can only upload to, and delete from, their own folder. Photos are limited to 2 MB and image types only, and the site shrinks them before upload.

## Data model
- `profiles`: `id, name, email, role ('student' | 'admin'), created_at`. Created automatically on sign-up.
- `items`: `type, title, description, category, location, date, verification_question, photo_url, photo_path, at_office, status ('open' | 'claimed' | 'returned' | 'removed'), owner_id, owner_name, created_at, updated_at, returned_at`
- `claims`: `item_id, item_title, item_type, question, answer, claimant_id, claimant_name, poster_id, poster_name, status ('pending' | 'accepted' | 'rejected'), created_at, updated_at`
- `messages`: `claim_id, sender_id, sender_name, text, created_at`. Delivered live through Supabase Realtime.
- `reports`: `item_id, item_title, reporter_id, reason, created_at`
