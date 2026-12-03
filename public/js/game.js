// Game logic.
//
// The browser never sees a puzzle solution before submitting an answer and
// never computes the score: both come from the Express API, which fetches the
// puzzle from the Banana API and keeps the solution in the session.
//
// Reference: Banana API documentation - https://marcconrad.com/uob/banana/doc.php
// Reference: Fetch API - https://developer.mozilla.org/en-US/docs/Web/API/Fetch_API
// Generative AI assistance was used while developing this file.

let currentToken = null;
let roundDeadline = null;
let timerInterval = null;

const userWelcome = document.getElementById('user-welcome');
const gameCard = document.getElementById('game-card');
const loginPrompt = document.getElementById('login-prompt');
const startPanel = document.getElementById('start-panel');
const playArea = document.getElementById('play-area');
const startBtn = document.getElementById('start-btn');
const bananaImg = document.getElementById('banana-img');
const answerInput = document.getElementById('answer-input');
const submitBtn = document.getElementById('submit-answer');
const gameMsg = document.getElementById('game-msg');
const scoreSpan = document.getElementById('score');
const nextBtn = document.getElementById('next-btn');
const gameTimer = document.getElementById('game-timer');
const timerDisplay = document.getElementById('timer-display');

async function apiRequest(url, options) {
  const response = await fetch(url, options);
  const result = await response.json();
  if (!response.ok) {
    const error = new Error(result.error || 'Request failed');
    error.status = response.status;
    throw error;
  }
  return result;
}

function showLoginRequired(heading) {
  userWelcome.textContent = 'Please log in to play';
  gameCard.style.display = 'none';
  loginPrompt.style.display = 'block';
  if (heading) loginPrompt.querySelector('h2').textContent = heading;
}

function setControlsEnabled(enabled) {
  if (answerInput) answerInput.disabled = !enabled;
  if (submitBtn) submitBtn.disabled = !enabled;
}

async function init() {
  try {
    const user = await apiRequest('/api/me');
    if (!user.loggedIn) {
      showLoginRequired();
      return;
    }

    userWelcome.textContent = `Welcome, ${user.username}!`;
    gameCard.style.display = 'block';
    loginPrompt.style.display = 'none';
    if (scoreSpan) scoreSpan.textContent = user.score;
    showStartScreen();
  } catch (error) {
    console.error(error);
    showLoginRequired('Server unavailable');
  }
}

// The puzzle is only requested after the player presses Start, so the 30-second
// round never begins while the tab is idle.
function showStartScreen() {
  currentToken = null;
  stopRoundTimer();
  setControlsEnabled(false);
  if (startPanel) startPanel.hidden = false;
  if (playArea) playArea.hidden = true;
  if (timerDisplay) timerDisplay.textContent = '--:--';
  if (gameTimer) {
    gameTimer.classList.remove('is-urgent', 'is-expired');
    gameTimer.setAttribute('aria-label', 'Timer starts when the game begins');
  }
  if (gameMsg) {
    gameMsg.textContent = '';
    gameMsg.className = 'game-msg';
  }
}

async function startGame() {
  if (startPanel) startPanel.hidden = true;
  if (playArea) playArea.hidden = false;
  await loadPuzzle();
}

async function loadPuzzle() {
  currentToken = null;
  stopRoundTimer();
  gameMsg.textContent = 'Loading puzzle...';
  gameMsg.className = 'game-msg';
  setControlsEnabled(false);
  if (answerInput) answerInput.value = '';
  if (timerDisplay) timerDisplay.textContent = '--:--';
  if (gameTimer) {
    gameTimer.classList.remove('is-urgent', 'is-expired');
    gameTimer.setAttribute('aria-label', 'Timer starts when the puzzle is ready');
  }

  try {
    const puzzle = await apiRequest('/api/puzzle');
    currentToken = puzzle.token;
    if (bananaImg) {
      bananaImg.src = puzzle.image;
      bananaImg.alt = 'Banana puzzle - work out the missing value';
    }
    gameMsg.textContent = '';
    setControlsEnabled(true);
    if (answerInput) answerInput.focus();
    startRoundTimer(puzzle.seconds);
  } catch (error) {
    if (error.status === 401) {
      showLoginRequired();
      return;
    }
    gameMsg.textContent = error.message || 'Failed to load puzzle. Try again.';
    gameMsg.className = 'game-msg wrong';
  }
}

function stopRoundTimer() {
  if (timerInterval !== null) {
    clearInterval(timerInterval);
    timerInterval = null;
  }
  roundDeadline = null;
}

function updateTimer() {
  if (roundDeadline === null) return;
  const secondsRemaining = Math.ceil(Math.max(0, roundDeadline - Date.now()) / 1000);
  if (timerDisplay) timerDisplay.textContent = `0:${String(secondsRemaining).padStart(2, '0')}`;
  if (gameTimer) {
    gameTimer.setAttribute('aria-label', `Time remaining: ${secondsRemaining} seconds`);
    gameTimer.classList.toggle('is-urgent', secondsRemaining <= 10 && secondsRemaining > 0);
  }
  if (secondsRemaining === 0) {
    stopRoundTimer();
    setControlsEnabled(false);
    if (gameTimer) gameTimer.classList.add('is-expired');
    gameMsg.textContent = "Time's up! This puzzle is a dud. Try the next one.";
    gameMsg.className = 'game-msg wrong';
  }
}

function startRoundTimer(seconds) {
  const duration = Number.isFinite(seconds) && seconds > 0 ? seconds : 30;
  roundDeadline = Date.now() + duration * 1000;
  updateTimer();
  timerInterval = setInterval(updateTimer, 250);
}

async function checkAnswer() {
  if (!currentToken || !submitBtn || submitBtn.disabled) return;

  const answer = answerInput ? answerInput.value.trim() : '';
  if (!answer) {
    gameMsg.textContent = 'Type an answer first.';
    gameMsg.className = 'game-msg wrong';
    return;
  }

  stopRoundTimer();
  setControlsEnabled(false);
  const token = currentToken;
  currentToken = null;

  try {
    const result = await apiRequest('/api/rounds', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token, answer })
    });

    if (scoreSpan) scoreSpan.textContent = result.score;
    if (result.correct) {
      gameMsg.textContent = `Correct! Score is now ${result.score}.`;
      gameMsg.className = 'game-msg correct';
    } else {
      gameMsg.textContent = `Wrong! The answer is: ${result.solution}`;
      gameMsg.className = 'game-msg wrong';
    }
  } catch (error) {
    if (error.status === 401) {
      showLoginRequired();
      return;
    }
    if (error.status === 410) {
      if (gameTimer) gameTimer.classList.add('is-expired');
      gameMsg.textContent = "Too late - the round had already expired. Try the next one.";
    } else if (error.status === 409) {
      gameMsg.textContent = 'That puzzle was already submitted. Load the next one.';
    } else {
      gameMsg.textContent = error.message || 'Could not submit the answer.';
    }
    gameMsg.className = 'game-msg wrong';
  }
}

if (submitBtn) {
  submitBtn.onclick = () => { checkAnswer(); };
}
if (startBtn) {
  startBtn.onclick = () => { startGame(); };
}
if (answerInput) {
  answerInput.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && submitBtn && !submitBtn.disabled) {
      e.preventDefault();
      checkAnswer();
    }
  });
}
if (nextBtn) {
  nextBtn.onclick = loadPuzzle;
}

init();
