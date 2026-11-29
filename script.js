
// =====================================
// NEON DASH - ENDLESS RUNNER GAME
// =====================================

const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const scoreElement = document.getElementById("score");
const highScoreElement = document.getElementById("highScore");
const overlay = document.getElementById("gameOverlay");
const overlayTitle = document.getElementById("overlayTitle");
const overlayMessage = document.getElementById("overlayMessage");
const startButton = document.getElementById("startButton");
const musicToggle = document.getElementById("musicToggle");
const soundToggle = document.getElementById("soundToggle");

// Game variables
let score = 0;
let coinsCollected = 0;
let highScore = Number(localStorage.getItem("neonDashBest")) || 0;
let gameRunning = false;
let gamePaused = false;
// Background music
const backgroundMusic = new Audio("assets/background-music.mp3");

backgroundMusic.loop = true;
backgroundMusic.volume = 0.25;
let musicEnabled = true;
let soundEnabled = true;

// =====================================
// NEON DASH SOUND ENGINE
// =====================================

let audioContext = null;

function playTone(frequency, duration, type = "sine", volume = 0.08) {

    if (!soundEnabled) return;
    if (!audioContext) {
        audioContext = new (
            window.AudioContext ||
            window.webkitAudioContext
        )();
    }

    if (audioContext.state === "suspended") {
        audioContext.resume();
    }

    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();

    oscillator.type = type;
    oscillator.frequency.setValueAtTime(
        frequency,
        audioContext.currentTime
    );

    gain.gain.setValueAtTime(
        volume,
        audioContext.currentTime
    );

    gain.gain.exponentialRampToValueAtTime(
        0.001,
        audioContext.currentTime + duration
    );

    oscillator.connect(gain);
    gain.connect(audioContext.destination);

    oscillator.start();
    oscillator.stop(audioContext.currentTime + duration);
}

function playJumpSound() {
    playTone(350, 0.12, "square", 0.04);
    setTimeout(() => {
        playTone(600, 0.15, "sine", 0.035);
    }, 60);
}

function playCoinSound() {
    playTone(880, 0.10, "sine", 0.06);

    setTimeout(() => {
        playTone(1320, 0.16, "sine", 0.05);
    }, 70);
}

function playCollisionSound() {

    playTone(220, 0.20, "sawtooth", 0.07);

    setTimeout(() => {
        playTone(110, 0.30, "square", 0.06);
    }, 100);
}


let animationId;
let frame = 0;
let speed = 5;

let obstacles = [];
let coins = [];
let particles = [];

let obstacleTimer = 0;
let nextObstacleIn = 160;
let coinTimer = 0;

const groundY = 340;

let cityOffset = 0;

let farCityOffset = 0;

const farBuildings = Array.from({ length: 18 }, (_, i) => ({
    x: i * 65,
    width: 45 + Math.random() * 30,
    height: 55 + Math.random() * 75
}));


const cityBuildings = Array.from({ length: 14 }, (_, i) => ({
    x: i * 85,
    width: 55 + Math.random() * 35,
    height: 80 + Math.random() * 120
}));


// Player
const player = {
    x: 100,
    y: groundY - 45,
    width: 35,
    height: 45,
    velocityY: 0,
    gravity: 0.7,
    jumpPower: -14,
    grounded: true
};

highScoreElement.textContent = highScore;


