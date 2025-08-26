// Game logic for Ancient Chariot Racer

const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');
const menu = document.getElementById('menu');
const info = document.getElementById('info');
const controls = document.getElementById('controls');
const lapsDisplay = document.getElementById('laps');
const timeDisplay = document.getElementById('time');

let gameRunning = false;
let editorMode = false;
let track = []; // Array of wall segments: [{x1, y1, x2, y2}]
let waypoints = []; // For AI pathfollowing and lap checkpoint
let player = { x: 100, y: 300, angle: 0, speed: 0, laps: 0, checkpointIndex: 0, hasPassedCheckpoints: false };
let ais = [];
let aiCount = 1;
let startLine = { x1: 50, y1: 250, x2: 50, y2: 350 }; // Vertical start line
let gameTime = 0;
let lastTime = 0;

const MAX_SPEED = 5;
const ACCEL = 0.2;
const FRICTION = 0.05;
const TURN_SPEED = 0.05;
const LAP_GOAL = 7;

// Generate fixed donut-shaped track (outer and inner ovals)
function generateRandomTrack() {
    track = [];
    const centerX = canvas.width / 2;
    const centerY = canvas.height / 2;
    const outerWidth = 700; // Fixed outer width
    const outerHeight = 500; // Fixed outer height
    const innerWidth = 400; // Fixed inner width (donut hole)
    const innerHeight = 300; // Fixed inner height
    const segments = 36; // More segments for smoother circle-like donut

    // Outer oval
    for (let i = 0; i < segments; i++) {
        const angle1 = (i / segments) * Math.PI * 2;
        const angle2 = ((i + 1) / segments) * Math.PI * 2;
        const x1 = centerX + (outerWidth / 1.5) * Math.cos(angle1);
        const y1 = centerY + (outerHeight / 1.5) * Math.sin(angle1);
        const x2 = centerX + (outerWidth / 1.5) * Math.cos(angle2);
        const y2 = centerY + (outerHeight / 1.5) * Math.sin(angle2);
        track.push({x1, y1, x2, y2});
    }

    // Inner oval
    for (let i = 0; i < segments; i++) {
        const angle1 = (i / segments) * Math.PI * 2;
        const angle2 = ((i + 1) / segments) * Math.PI * 2;
        const x1 = centerX + (innerWidth / 3) * Math.cos(angle1);
        const y1 = centerY + (innerHeight / 3) * Math.sin(angle1);
        const x2 = centerX + (innerWidth / 3) * Math.cos(angle2);
        const y2 = centerY + (innerHeight / 3) * Math.sin(angle2);
        track.push({x1, y1, x2, y2});
    }

    // Waypoints in the middle of the donut lane
    waypoints = [
        {x: centerX, y: centerY - (outerHeight + innerHeight) / 4}, // Top middle
        {x: centerX + (outerWidth + innerWidth) / 4, y: centerY}, // Right middle
        {x: centerX, y: centerY + (outerHeight + innerHeight) / 4}, // Bottom middle
        {x: centerX - (outerWidth + innerWidth) / 4, y: centerY}  // Left middle
    ];

    // Adjust start line to fit left side
    startLine = { x1: centerX - outerWidth / 2 + 50, y1: centerY - 50, x2: centerX - outerWidth / 2 + 50, y2: centerY + 50 };
}

// Chariot drawing
function drawChariot(x, y, angle, color = 'blue') {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.fillStyle = color;
    ctx.fillRect(-10, -5, 20, 10); // Chariot body
    ctx.fillStyle = 'brown';
    ctx.fillRect(-15, -3, 5, 6); // Horses simplified
    ctx.restore();
}

// Collision detection (dist < 1 for looser collision)
function checkCollision(x, y) {
    for (let wall of track) {
        const dist = Math.abs((wall.y2 - wall.y1) * x - (wall.x2 - wall.x1) * y + wall.x2 * wall.y1 - wall.y2 * wall.x1) /
                     Math.sqrt((wall.y2 - wall.y1)**1.5 + (wall.x2 - wall.x1)**1.5);
        if (dist < 1) return true;
    }
    return false;
}

// Check checkpoint progress
function checkCheckpoint(entity) {
    const target = waypoints[entity.checkpointIndex];
    const dx = target.x - entity.x;
    const dy = target.y - entity.y;
    const dist = Math.sqrt(dx*dx + dy*dy);
    if (dist < 30) {
        entity.checkpointIndex = (entity.checkpointIndex + 1) % waypoints.length;
        if (entity.checkpointIndex === 0) {
            entity.hasPassedCheckpoints = true;
        }
    }
}

// Check lap completion
function checkLap(entity) {
    if (entity.x < startLine.x1 && entity.prevX >= startLine.x1 &&
        entity.y > startLine.y1 && entity.y < startLine.y2 &&
        entity.hasPassedCheckpoints) {
        entity.laps++;
        entity.hasPassedCheckpoints = false;
        entity.checkpointIndex = 0;
        if (entity.laps >= LAP_GOAL) return true;
    }
    entity.prevX = entity.x;
    return false;
}

