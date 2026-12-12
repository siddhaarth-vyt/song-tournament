
import { auth, db, signInAnonymously } from "./firebase.js";

import {
  collection,
  doc,
  getDoc,
  setDoc,
  onSnapshot,
  query,
  orderBy,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

const nameInput = document.getElementById("name");
const saveNameBtn = document.getElementById("saveNameBtn");
const profileMessage = document.getElementById("profileMessage");
const matchesBox = document.getElementById("matches");
const progressBox = document.getElementById("progress");
const message = document.getElementById("message");

let userId = null;
let participantName = "";
let games = [];
let profileReady = false;
let voteChecks = new Map();

function showError(error) {
  console.error("Firebase error:", error);
  message.textContent = `${error.code || "Error"}: ${error.message}`;
}

async function initialize() {
  try {
    const result = await signInAnonymously(auth);

    userId = result.user.uid;

    console.log("Participant signed in:", userId);

    const profileRef = doc(db, "participants", userId);
    const profile = await getDoc(profileRef);

    if (profile.exists()) {
      participantName = profile.data().name || "";
      nameInput.value = participantName;
    }

    profileReady = true;

    saveNameBtn.addEventListener("click", saveName);

    const gamesQuery = query(
      collection(db, "public", "tournament", "games"),
      orderBy("order")
    );

    onSnapshot(
      gamesQuery,
      snapshot => {
        games = snapshot.docs.map(item => ({
          id: item.id,
          ...item.data()
        }));

        render();
      },
      showError
    );

  } catch (error) {
    showError(error);
    profileMessage.textContent =
      "Could not connect. Please refresh the page.";
  }
}

async function saveName() {
  if (!profileReady || !userId) {
    profileMessage.textContent =
      "Please wait for the survey to load.";
    return;
  }

  const name = nameInput.value.trim();

  if (!name) {
    profileMessage.textContent = "Please enter your name.";
    return;
  }

  saveNameBtn.disabled = true;
  profileMessage.textContent = "Saving your name...";

  try {
    await setDoc(
      doc(db, "participants", userId),
      {
        name: name,
        submittedAt: serverTimestamp()
      },
      { merge: true }
    );

    participantName = name;
    profileMessage.textContent = "Your name has been saved.";
    render();

  } catch (error) {
    console.error("NAME SAVE ERROR:", error);

    profileMessage.textContent =
      `${error.code || "Error"}: ${error.message}`;

  } finally {
    saveNameBtn.disabled = false;
  }
}

function stageName(stage) {
  if (stage === 1) return "Stage 1 — Original knockout";
  if (stage === 2) return "Stage 2 — Changed knockout";
  if (stage === 3) return "Stage 3 — Pairwise comparisons";

  return "Tournament";
}

function checkExistingVote(gameId) {
  if (voteChecks.has(gameId)) {
    return voteChecks.get(gameId);
  }

  const check = getDoc(
    doc(
      db,
      "public",
      "tournament",
      "games",
      gameId,
      "votes",
      userId
    )
  ).then(snapshot => snapshot.exists());

  voteChecks.set(gameId, check);

  return check;
}

async function render() {
  matchesBox.innerHTML = "";
  progressBox.innerHTML = "";

  if (!games.length) {
    matchesBox.textContent =
      "The administrator has not started the tournament yet.";
    return;
  }

  [1, 2, 3].forEach(stage => {
    const stageGames = games.filter(
      game => game.stage === stage
    );

    if (!stageGames.length) return;

    const completed = stageGames.filter(
      game => game.status === "completed"
    ).length;

    const card = document.createElement("div");
    card.className = "progress-card";

    const heading = document.createElement("h3");
    heading.textContent = stageName(stage);

    const details = document.createElement("p");
    details.textContent =
      `${completed} of ${stageGames.length} matches completed`;

    card.append(heading, details);
    progressBox.appendChild(card);
  });

  const openGames = games.filter(
    game => game.status === "open"
  );

  if (!openGames.length) {
    matchesBox.textContent =
      "No matches are currently open. The next round will appear when unlocked.";
    return;
  }

  for (const game of openGames) {
    const card = document.createElement("div");
    card.className = "match-card";

    const heading = document.createElement("h3");
    heading.textContent =
      `${stageName(game.stage)} — ${game.label || game.id}`;

    const songs = document.createElement("div");

    const first = makeOption(game.id, "A", game.song1);
    const second = makeOption(game.id, "B", game.song2);

    songs.append(first.label, second.label);

    const button = document.createElement("button");
    button.textContent = "Submit vote";
    button.disabled = true;

    const status = document.createElement("p");
    status.className = "muted";
    status.textContent = "Checking your previous vote...";

    card.append(heading, songs, button, status);
    matchesBox.appendChild(card);

    try {
      const alreadyVoted = await checkExistingVote(game.id);

      if (alreadyVoted) {
        status.textContent =
          "You have already voted in this match.";

        first.input.disabled = true;
        second.input.disabled = true;

        continue;
      }

      if (game.status !== "open") {
        status.textContent =
          "This match is no longer open.";
        continue;
      }

      button.disabled = false;

      status.textContent = participantName
        ? "Choose one song and submit your vote."
        : "Save your name before voting.";

    } catch (error) {
      status.textContent =
        `Could not check vote: ${error.code || error.message}`;

      console.error("VOTE CHECK ERROR:", error);
      continue;
    }

    button.addEventListener("click", async () => {
      if (!participantName) {
        status.textContent =
          "Please save your name first.";
        return;
      }

      const selected = card.querySelector(
        `input[name="${CSS.escape(game.id)}"]:checked`
      );

      if (!selected) {
        status.textContent =
          "Please select a song.";
        return;
      }

      button.disabled = true;
      first.input.disabled = true;
      second.input.disabled = true;

      status.textContent = "Submitting vote...";

      const voteRef = doc(
        db,
        "public",
        "tournament",
        "games",
        game.id,
        "votes",
        userId
      );

      try {
        await setDoc(voteRef, {
          participantId: userId,
          choice: selected.value,
          submittedAt: serverTimestamp()
        });

        voteChecks.set(
          game.id,
          Promise.resolve(true)
        );

        status.textContent =
          "Your vote was submitted successfully.";

      } catch (error) {
        console.error("VOTE ERROR:", error);

        status.textContent =
          `Vote failed: ${error.code || "Error"} — ${error.message}`;

        first.input.disabled = false;
        second.input.disabled = false;
        button.disabled = false;
      }
    });
  }
}

function makeOption(matchId, value, song) {
  const label = document.createElement("label");
  label.className = "option";

  const radio = document.createElement("input");
  radio.type = "radio";
  radio.name = matchId;
  radio.value = value;

  const text = document.createElement("span");
  text.textContent = song || "Song title missing";

  label.append(radio, text);

  return {
    label,
    input: radio
  };
}

initialize();
