const db = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

// Table and column names are case-sensitive in Supabase
const TABLE = "French";

// Which column is on the front and which are on the back, by address (#french).
// All three languages use the same table.
const DECKS = {
    french: { front: "French", back: ["English", "German"] },
    english: { front: "English", back: ["French", "German"] },
    german: { front: "German", back: ["French", "English"] },
};

let flashcards = [];
let loadMessage = "Loading..."; // shown instead of a card until they have loaded
let deck = null; // one of DECKS, or null on the landing page
let current = null; // the card on screen
let editing = null; // the card being updated, or null when adding

const el = (id) => document.getElementById(id);

async function loadFlashcards() {
    const { data, error } = await db.from(TABLE).select("*").order("id");
    if (error) {
        console.error("Load failed:", error);
        loadMessage = "Could not load flashcards";
    } else {
        flashcards = data;
        loadMessage = "";
    }
    openDeck();
}

// Cards with nothing to put on the front are left out
const deckCards = () => flashcards.filter((card) => card[deck.front]);

// Show the deck named in the address, or the landing page if there is none
function openDeck() {
    const name = location.hash.slice(1);
    deck = Object.hasOwn(DECKS, name) ? DECKS[name] : null;
    el("landing").hidden = !!deck;
    el("flashcard-container").hidden = !deck;
    closeForm();
    showMessage("");
    if (!deck) return;

    el("deck-title").textContent = deck.front;
    current = deckCards()[0] || null;
    resetFlip();
    showCard();
}

function showCard() {
    const empty = loadMessage || `No cards with a ${deck.front} word yet`;
    el("front-word").textContent = current ? current[deck.front] : empty;
    el("back-word-1").textContent = current?.[deck.back[0]] || "";
    el("back-word-2").textContent = current?.[deck.back[1]] || "";
    el("explanation").textContent = current?.Explanation || "";
}

function setFlipped(flipped) {
    el("flashcard").classList.toggle("flipped", flipped);
    el("card-front").setAttribute("aria-hidden", flipped);
    el("card-back").setAttribute("aria-hidden", !flipped);
}

function flipCard() {
    if (!current) return;
    setFlipped(!el("flashcard").classList.contains("flipped"));
}

// Turn to the front without animating, so that the next card's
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
    const cards = deckCards();
    if (cards.length === 0) return;
    showMessage("");
    resetFlip();
    current = cards[Math.floor(Math.random() * cards.length)];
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
    }
    if (!deck) return; // went back to the landing page while saving

    closeForm();
    const done = card ? "Flashcard updated." : "Flashcard added.";
    if (data[deck.front]) {
        if (!card) {
            current = data;
            resetFlip();
        }
        showMessage(done);
    } else {
        // Without a word for the front, the card isn't part of this deck
        if (card) {
            current = deckCards()[0] || null;
            resetFlip();
        }
        showMessage(`${done} It has no ${deck.front} word, so it isn't in this deck.`);
    }
    showCard();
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
    if (current) openForm(current);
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
window.addEventListener("hashchange", openDeck);
openDeck();
loadFlashcards();
