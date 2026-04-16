/* ============================================
   WORD FALL - Game Logic
   ============================================ */

(function () {
  // --- DOM ---
  var fallZone = document.getElementById("fallZone");
  var fallingWord = document.getElementById("fallingWord");
  var choicesBar = document.getElementById("choicesBar");
  var scoreDisplay = document.getElementById("scoreDisplay");
  var missedDisplay = document.getElementById("missedDisplay");
  var speedDisplay = document.getElementById("speedDisplay");
  var speedBadge = document.getElementById("speedBadge");
  var timerDisplay = document.getElementById("timerDisplay");
  var progressFill = document.getElementById("progressFill");
  var toast = document.getElementById("toast");
  var audioPlayer = document.getElementById("audioPlayer");
  var startScreen = document.getElementById("startScreen");
  var endScreen = document.getElementById("endScreen");
  var startBtn = document.getElementById("startBtn");
  var replayBtn = document.getElementById("replayBtn");
  var endTitle = document.getElementById("endTitle");
  var endSubtitle = document.getElementById("endSubtitle");
  var finalScore = document.getElementById("finalScore");
  var finalMissed = document.getElementById("finalMissed");
  var finalTime = document.getElementById("finalTime");

  // --- State ---
  var score = 0;
  var missed = 0;
  var currentRound = 0;
  var playOrder = [];
  var currentTarget = null;
  var isLocked = false;
  var timerInterval = null;
  var elapsedSeconds = 0;
  var fallAnimation = null;
  var fallStartTime = 0;
  var fallDuration = 0;
  var currentPosition = 0;

  // Speed settings — 3 manual levels
  var SPEED_DURATIONS = {
    1: 7000,   // Slow
    2: 5000,   // Normal
    3: 3500    // Fast
  };
  var currentSpeed = 1;

  // --- Utility ---
  function shuffle(arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  function formatTime(sec) {
    var m = Math.floor(sec / 60);
    var s = sec % 60;
    return m + ":" + (s < 10 ? "0" : "") + s;
  }

  function showToast(msg, duration) {
    toast.textContent = msg;
    toast.classList.add("show");
    setTimeout(function () { toast.classList.remove("show"); }, duration || 1500);
  }

  function getFallDuration() {
    return SPEED_DURATIONS[currentSpeed];
  }

  // --- Pick 3 random distractors ---
  function pickDistractors(correctIndex) {
    var pool = [];
    for (var i = 0; i < NOUNS_DATA.length; i++) {
      if (i !== correctIndex) pool.push(i);
    }
    pool = shuffle(pool);
    return pool.slice(0, 3);
  }

  // --- Build choice buttons ---
  function buildChoices(correctIndex) {
    choicesBar.innerHTML = "";
    var distractors = pickDistractors(correctIndex);
    var options = shuffle([correctIndex].concat(distractors));

    options.forEach(function (idx) {
      var btn = document.createElement("button");
      btn.className = "choice-btn";
      btn.textContent = NOUNS_DATA[idx].word;
      btn.dataset.word = NOUNS_DATA[idx].word;
      btn.addEventListener("click", function () {
        handleChoice(btn, idx);
      });
      choicesBar.appendChild(btn);
    });
  }

  // --- Falling animation ---
  function startFall() {
    var zoneHeight = fallZone.clientHeight;
    var wordHeight = fallingWord.offsetHeight;
    var maxTop = zoneHeight - wordHeight - 8;

    fallDuration = getFallDuration();
    fallStartTime = performance.now();
    currentPosition = -wordHeight;
    fallingWord.style.top = currentPosition + "px";

    function animate(now) {
      if (isLocked) return;
      var elapsed = now - fallStartTime;
      var progress = elapsed / fallDuration;

      if (progress >= 1) {
        // Reached bottom — missed!
        onMiss();
        return;
      }

      currentPosition = -wordHeight + progress * (maxTop + wordHeight);
      fallingWord.style.top = currentPosition + "px";
      fallAnimation = requestAnimationFrame(animate);
    }

    fallAnimation = requestAnimationFrame(animate);
  }

  function stopFall() {
    if (fallAnimation) {
      cancelAnimationFrame(fallAnimation);
      fallAnimation = null;
    }
  }

  // --- Handle choice click ---
  function handleChoice(btn, chosenIndex) {
    if (isLocked) return;
    isLocked = true;
    stopFall();

    var allBtns = choicesBar.querySelectorAll(".choice-btn");

    if (NOUNS_DATA[chosenIndex].word === currentTarget.word) {
      // Correct
      btn.classList.add("correct");
      fallingWord.classList.add("correct-flash");
      score++;
      updateStats();

      // Play audio
      audioPlayer.src = currentTarget.audioFile;
      audioPlayer.play().catch(function () {});

      setTimeout(function () { nextRound(); }, 700);

    } else {
      // Wrong
      btn.classList.add("wrong");
      missed++;
      updateStats();

      // Highlight the correct one
      allBtns.forEach(function (b) {
        if (b.dataset.word === currentTarget.word) {
          b.classList.add("correct");
        }
      });

      fallingWord.classList.add("miss-flash");
      showToast("The answer was: " + currentTarget.word, 2000);

      setTimeout(function () { nextRound(); }, 1200);
    }

    // Disable all buttons
    allBtns.forEach(function (b) { b.disabled = true; });
  }

  // --- Missed (definition hit bottom) ---
  function onMiss() {
    isLocked = true;
    missed++;
    updateStats();

    fallingWord.classList.add("miss-flash");

    // Highlight correct button
    var allBtns = choicesBar.querySelectorAll(".choice-btn");
    allBtns.forEach(function (b) {
      b.disabled = true;
      if (b.dataset.word === currentTarget.word) {
        b.classList.add("correct");
      }
    });

    showToast("Too slow! It was: " + currentTarget.word, 2000);

    setTimeout(function () { nextRound(); }, 1200);
  }

  // --- Update displays ---
  function updateStats() {
    scoreDisplay.textContent = score + "/16";
    missedDisplay.textContent = missed;
    progressFill.style.width = ((currentRound) / 16 * 100) + "%";

    var labels = { 1: "SLOW", 2: "NORMAL", 3: "FAST" };
    speedBadge.textContent = "SPEED: " + labels[currentSpeed];
  }

  // --- Speed control ---
  function initSpeedControl() {
    var btns = document.querySelectorAll(".speed-btn");
    btns.forEach(function (btn) {
      btn.addEventListener("click", function () {
        var newSpeed = parseInt(btn.dataset.speed);
        currentSpeed = newSpeed;

        // Update active state
        btns.forEach(function (b) { b.classList.remove("active"); });
        btn.classList.add("active");

        updateStats();
      });
    });
  }

  // --- Timer ---
  function startTimer() {
    elapsedSeconds = 0;
    timerDisplay.textContent = "0:00";
    timerInterval = setInterval(function () {
      elapsedSeconds++;
      timerDisplay.textContent = formatTime(elapsedSeconds);
    }, 1000);
  }

  function stopTimer() {
    clearInterval(timerInterval);
    timerInterval = null;
  }

  // --- Next round ---
  function nextRound() {
    currentRound++;

    if (currentRound >= 16) {
      endGame();
      return;
    }

    // Reset falling word
    fallingWord.className = "falling-word";
    var correctIndex = playOrder[currentRound];
    currentTarget = NOUNS_DATA[correctIndex];
    fallingWord.textContent = currentTarget.definition;

    buildChoices(correctIndex);
    updateStats();
    isLocked = false;

    setTimeout(function () { startFall(); }, 400);
  }

  // --- End ---
  function endGame() {
    stopTimer();
    stopFall();

    finalScore.textContent = score + "/16";
    finalMissed.textContent = missed;
    finalTime.textContent = formatTime(elapsedSeconds);

    if (missed === 0) {
      endTitle.textContent = "Perfect!";
      endSubtitle.textContent = "You caught every single word!";
    } else if (missed <= 3) {
      endTitle.textContent = "Great Job!";
      endSubtitle.textContent = "Almost perfect!";
    } else {
      endTitle.textContent = "Game Over!";
      endSubtitle.textContent = "Keep practising to catch more words!";
    }

    setTimeout(function () { endScreen.classList.add("active"); }, 400);
  }

  // --- Start ---
  function startGame() {
    score = 0;
    missed = 0;
    currentRound = 0;
    isLocked = false;

    startScreen.classList.remove("active");
    endScreen.classList.remove("active");

    playOrder = shuffle(NOUNS_DATA.map(function (_, i) { return i; }));
    var correctIndex = playOrder[0];
    currentTarget = NOUNS_DATA[correctIndex];

    fallingWord.className = "falling-word";
    fallingWord.textContent = currentTarget.definition;

    buildChoices(correctIndex);
    updateStats();
    startTimer();

    setTimeout(function () { startFall(); }, 600);
  }

  // --- Events ---
  startBtn.addEventListener("click", startGame);
  replayBtn.addEventListener("click", startGame);
  initSpeedControl();
})();
