const db = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

// Table and column names are case-sensitive in Supabase
const TABLE = "French";

let flashcards = [];
let current = 0;

const el = (id) => document.getElementById(id);

async function loadFlashcards() {
    const { data, error } = await db.from(TABLE).select("*").order("id");
    if (error) {
        console.error("Load failed:", error);
        el("french").textContent = "Could not load flashcards";
        return;
    }
    flashcards = data;
    showCard();
}

function showCard() {
    if (flashcards.length === 0) {
        el("french").textContent = "No flashcards yet";
        return;
    }
    const card = flashcards[current];
    el("french").textContent = card.French;
    el("english").textContent = card.English || "";
    el("german").textContent = card.German || "";
    el("explanation").textContent = card.Explanation || "";
}

function setFlipped(flipped) {
    el("flashcard").classList.toggle("flipped", flipped);
    el("card-front").setAttribute("aria-hidden", flipped);
    el("card-back").setAttribute("aria-hidden", !flipped);
}

function flipCard() {
    if (flashcards.length === 0) return;
    setFlipped(!el("flashcard").classList.contains("flipped"));
}

// Turn to the French side without animating, so that the next card's
// translation can't be seen while the card turns back.
function resetFlip() {
    const card = el("flashcard");
    card.classList.add("no-animation");
    setFlipped(false);
    // Reading the styles applies them now, before animations are back on
    getComputedStyle(el("card-inner")).transform;
    getComputedStyle(el("card-front")).visibility;
    getComputedStyle(el("card-back")).visibility;
    card.classList.remove("no-animation");
}

function nextCard() {
    if (flashcards.length === 0) return;
    resetFlip();
    current = Math.floor(Math.random() * flashcards.length);
    showCard();
}

async function updateFlashcard() {
    const card = flashcards[current];
    if (!card) return;

    const changes = {};
    for (const column of ["English", "German", "Explanation"]) {
        const value = prompt(`${column} for "${card.French}":`, card[column] || "");
        if (value === null) return; // Cancel: change nothing
        changes[column] = value.trim() || null;
    }

    const { data, error } = await db
        .from(TABLE)
        .update(changes)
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

    const French = el("new-french").value.trim();
    const English = el("new-english").value.trim() || null;
    const German = el("new-german").value.trim() || null;
    const Explanation = el("new-explanation").value.trim() || null;
    if (!French || (!English && !German)) {
        alert("French and at least one translation are required.");
        return;
    }

    const { data, error } = await db
        .from(TABLE)
        .insert({ French, English, German, Explanation })
        .select()
        .single();
    if (error) {
        console.error("Add failed:", error);
        alert("Failed to add flashcard: " + error.message);
        return;
    }
    flashcards.push(data);
    current = flashcards.length - 1;
    resetFlip();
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

el("flashcard").addEventListener("click", flipCard);
el("flashcard").addEventListener("keydown", (event) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault(); // Space would scroll the page
    if (!event.repeat) flipCard();
});
el("next-button").addEventListener("click", nextCard);
el("update-button").addEventListener("click", updateFlashcard);
el("add-form").addEventListener("submit", addFlashcard);
el("login-form").addEventListener("submit", logIn);
el("logout-button").addEventListener("click", logOut);

// Fires on page load as well as on login and logout
db.auth.onAuthStateChange((_event, session) => showControls(session));
loadFlashcards();
