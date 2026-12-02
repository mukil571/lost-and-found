# Campus Lost & Found

A lost-and-found website for a college, built with plain HTML, CSS and JavaScript, using Firebase for login, the database, photo storage and hosting.

## Features
- **Report items:** post lost or found items with a photo, category, campus location and date.
- **Browse and search:** separate Lost and Found tabs, keyword search, and filters for category, location and date. Searches are saved in the URL, so they can be shared.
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

## Try it locally (no Firebase account needed)
You need Node.js and Java 11 or newer.

```bash
npx firebase-tools emulators:start
```

Then open http://127.0.0.1:5000. While `js/firebase-config.js` still contains the placeholder `YOUR_API_KEY`, the site uses the local emulators, so any data you create stays on your machine.

- To view the database, users and stored files, open the Emulator UI at http://127.0.0.1:4000.
- **To make yourself an admin**, sign up on the site. Then, in the Emulator UI, go to Firestore → `users` → your user, change `role` to `admin`, and reload the site.
- Verification and password-reset emails aren't sent while using the emulators. The links appear in the emulator's terminal output instead.

## Go live with a real Firebase project
1. Create a project at https://console.firebase.google.com.
2. Turn on **Authentication** with the Email/Password sign-in method, plus **Firestore Database** and **Storage**. Storage may require the pay-as-you-go Blaze plan, which includes a free tier.
3. Go to Project settings → Your apps → add a **Web app**, and copy its config into `js/firebase-config.js`.
4. Replace `demo-lost-and-found` with your project ID in `.firebaserc`.
5. Deploy the site:
   ```bash
   npx firebase-tools login
   npx firebase-tools deploy
   ```
   This uploads the site, the security rules and the database indexes.
6. Sign up on the live site, then set your `role` to `admin` in the Firestore console.

## Data model
- `users/{uid}` stores `name, email, role ('student' | 'admin'), createdAt`.
- `items/{id}` stores `type, title, description, category, location, date, photoURL, photoPath, verificationQuestion, atOffice, status ('open' | 'claimed' | 'returned' | 'removed'), ownerId, ownerName, createdAt`.
- `claims/{id}` stores `itemId, itemTitle, itemType, question, answer, claimantId, claimantName, posterId, posterName, status ('pending' | 'accepted' | 'rejected'), createdAt`.
- `claims/{id}/messages/{id}` stores `senderId, senderName, text, createdAt`.
- `reports/{id}` stores `itemId, itemTitle, reporterId, reason, createdAt`.

Access is enforced by `firestore.rules` and `storage.rules`, not just by the page code.
