const db = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

// Each Supabase table: its columns in form order, and what a card must have.
// Table and column names are case-sensitive in Supabase.
const TABLES = {
    French: {
        columns: ["French", "English", "German", "Explanation"],
        isComplete: (card) => card.French && (card.English || card.German),
        incomplete: "French and at least one translation are required.",
    },
    Psychology: {
        columns: ["Word", "Explanation"],
        isComplete: (card) => card.Word && card.Explanation,
        incomplete: "Word and explanation are required.",
    },
};

// Each deck, by address (#french): its table and which columns are on which side.
// All three languages use the same table.
const DECKS = {
    french: { title: "French", table: "French", front: "French", back: ["English", "German"] },
    english: { title: "English", table: "French", front: "English", back: ["French", "German"] },
    german: { title: "German", table: "French", front: "German", back: ["French", "English"] },
    psychology: { title: "Psychology", table: "Psychology", front: "Word", back: [] },
};

const cards = {}; // the loaded cards, by table
let deck = null; // one of DECKS, or null on the landing page
let current = null; // the card on screen
let editing = null; // the card being updated, or null when adding

const el = (id) => document.getElementById(id);

async function loadCards(table) {
    const { data, error } = await db.from(table).select("*").order("id");
    if (error) console.error("Load failed:", error);
    else cards[table] = data;

    if (deck?.table !== table) return; // went to another deck while loading
    if (error) el("front-word").textContent = "Could not load flashcards";
    else showFirstCard();
}

// Cards with nothing to put on the front are left out
const deckCards = () => (cards[deck.table] || []).filter((card) => card[deck.front]);

function showFirstCard() {
    current = deckCards()[0] || null;
    resetFlip();
    showCard();
}

// Show the deck named in the address, or the landing page if there is none
function openDeck() {
    const name = location.hash.slice(1);
    deck = Object.hasOwn(DECKS, name) ? DECKS[name] : null;
    el("landing").hidden = !!deck;
    el("flashcard-container").hidden = !deck;
    closeForm();
    showMessage("");
    if (!deck) return;

    el("deck-title").textContent = deck.title;
    showFirstCard();
    if (!cards[deck.table]) {
        el("front-word").textContent = "Loading...";
        loadCards(deck.table);
    }
}

function showCard() {
    el("front-word").textContent = current ? current[deck.front] : `No ${deck.title} cards yet`;
    el("back-word-1").textContent = current?.[deck.back[0]] || "";
    el("back-word-2").textContent = current?.[deck.back[1]] || "";
    el("explanation").textContent = current?.Explanation || "";
    // Nothing to turn to or update in an empty deck
    el("next-button").disabled = !current;
    el("update-button").disabled = !current;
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
// answer can't be seen while the card turns back.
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
    const choices = deckCards();
    if (choices.length === 0) return;
    showMessage("");
    resetFlip();
    current = choices[Math.floor(Math.random() * choices.length)];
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
    el("form-fields").replaceChildren(...TABLES[deck.table].columns.flatMap((column) => {
        const label = document.createElement("label");
        label.htmlFor = "form-" + column;
        label.textContent = column;
        const field = document.createElement(column === "Explanation" ? "textarea" : "input");
        field.id = "form-" + column;
        field.value = card?.[column] || "";
        return [label, field];
    }));
    showMessage("");
    el("card-form").hidden = false;
    el("card-actions").hidden = true;
    el("form-fields").querySelector("input").focus();
}

function closeForm() {
    editing = null;
    el("card-form").hidden = true;
    el("card-actions").hidden = false;
}

async function saveCard(event) {
    event.preventDefault();

    const card = editing;
    const { table } = deck;
    const { columns, isComplete, incomplete } = TABLES[table];
    const values = {};
    for (const column of columns) {
        values[column] = el("form-" + column).value.trim() || null;
    }
    if (!isComplete(values)) {
        showMessage(incomplete, true);
        return;
    }

    // Off while saving, so that a double click can't add the card twice
    el("save-button").disabled = true;
    el("cancel-button").disabled = true;
    const query = card
        ? db.from(table).update(values).eq("id", card.id)
        : db.from(table).insert(values);
    const { data, error } = await query.select().single();
    el("save-button").disabled = false;
    el("cancel-button").disabled = false;

    const leftDeck = deck?.table !== table; // went elsewhere while saving
    if (error) {
        console.error("Save failed:", error);
        if (!leftDeck) showMessage("Could not save the flashcard: " + error.message, true);
        return;
    }
    if (card) {
        Object.assign(card, data);
    } else {
        cards[table].push(data);
    }
    if (leftDeck) return;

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
el("add-button").addEventListener("click", () => {
    if (cards[deck.table]) openForm(null); // only once the deck has loaded
});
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