// AI logic
function updateAI(ai, dt) {
    const target = waypoints[ai.targetIndex];
    const dx = target.x - ai.x;
    const dy = target.y - ai.y;
    const dist = Math.sqrt(dx*dx + dy*dy);
    ai.angle = Math.atan2(dy, dx);
    ai.speed = Math.min(MAX_SPEED * (0.8 + Math.random()*0.4), ai.speed + ACCEL);

    ai.x += Math.cos(ai.angle) * ai.speed * dt;
    ai.y += Math.sin(ai.angle) * ai.speed * dt;

    checkCheckpoint(ai);

    if (dist < 20) {
        ai.targetIndex = (ai.targetIndex + 1) % waypoints.length;
    }

    if (checkCollision(ai.x, ai.y)) {
        ai.speed *= 0.1; // Strong slowdown
    }
}

// Player update
function updatePlayer(dt) {
    if (keys['ArrowUp']) player.speed = Math.min(MAX_SPEED, player.speed + ACCEL);
    if (keys['ArrowDown']) player.speed = Math.max(0, player.speed - ACCEL * 2);
    if (keys['ArrowLeft']) player.angle -= TURN_SPEED;
    if (keys['ArrowRight']) player.angle += TURN_SPEED;

    player.speed = Math.max(0, player.speed - FRICTION);
    player.x += Math.cos(player.angle) * player.speed * dt;
    player.y += Math.sin(player.angle) * player.speed * dt;

    checkCheckpoint(player);

    if (checkCollision(player.x, player.y)) {
        player.speed *= 0.1; // Strong slowdown
    }
}

// Game loop
function gameLoop(timestamp) {
    if (!gameRunning) return;
    if (!lastTime) lastTime = timestamp;
    const dt = (timestamp - lastTime) / 1000;
    lastTime = timestamp;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Draw track
    ctx.strokeStyle = 'black';
    for (let wall of track) {
        ctx.beginPath();
        ctx.moveTo(wall.x1, wall.y1);
        ctx.lineTo(wall.x2, wall.y2);
        ctx.stroke();
    }

    // Draw start line
    ctx.strokeStyle = 'red';
    ctx.beginPath();
    ctx.moveTo(startLine.x1, startLine.y1);
    ctx.lineTo(startLine.x2, startLine.y2);
    ctx.stroke();

    // Update and draw player
    updatePlayer(dt * 60);
    drawChariot(player.x, player.y, player.angle);

    // Update and draw AIs
    ais.forEach((ai, i) => {
        updateAI(ai, dt * 60);
        drawChariot(ai.x, ai.y, ai.angle, ['green', 'red', 'purple'][i]);
        if (checkLap(ai)) {
            endGame(`AI ${i+1} wins!`);
        }
    });

    // Check player lap
    if (checkLap(player)) {
        endGame('You win! Emperor\'s praise!');
    }

    // Update info
    gameTime += dt;
    lapsDisplay.textContent = `Laps: ${player.laps}/${LAP_GOAL}`;
    timeDisplay.textContent = `Time: ${Math.floor(gameTime)}s`;

    requestAnimationFrame(gameLoop);
}

// End game
function endGame(message) {
    gameRunning = false;
    alert(message);
    menu.style.display = 'block';
    info.style.display = 'none';
    controls.style.display = 'none';
}

// Key handling
const keys = {};
window.addEventListener('keydown', e => keys[e.key] = true);
window.addEventListener('keyup', e => keys[e.key] = false);

// Start race
document.getElementById('startRace').addEventListener('click', () => {
    aiCount = parseInt(document.getElementById('aiCount').value);
    initGame();
});

function initGame() {
    generateRandomTrack(); // Generate fixed donut track
    player = { x: startLine.x1 + 50, y: 300, angle: 0, speed: 0, laps: 0, prevX: startLine.x1 + 50, checkpointIndex: 0, hasPassedCheckpoints: false };
    ais = [];
    for (let i = 0; i < aiCount; i++) {
        ais.push({ x: startLine.x1 + 50 + i*20, y: 320 + i*10, angle: 0, speed: 0, laps: 0, prevX: startLine.x1 + 50, targetIndex: 0, checkpointIndex: 0, hasPassedCheckpoints: false });
    }
    gameTime = 0;
    lastTime = 0;
    menu.style.display = 'none';
    info.style.display = 'block';
    controls.style.display = 'block';
    gameRunning = true;
    requestAnimationFrame(gameLoop);
}

// Init with donut track
generateRandomTrack();
document.getElementById('editTrack').addEventListener('click', () => enterEditorMode());
document.getElementById('saveTrack').addEventListener('click', saveTrack);
document.getElementById('loadTrack').addEventListener('click', loadTrack);