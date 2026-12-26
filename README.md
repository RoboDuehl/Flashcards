# Flashcards
> A vocabulary flashcard page for multiple devices. HTML, CSS and JavaScript on GitHub Pages, with the cards stored in Supabase.

Anyone can view the cards. Only a logged-in user can add or edit them.

## Setup
1. Create a Supabase project and run `schema.sql` in the SQL Editor.
2. In the Table Editor, open `flashcards` and import `cards.csv`.
3. Under Authentication, add your own user and **turn off new sign-ups**. Otherwise anyone could register and edit the cards.
4. Put the project URL and publishable key in `static/config.js`. Never use the secret or `service_role` key.
5. Commit and push, then on GitHub choose Settings → Pages → Deploy from a branch → `main` / root.

## Run locally
Run `python3 -m http.server 8000` in this folder and open http://localhost:8000/

## Limits
Supabase returns at most 1000 rows per request by default, so beyond 1000 cards `loadFlashcards()` needs to load them in pages.
