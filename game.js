const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const startScreen = document.getElementById('start-screen');
const gameOverScreen = document.getElementById('game-over-screen');
const scoreEl = document.getElementById('current-score');
const totalBankEl = document.getElementById('total-bank');
const shieldStat = document.getElementById('shield-stat');

// Persistent Storage
let totalPoints = parseInt(localStorage.getItem('neonDashTotal')) || 0;
totalBankEl.innerText = totalPoints;

// Game Loop State
let gameActive = false;
let score = 0;
let animationId;

// Shop / Power-up State
let activeUpgrades = {
    shrink: false,
    agility: false,
    shield: false
};

// Player Object
const player = {
    x: 0,
    y: 0,
    radius: 12,
    color: '#00f2ff',
    targetX: 0,
    speed: 0.15, 
    trail: []
};

let enemies = [];
let particles = [];
let enemySpawnTimer = 0;
let difficultyMultiplier = 1;

// Handle Screen Scaling
function resize() {
    const container = document.getElementById('game-container');
    canvas.width = container.clientWidth;
    canvas.height = container.clientHeight;
    player.x = canvas.width / 2;
    player.y = canvas.height - 80;
    player.targetX = player.x;
}

window.addEventListener('resize', resize);
resize();

// Input Tracking
function updateInput(x) {
    const rect = canvas.getBoundingClientRect();
    player.targetX = x - rect.left;
}
window.addEventListener('mousemove', (e) => updateInput(e.clientX));
window.addEventListener('touchmove', (e) => {
    updateInput(e.touches[0].clientX);
    e.preventDefault();
}, { passive: false });

// Entity Creation
function createEnemy() {
    const size = Math.random() * 25 + 15;
    enemies.push({
        x: Math.random() * (canvas.width - size) + size / 2,
        y: -50,
        width: size,
        height: size * 1.4,
        speed: (Math.random() * 4 + 3) * difficultyMultiplier,
        color: Math.random() > 0.5 ? '#ff00ea' : '#bc13fe'
    });
}

function createExplosion(x, y, color) {
    for (let i = 0; i < 20; i++) {
        particles.push({
            x, y,
            vx: (Math.random() - 0.5) * 12,
            vy: (Math.random() - 0.5) * 12,
            radius: Math.random() * 4,
            color,
            alpha: 1
        });
    }
}

// Logic Tick
function update() {
    if (!gameActive) return;

    difficultyMultiplier = 1 + (score / 750); 

    // Smooth follow logic
    player.x += (player.targetX - player.x) * player.speed;
    player.x = Math.max(player.radius, Math.min(canvas.width - player.radius, player.x));

    player.trail.push({ x: player.x, y: player.y });
    if (player.trail.length > 8) player.trail.shift();

    enemySpawnTimer++;
    if (enemySpawnTimer > Math.max(8, 35 - (score / 80))) {
        createEnemy();
        enemySpawnTimer = 0;
    }

    for (let i = enemies.length - 1; i >= 0; i--) {
        const e = enemies[i];
        e.y += e.speed;

        // Collision Check
        const closestX = Math.max(e.x - e.width / 2, Math.min(player.x, e.x + e.width / 2));
        const closestY = Math.max(e.y - e.height / 2, Math.min(player.y, e.y + e.height / 2));
        const dx = player.x - closestX;
        const dy = player.y - closestY;
        const distance = Math.sqrt(dx*dx + dy*dy);

        if (distance < player.radius) {
            if (activeUpgrades.shield) {
                activeUpgrades.shield = false;
                shieldStat.classList.add('hidden');
                createExplosion(e.x, e.y, '#39ff14');
                enemies.splice(i, 1);
                continue;
            } else {
                endGame();
                return;
            }
        }

        if (e.y > canvas.height + 50) {
            enemies.splice(i, 1);
            score += 10;
            scoreEl.innerText = score;
        }
    }

    for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx; p.y += p.vy; p.alpha -= 0.03;
        if (p.alpha <= 0) particles.splice(i, 1);
    }
}

// Render Tick
function draw() {
    ctx.fillStyle = 'rgba(10, 10, 12, 0.25)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    particles.forEach(p => {
        ctx.globalAlpha = p.alpha;
        ctx.fillStyle = p.color;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2); ctx.fill();
    });
    ctx.globalAlpha = 1.0;

    if (activeUpgrades.shield) {
        ctx.strokeStyle = '#39ff14';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(player.x, player.y, player.radius + 5, 0, Math.PI * 2);
        ctx.stroke();
    }

    player.trail.forEach((t, index) => {
        ctx.fillStyle = `rgba(0, 242, 255, ${index / 20})`;
        ctx.beginPath(); ctx.arc(t.x, t.y, player.radius, 0, Math.PI * 2); ctx.fill();
    });

    ctx.shadowBlur = 15; ctx.shadowColor = player.color;
    ctx.fillStyle = player.color;
    ctx.beginPath(); ctx.arc(player.x, player.y, player.radius, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;

    enemies.forEach(e => {
        ctx.fillStyle = e.color;
        ctx.beginPath();
        ctx.roundRect(e.x - e.width / 2, e.y - e.height / 2, e.width, e.height, 4);
        ctx.fill();
    });

    if (gameActive) {
        animationId = requestAnimationFrame(draw);
        update();
    }
}

function startGame() {
    player.radius = activeUpgrades.shrink ? 8 : 12;
    player.speed = activeUpgrades.agility ? 0.3 : 0.15;
    if (activeUpgrades.shield) shieldStat.classList.remove('hidden');
    
    gameActive = true;
    score = 0;
    enemies = [];
    particles = [];
    scoreEl.innerText = '0';
    startScreen.classList.add('hidden');
    gameOverScreen.classList.add('hidden');
    draw();
}

function endGame() {
    gameActive = false;
    cancelAnimationFrame(animationId);
    createExplosion(player.x, player.y, player.color);
    
    totalPoints += score;
    localStorage.setItem('neonDashTotal', totalPoints);
    totalBankEl.innerText = totalPoints;
    
    document.getElementById('final-score-text').innerText = `Score: ${score}`;
    updateShopButtons();
    gameOverScreen.classList.remove('hidden');
    
    activeUpgrades = { shrink: false, agility: false, shield: false };
}

function updateShopButtons() {
    document.querySelectorAll('.buy-btn').forEach(btn => {
        const cost = parseInt(btn.dataset.cost);
        const item = btn.dataset.item;
        btn.disabled = totalPoints < cost || activeUpgrades[item];
        btn.innerText = activeUpgrades[item] ? 'Ready' : 'Buy';
    });
}

document.querySelectorAll('.buy-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        const cost = parseInt(btn.dataset.cost);
        const item = btn.dataset.item;
        if (totalPoints >= cost && !activeUpgrades[item]) {
            totalPoints -= cost;
            localStorage.setItem('neonDashTotal', totalPoints);
            totalBankEl.innerText = totalPoints;
            activeUpgrades[item] = true;
            updateShopButtons();
        }
    });
});

document.getElementById('start-btn').addEventListener('click', startGame);
document.getElementById('restart-btn').addEventListener('click', startGame);

// Initialize Canvas
ctx.fillStyle = '#0a0a0c';
ctx.fillRect(0, 0, canvas.width, canvas.height);