function drawMoon() {
    ctx.save();

    // Moon glow
    ctx.shadowColor = "#d946ef";
    ctx.shadowBlur = 35;

    // Moon
    const gradient = ctx.createRadialGradient(
        720, 85, 5,
        720, 85, 48
    );

    gradient.addColorStop(0, "#ffffff");
    gradient.addColorStop(0.5, "#e879f9");
    gradient.addColorStop(1, "#9333ea");

    ctx.fillStyle = gradient;

    ctx.beginPath();
    ctx.arc(720, 85, 42, 0, Math.PI * 2);
    ctx.fill();

    // Small moon craters
    ctx.shadowBlur = 0;
    ctx.fillStyle = "rgba(147, 51, 234, 0.35)";

    ctx.beginPath();
    ctx.arc(707, 75, 6, 0, Math.PI * 2);
    ctx.arc(733, 94, 8, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
}


function drawDistantCity() {

    if (gameRunning) {
        farCityOffset += speed * 0.12;
    }

    farBuildings.forEach((building, index) => {

        let x = (
            building.x - farCityOffset
        ) % (canvas.width + 100);

        if (x < -100) {
            x += canvas.width + 100;
        }

        const y = groundY - building.height;

        ctx.save();

        // Distant building silhouette
        ctx.fillStyle = "#11132e";
        ctx.fillRect(
            x,
            y,
            building.width,
            building.height
        );

        // Subtle purple outline
        ctx.strokeStyle = "#673ab7";
        ctx.globalAlpha = 0.45;
        ctx.lineWidth = 1;

        ctx.strokeRect(
            x,
            y,
            building.width,
            building.height
        );

        // Soft distant windows
        ctx.globalAlpha = 0.35;
        ctx.fillStyle = index % 2 === 0
            ? "#a855f7"
            : "#00e5ff";

        for (
            let wx = x + 9;
            wx < x + building.width - 5;
            wx += 16
        ) {
            for (
                let wy = y + 12;
                wy < groundY - 8;
                wy += 23
            ) {
                ctx.fillRect(wx, wy, 4, 6);
            }
        }

        ctx.restore();
    });
}

function drawCity() {

    // Move the city slowly while playing
    if (gameRunning) {
        cityOffset += speed * 0.35;
    }

    cityBuildings.forEach((building, index) => {

        let x = (
            building.x - cityOffset
        ) % (canvas.width + 100);

        if (x < -100) {
            x += canvas.width + 100;
        }

        const y = groundY - building.height;

        ctx.save();

        // Building body
        ctx.fillStyle = "#151538";
        ctx.fillRect(
            x,
            y,
            building.width,
            building.height
        );

        // Neon building outline
        ctx.strokeStyle = index % 2 === 0
            ? "#a855f7"
            : "#00e5ff";

        ctx.lineWidth = 1.5;
        ctx.shadowColor = ctx.strokeStyle;
        ctx.shadowBlur = 8;

        ctx.strokeRect(
            x,
            y,
            building.width,
            building.height
        );

        ctx.shadowBlur = 0;

        // Glowing windows
        for (let wx = x + 9; wx < x + building.width - 6; wx += 15) {

            for (
                let wy = y + 12;
                wy < groundY - 12;
                wy += 22
            ) {

                ctx.fillStyle = (
                    Math.floor(wx + wy) % 3 === 0
                ) ? "#ff4dff" : "#00e5ff";

                ctx.globalAlpha = 0.65;

                ctx.fillRect(wx, wy, 5, 8);
            }
        }

        ctx.restore();
    });
}


// =====================================
// BACKGROUND
// =====================================

function drawBackground() {

    // IMPORTANT: Clear the previous frame
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Dark background
    ctx.fillStyle = "#10102b";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Stars
    for (let i = 0; i < 35; i++) {
        const x = (i * 137) % canvas.width;
        const y = (i * 73) % 280;

        ctx.fillStyle = "#7777ff";
        ctx.fillRect(x, y, 2, 2);
    }
    // Neon moon
    drawMoon();

    // Far city - slow movement
    drawDistantCity();

    // Main city - faster movement
    drawCity();

    // Ground line
    ctx.save();

    ctx.strokeStyle = "#a855f7";
    ctx.lineWidth = 3;
    ctx.shadowColor = "#a855f7";
    ctx.shadowBlur = 12;

    ctx.beginPath();
    ctx.moveTo(0, groundY);
    ctx.lineTo(canvas.width, groundY);
    ctx.stroke();

    ctx.restore();
}


// =====================================
// PLAYER
// =====================================


function drawPlayer() {

    ctx.save();

    const x = player.x;
    const y = player.y;

    // Robot glow
    ctx.shadowColor = "#00e5ff";
    ctx.shadowBlur = 18;

    // Antenna
    ctx.strokeStyle = "#00e5ff";
    ctx.lineWidth = 3;

    ctx.beginPath();
    ctx.moveTo(x + 17, y + 5);
    ctx.lineTo(x + 17, y - 3);
    ctx.stroke();

    // Antenna light
    ctx.fillStyle = "#ff4dff";
    ctx.beginPath();
    ctx.arc(x + 17, y - 5, 4, 0, Math.PI * 2);
    ctx.fill();

    // Robot head
    ctx.fillStyle = "#00cfe8";
    ctx.beginPath();
    ctx.roundRect(x + 2, y + 2, 31, 24, 7);
    ctx.fill();

    // Dark face screen
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#10102b";
    ctx.beginPath();
    ctx.roundRect(x + 6, y + 7, 23, 13, 4);
    ctx.fill();

    // Robot eyes
    ctx.fillStyle = "#00ffff";

    ctx.beginPath();
    ctx.arc(x + 12, y + 13, 2.5, 0, Math.PI * 2);
    ctx.arc(x + 23, y + 13, 2.5, 0, Math.PI * 2);
    ctx.fill();

    // Robot body
    ctx.shadowColor = "#00e5ff";
    ctx.shadowBlur = 15;
    ctx.fillStyle = "#087f9b";

    ctx.beginPath();
    ctx.roundRect(x + 6, y + 27, 23, 13, 4);
    ctx.fill();

    // Chest light
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#ff4dff";
    ctx.fillRect(x + 15, y + 31, 5, 5);

    // Animated legs
    const legMovement = gameRunning
        ? Math.sin(frame * 0.35) * 3
        : 0;

    ctx.strokeStyle = "#00e5ff";
    ctx.lineWidth = 4;
    ctx.lineCap = "round";

    ctx.beginPath();

    ctx.moveTo(x + 11, y + 40);
    ctx.lineTo(x + 10 + legMovement, y + 45);

    ctx.moveTo(x + 24, y + 40);
    ctx.lineTo(x + 25 - legMovement, y + 45);

    ctx.stroke();

    ctx.restore();
}


function updatePlayer() {

    player.velocityY += player.gravity;
    player.y += player.velocityY;

    if (player.y + player.height >= groundY) {

        player.y = groundY - player.height;
        player.velocityY = 0;
        player.grounded = true;
    }
}

function jump() {

    if (gameRunning && player.grounded) {

        player.velocityY = -14;
        player.grounded = false;
        playJumpSound();
    }
}


// =====================================
// OBSTACLES
// =====================================


function createObstacle() {

    const type = Math.floor(Math.random() * 3);

    if (type === 0) {

        // Red ground spike
        const height = 35 + Math.random() * 25;

        obstacles.push({
            type: "spike",
            x: canvas.width,
            y: groundY - height,
            width: 32,
            height: height
        });

    } else if (type === 1) {

        // Horizontal laser barrier
        obstacles.push({
            type: "laser",
            x: canvas.width,
            y: groundY - 55,
            width: 55,
            height: 12
        });

    } else {

        // Floating energy orb
        obstacles.push({
            type: "orb",
            x: canvas.width,
            y: groundY - 105,
            width: 30,
            height: 30
        });
    }
}



function drawObstacles() {

    obstacles.forEach(obstacle => {

        ctx.save();

        if (obstacle.type === "spike") {

            // Red triangular spike
            ctx.beginPath();

            ctx.moveTo(obstacle.x, groundY);

            ctx.lineTo(
                obstacle.x + obstacle.width / 2,
                obstacle.y
            );

            ctx.lineTo(
                obstacle.x + obstacle.width,
                groundY
            );

            ctx.closePath();

            ctx.fillStyle = "#ff3864";
            ctx.shadowColor = "#ff1744";
            ctx.shadowBlur = 15;

            ctx.fill();

        } else if (obstacle.type === "laser") {

            // Glowing laser barrier
            ctx.fillStyle = "#ff1744";
            ctx.shadowColor = "#ff1744";
            ctx.shadowBlur = 20;

            ctx.fillRect(
                obstacle.x,
                obstacle.y,
                obstacle.width,
                obstacle.height
            );

            ctx.fillStyle = "#ffffff";
            ctx.shadowBlur = 5;

            ctx.fillRect(
                obstacle.x,
                obstacle.y + 4,
                obstacle.width,
                4
            );

        } else if (obstacle.type === "orb") {

            // Floating energy orb
            ctx.beginPath();

            ctx.arc(
                obstacle.x + 15,
                obstacle.y + 15,
                15,
                0,
                Math.PI * 2
            );

            ctx.fillStyle = "#c026ff";
            ctx.shadowColor = "#e879f9";
            ctx.shadowBlur = 22;

            ctx.fill();

            ctx.beginPath();

            ctx.arc(
                obstacle.x + 15,
                obstacle.y + 15,
                6,
                0,
                Math.PI * 2
            );

            ctx.fillStyle = "#ffffff";
            ctx.shadowBlur = 5;

            ctx.fill();
        }

        ctx.restore();

        obstacle.x -= speed;
    });

    obstacles = obstacles.filter(
        obstacle => obstacle.x + obstacle.width > 0
    );
}



// =====================================
// COINS
// =====================================

function createCoin() {

    coins.push({

        x: canvas.width,

        y: groundY - 90 - Math.random() * 90,

        radius: 10,

        collected: false
    });
}

function createCoinParticles(x, y) {

    for (let i = 0; i < 12; i++) {

        const angle = Math.random() * Math.PI * 2;
        const velocity = 1 + Math.random() * 3;

        particles.push({
            x: x,
            y: y,
            vx: Math.cos(angle) * velocity,
            vy: Math.sin(angle) * velocity,
            life: 30,
            size: 2 + Math.random() * 3
        });
    }
}

function drawParticles() {

    particles.forEach(particle => {

        particle.x += particle.vx;
        particle.y += particle.vy;

        particle.life--;

        ctx.save();

        ctx.globalAlpha = particle.life / 30;
        ctx.fillStyle = "#ffd700";
        ctx.shadowColor = "#ffd700";
        ctx.shadowBlur = 12;

        ctx.beginPath();

        ctx.arc(
            particle.x,
            particle.y,
            particle.size,
            0,
            Math.PI * 2
        );

        ctx.fill();

        ctx.restore();
    });

    particles = particles.filter(
        particle => particle.life > 0
    );
}


function drawCoins() {

    coins.forEach(coin => {

        // Move coin
        coin.x -= speed;

        ctx.save();

        // Golden circular coin
        ctx.beginPath();

        ctx.arc(
            coin.x,
            coin.y,
            coin.radius,
            0,
            Math.PI * 2
        );

        ctx.fillStyle = "#ffd700";
        ctx.shadowColor = "#ffd700";
        ctx.shadowBlur = 15;

        ctx.fill();

        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.restore();

        // Check coin collection
        const playerCenterX = player.x + player.width / 2;
        const playerCenterY = player.y + player.height / 2;

        const distance = Math.hypot(
            playerCenterX - coin.x,
            playerCenterY - coin.y
        );

        if (distance < 28 && !coin.collected) {
    coin.collected = true;

    createCoinParticles(coin.x, coin.y);

    coinsCollected++;

    playCoinSound();

    score += 10;
    scoreElement.textContent = score;

    document.getElementById("coinCount").textContent =
        coinsCollected;
}
    });

    // Remove collected and off-screen coins
    coins = coins.filter(
        coin => coin.x > -20 && !coin.collected
    );
}


// =====================================
// COLLISION DETECTION
// =====================================


function checkCollisions() {

    for (const obstacle of obstacles) {

        const playerLeft = player.x + 5;
        const playerRight = player.x + player.width - 5;
        const playerTop = player.y + 5;
        const playerBottom = player.y + player.height;

        let obstacleLeft;
        let obstacleRight;
        let obstacleTop;
        let obstacleBottom;

        if (obstacle.type === "spike") {

            obstacleLeft = obstacle.x + 5;
            obstacleRight = obstacle.x + obstacle.width - 5;
            obstacleTop = obstacle.y + 12;
            obstacleBottom = groundY;

        } else {

            obstacleLeft = obstacle.x;
            obstacleRight = obstacle.x + obstacle.width;
            obstacleTop = obstacle.y;
            obstacleBottom = obstacle.y + obstacle.height;
        }

        if (
            playerRight > obstacleLeft &&
            playerLeft < obstacleRight &&
            playerBottom > obstacleTop &&
            playerTop < obstacleBottom
        ) {
            endGame();
            playCollisionSound();
            return;
        }
    }
}



// =====================================
// MAIN GAME LOOP
// =====================================

function togglePause() {

    if (!gameRunning) return;

    gamePaused = !gamePaused;
    if (gamePaused) {
        backgroundMusic.pause();
    } else {
        backgroundMusic.play();
    }

    if (gamePaused) {
        overlayTitle.textContent = "PAUSED";
        overlayMessage.textContent = "Take a breath!";
        startButton.textContent = "RESUME GAME";
        overlay.style.display = "flex";
    } else {
        overlay.style.display = "none";
        updateGame();
    }
}

function updateGame() {

    if (!gameRunning || gamePaused) return;

    frame++;

    // ALWAYS clear the previous frame first
    drawBackground();

    // Obstacle timer
    obstacleTimer++;

    if (obstacleTimer >= nextObstacleIn) {

        createObstacle();

        obstacleTimer = 0;

        // Random spacing between obstacles
        nextObstacleIn = Math.floor(
            155 + Math.random() * 65
        );
    }

    // Coin timer
    coinTimer++;

    if (coinTimer >= 145) {

        createCoin();

        coinTimer = 0;
    }

    
    // Update and draw objects
    updatePlayer();

    drawObstacles();

    drawCoins();

    drawParticles();

    drawPlayer();


    // Check collisions
    checkCollisions();

    // Increase survival score
    if (frame % 10 === 0) {

        score++;

        scoreElement.textContent = score;
    }

    // Gradually increase speed
    speed = 5 + Math.floor(score / 100) * 0.4;

    // Continue animation
    if (gameRunning) {

        animationId = requestAnimationFrame(updateGame);
    }
}


// =====================================
// START GAME
// =====================================

function startGame() {

    cancelAnimationFrame(animationId);

    score = 0;
    coinsCollected = 0;
    document.getElementById("coinCount").textContent = 0;
    frame = 0;
    speed = 5;

    obstacleTimer = 0;
    nextObstacleIn = 160;
    coinTimer = 0;

    obstacles = [];
    coins = [];
    particles = [];

    player.y = groundY - player.height;
    player.velocityY = 0;
    player.grounded = true;

    scoreElement.textContent = score;

    gameRunning = true;
    startButton.blur();

    overlay.style.display = "none";

    drawBackground();
    drawPlayer();

    updateGame();
    gamePaused = false;
   if (musicEnabled) {
    backgroundMusic.currentTime = 0;
    backgroundMusic.play().catch(error => {
        console.log("Music could not play:", error);
    });
}
}


// =====================================
// GAME OVER
// =====================================

function endGame() {

    gameRunning = false;

    cancelAnimationFrame(animationId);

    if (score > highScore) {

        highScore = score;

        localStorage.setItem(
            "neonDashBest",
            highScore
        );

        highScoreElement.textContent = highScore;
    }

    overlayTitle.textContent = "GAME OVER!";

    overlayMessage.textContent =
        "Your Score: " + score;

    startButton.textContent = "PLAY AGAIN";

    overlay.style.display = "flex";
    gamePaused = false;
    backgroundMusic.pause();
    backgroundMusic.currentTime = 0;
}



// =====================================
// CONTROLS
// =====================================

startButton.addEventListener("click", function() {

    if (gamePaused) {

        gamePaused = false;
        overlay.style.display = "none";
        updateGame();

    } else {

        startGame();
    }
});

document.addEventListener("keydown", function(e) {

    if (e.code === "Space" || e.code === "ArrowUp") {

        e.preventDefault();

        if (!e.repeat && gameRunning) {
            jump();
        }
    }
});

canvas.addEventListener("pointerdown", function() {
    jump();
});

document.addEventListener("keydown", function(e) {

    if (e.code === "KeyP") {
        e.preventDefault();
        togglePause();
    }
});


// =====================================
// INITIAL SCREEN
// =====================================

drawBackground();
drawPlayer();

// MUSIC TOGGLE
musicToggle.addEventListener("click", function () {
    musicEnabled = !musicEnabled;

    if (musicEnabled) {
        musicToggle.textContent = "🔊 MUSIC ON";

        if (gameRunning && !gamePaused) {
            backgroundMusic.play();
        }
    } else {
        musicToggle.textContent = "🔇 MUSIC OFF";
        backgroundMusic.pause();
    }
});

// SOUND EFFECTS TOGGLE
soundToggle.addEventListener("click", function () {
    soundEnabled = !soundEnabled;

    if (soundEnabled) {
        soundToggle.textContent = "🔊 SOUND ON";
    } else {
        soundToggle.textContent = "🔇 SOUND OFF";
    }
});
