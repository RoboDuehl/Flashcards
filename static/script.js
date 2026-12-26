const db = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

// Table and column names are case-sensitive in Supabase
const TABLE = "French";

let flashcards = [];
let current = 0;
let editing = null; // the card being updated, or null when adding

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
    showMessage("");
    resetFlip();
    current = Math.floor(Math.random() * flashcards.length);
    showCard();
}

function showMessage(text, isError = false) {
    el("message").textContent = text;
    el("message").classList.toggle("error", isError);
}

// Pass a card to update it, or null to add a new one
function openForm(card) {
    editing = card;
    el("form-title").textContent = card ? "Update flashcard" : "Add flashcard";
    el("form-french").value = card?.French || "";
    el("form-english").value = card?.English || "";
    el("form-german").value = card?.German || "";
    el("form-explanation").value = card?.Explanation || "";
    showMessage("");
    el("card-form").hidden = false;
    el("card-actions").hidden = true;
    el("form-french").focus();
}

function closeForm() {
    editing = null;
    el("card-form").hidden = true;
    el("card-actions").hidden = false;
}

async function saveCard(event) {
    event.preventDefault();

    const card = editing;
    const values = {
        French: el("form-french").value.trim(),
        English: el("form-english").value.trim() || null,
        German: el("form-german").value.trim() || null,
        Explanation: el("form-explanation").value.trim() || null,
    };
    if (!values.French || (!values.English && !values.German)) {
        showMessage("French and at least one translation are required.", true);
        return;
    }

    // Off while saving, so that a double click can't add the card twice
    el("save-button").disabled = true;
    el("cancel-button").disabled = true;
    const query = card
        ? db.from(TABLE).update(values).eq("id", card.id)
        : db.from(TABLE).insert(values);
    const { data, error } = await query.select().single();
    el("save-button").disabled = false;
    el("cancel-button").disabled = false;

    if (error) {
        console.error("Save failed:", error);
        showMessage("Could not save the flashcard: " + error.message, true);
        return;
    }
    if (card) {
        Object.assign(card, data);
    } else {
        flashcards.push(data);
        current = flashcards.length - 1;
        resetFlip();
    }
    showCard();
    closeForm();
    showMessage(card ? "Flashcard updated." : "Flashcard added.");
}

async function logIn(event) {
    event.preventDefault();
    const { error } = await db.auth.signInWithPassword({
        email: el("login-email").value.trim(),
        password: el("login-password").value,
    });
    if (error) {
        showMessage("Login failed: " + error.message, true);
        return;
    }
    el("login-form").reset();
    showMessage("");
}

async function logOut() {
    const { error } = await db.auth.signOut();
    showMessage(error ? "Logout failed: " + error.message : "", !!error);
}

// Only hides the controls; the policies in schema.sql are what block edits.
function showControls(session) {
    document.querySelectorAll(".signed-in").forEach((e) => { e.hidden = !session; });
    document.querySelectorAll(".signed-out").forEach((e) => { e.hidden = !!session; });
    if (!session) closeForm();
}

el("flashcard").addEventListener("click", flipCard);
el("flashcard").addEventListener("keydown", (event) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault(); // Space would scroll the page
    if (!event.repeat) flipCard();
});
el("next-button").addEventListener("click", nextCard);
el("update-button").addEventListener("click", () => {
    if (flashcards.length > 0) openForm(flashcards[current]);
});
el("add-button").addEventListener("click", () => openForm(null));
el("card-form").addEventListener("submit", saveCard);
el("cancel-button").addEventListener("click", () => {
    closeForm();
    showMessage("");
});
el("login-form").addEventListener("submit", logIn);
el("logout-button").addEventListener("click", logOut);

// Fires on page load as well as on login and logout
db.auth.onAuthStateChange((_event, session) => showControls(session));
loadFlashcards();
