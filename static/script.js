const db = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

let flashcards = [];
let current = 0;

const el = (id) => document.getElementById(id);

async function loadFlashcards() {
    const { data, error } = await db.from("flashcards").select("*").order("id");
    if (error) {
        console.error("Load failed:", error);
        el("word").textContent = "Could not load flashcards";
        return;
    }
    flashcards = data;
    showCard();
}

function showCard() {
    if (flashcards.length === 0) {
        el("word").textContent = "No flashcards yet";
        return;
    }
    const card = flashcards[current];
    el("word").textContent = card.word;
    el("meaning").textContent = card.meaning;
    el("example").textContent = card.example || "";
}

function nextCard() {
    if (flashcards.length === 0) return;
    current = Math.floor(Math.random() * flashcards.length);
    showCard();
}

async function updateFlashcard() {
    const card = flashcards[current];
    if (!card) return;

    // prompt() returns null when the user presses Cancel
    const newMeaning = prompt("Enter new meaning:", card.meaning);
    if (newMeaning === null) return;
    const newExample = prompt("Enter new example:", card.example || "");
    if (newExample === null) return;

    const meaning = newMeaning.trim();
    const example = newExample.trim() || null;
    if (!meaning) {
        alert("Meaning is required.");
        return;
    }

    const { data, error } = await db
        .from("flashcards")
        .update({ meaning, example })
        .eq("id", card.id)
        .select()
        .single();
    if (error) {
        console.error("Update failed:", error);
        alert("Failed to update flashcard: " + error.message);
        return;
    }
    Object.assign(card, data);
    showCard();
    alert("Flashcard updated successfully!");
}

async function addFlashcard(event) {
    event.preventDefault();

    const word = el("new-word").value.trim();
    const meaning = el("new-meaning").value.trim();
    const example = el("new-example").value.trim() || null;
    const category = el("new-category").value;
    if (!word || !meaning) {
        alert("Word and meaning are required.");
        return;
    }

    const { data, error } = await db
        .from("flashcards")
        .insert({ word, meaning, example, category })
        .select()
        .single();
    if (error) {
        console.error("Add failed:", error);
        alert("Failed to add flashcard: " + error.message);
        return;
    }
    flashcards.push(data);
    current = flashcards.length - 1;
    showCard();
    el("add-form").reset();
    alert("Flashcard added successfully!");
}

async function logIn(event) {
    event.preventDefault();
    const { error } = await db.auth.signInWithPassword({
        email: el("login-email").value.trim(),
        password: el("login-password").value,
    });
    if (error) {
        alert("Login failed: " + error.message);
        return;
    }
    el("login-form").reset();
}

async function logOut() {
    const { error } = await db.auth.signOut();
    if (error) alert("Logout failed: " + error.message);
}

// Only hides the controls; the policies in schema.sql are what block edits.
function showControls(session) {
    document.querySelectorAll(".signed-in").forEach((e) => { e.hidden = !session; });
    document.querySelectorAll(".signed-out").forEach((e) => { e.hidden = !!session; });
}

el("next-button").addEventListener("click", nextCard);
el("update-button").addEventListener("click", updateFlashcard);
el("add-form").addEventListener("submit", addFlashcard);
el("login-form").addEventListener("submit", logIn);
el("logout-button").addEventListener("click", logOut);

// Fires on page load as well as on login and logout
db.auth.onAuthStateChange((_event, session) => showControls(session));
loadFlashcards();
