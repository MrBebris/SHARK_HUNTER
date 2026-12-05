const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

function resizeCanvas() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

// Виды акул с уникальными параметрами
const SHARK_TYPES = [
    {
        id: 'reef',
        name: 'РИФОВАЯ АКУЛА',
        perk: 'Баланс скорости и здоровья',
        price: 0,
        baseHp: 100,
        baseSpeed: 4.8,
        scale: 1.0,
        bodyColor: '#475569',
        bellyColor: '#cbd5e1'
    },
    {
        id: 'mako',
        name: 'АКУЛА МАКО',
        perk: 'Скорость +30%, быстрый рывок',
        price: 500,
        baseHp: 90,
        baseSpeed: 6.2,
        scale: 0.95,
        bodyColor: '#0284c7',
        bellyColor: '#e0f2fe'
    },
    {
        id: 'megalodon',
        name: 'МЕГАЛОДОН',
        perk: 'Здоровье +60%, широкая пасть',
        price: 1500,
        baseHp: 160,
        baseSpeed: 4.5,
        scale: 1.35,
        bodyColor: '#1e293b',
        bellyColor: '#94a3b8'
    }
];

let saveData = JSON.parse(localStorage.getItem('hungrySharkProSave')) || {
    coins: 0,
    highScore: 0,
    hpLvl: 1,
    speedLvl: 1,
    magnetLvl: 1,
    unlockedSharks: ['reef'],
    selectedShark: 'reef'
};

function saveProgress() {
    localStorage.setItem('hungrySharkProSave', JSON.stringify(saveData));
}

// Звуковой движок
const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
function playTone(freq, type = 'sine', dur = 0.1, vol = 0.08) {
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
    gain.gain.setValueAtTime(vol, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + dur);
}

// Отрисовка выбора акул и магазина в меню
function updateMenuUI() {
    document.getElementById('menu-highscore').textContent = Math.floor(saveData.highScore);
    document.getElementById('menu-bank').textContent = Math.floor(saveData.coins);

    const sharksGrid = document.getElementById('sharks-grid');
    sharksGrid.innerHTML = '';

    SHARK_TYPES.forEach(s => {
        const isUnlocked = saveData.unlockedSharks.includes(s.id);
        const isSelected = saveData.selectedShark === s.id;

        const card = document.createElement('div');
        card.className = `shark-select-card ${isSelected ? 'selected' : ''}`;
        
        let statusText = isSelected ? 'ВЫБРАНА' : 'ВЫБРАТЬ';
        if (!isUnlocked) statusText = `КУПИТЬ (${s.price})`;

        card.innerHTML = `
            <div class="shark-title">${s.name}</div>
            <div class="shark-perk">${s.perk}</div>
            <div class="shark-status ${!isUnlocked ? 'buy' : ''}">${statusText}</div>
        `;

        card.addEventListener('click', () => {
            if (isUnlocked) {
                saveData.selectedShark = s.id;
                playTone(480, 'sine', 0.08);
            } else if (saveData.coins >= s.price) {
                saveData.coins -= s.price;
                saveData.unlockedSharks.push(s.id);
                saveData.selectedShark = s.id;
                playTone(620, 'triangle', 0.2);
            }
            saveProgress();
            updateMenuUI();
        });

        sharksGrid.appendChild(card);
    });

    const hpCost = 100 * saveData.hpLvl;
    const speedCost = 100 * saveData.speedLvl;
    const magCost = 150 * saveData.magnetLvl;

    document.getElementById('lvl-hp').textContent = saveData.hpLvl;
    document.getElementById('cost-hp').textContent = hpCost;
    document.querySelector('#upg-hp .upg-btn').disabled = saveData.coins < hpCost;

    document.getElementById('lvl-speed').textContent = saveData.speedLvl;
    document.getElementById('cost-speed').textContent = speedCost;
    document.querySelector('#upg-speed .upg-btn').disabled = saveData.coins < speedCost;

    document.getElementById('lvl-magnet').textContent = saveData.magnetLvl;
    document.getElementById('cost-magnet').textContent = magCost;
    document.querySelector('#upg-magnet .upg-btn').disabled = saveData.coins < magCost;
}

document.querySelector('#upg-hp .upg-btn').addEventListener('click', () => {
    const cost = 100 * saveData.hpLvl;
    if (saveData.coins >= cost) {
        saveData.coins -= cost;
        saveData.hpLvl++;
        playTone(550, 'triangle', 0.15);
        saveProgress();
        updateMenuUI();
    }
});

document.querySelector('#upg-speed .upg-btn').addEventListener('click', () => {
    const cost = 100 * saveData.speedLvl;
    if (saveData.coins >= cost) {
        saveData.coins -= cost;
        saveData.speedLvl++;
        playTone(550, 'triangle', 0.15);
        saveProgress();
        updateMenuUI();
    }
});

document.querySelector('#upg-magnet .upg-btn').addEventListener('click', () => {
    const cost = 150 * saveData.magnetLvl;
    if (saveData.coins >= cost) {
        saveData.coins -= cost;
        saveData.magnetLvl++;
        playTone(550, 'triangle', 0.15);
        saveProgress();
        updateMenuUI();
    }
});let isPlaying = false;
let isPaused = false;
let score = 0;
let runCoins = 0;
let eatenCount = 0;
let combo = 1;
let comboTimer = 0;
let goldRush = 0;
let isGoldRushActive = false;
let nextBossScore = 1500;

const mouse = { x: canvas.width / 2, y: canvas.height / 2, isDown: false };
window.addEventListener('pointermove', e => { mouse.x = e.clientX; mouse.y = e.clientY; });
window.addEventListener('pointerdown', () => { mouse.isDown = true; });
window.addEventListener('pointerup', () => { mouse.isDown = false; });
window.addEventListener('keydown', e => { if (e.code === 'Space') mouse.isDown = true; });
window.addEventListener('keyup', e => { if (e.code === 'Space') mouse.isDown = false; });

const shark = {
    x: canvas.width / 2,
    y: canvas.height / 2,
    angle: 0,
    radius: 26,
    hp: 100,
    maxHp: 100,
    boost: 100,
    config: SHARK_TYPES[0]
};

let fishes = [];
let hazards = [];
let boss = null;
let bossBombs = [];
let particles = [];
let floatingTexts = [];

// Декорации фона (водоросли и пузырьки)
const seaweeds = Array.from({ length: 18 }, (_, i) => ({
    x: (canvas.width / 17) * i,
    height: 60 + Math.random() * 80,
    offset: Math.random() * Math.PI * 2
}));

const bgBubbles = Array.from({ length: 30 }, () => ({
    x: Math.random() * canvas.width,
    y: Math.random() * canvas.height,
    r: Math.random() * 3.5 + 1,
    speed: Math.random() * 1.2 + 0.4
}));

function startGame() {
    document.getElementById('menu-overlay').classList.remove('active');
    document.getElementById('gameover-overlay').classList.remove('active');
    document.getElementById('pause-overlay').classList.remove('active');
    document.getElementById('boss-hud').classList.remove('active');

    shark.config = SHARK_TYPES.find(s => s.id === saveData.selectedShark) || SHARK_TYPES[0];
    shark.x = canvas.width / 2;
    shark.y = canvas.height / 2;
    shark.radius = 26 * shark.config.scale;
    shark.maxHp = shark.config.baseHp * (1 + (saveData.hpLvl - 1) * 0.25);
    shark.hp = shark.maxHp;
    shark.boost = 100;

    score = 0;
    runCoins = 0;
    eatenCount = 0;
    combo = 1;
    goldRush = 0;
    isGoldRushActive = false;
    nextBossScore = 1500;

    fishes = [];
    hazards = [];
    boss = null;
    bossBombs = [];
    particles = [];
    floatingTexts = [];

    isPaused = false;
    isPlaying = true;
}

function endGame(reason) {
    isPlaying = false;
    saveData.coins += runCoins;
    if (score > saveData.highScore) saveData.highScore = score;
    saveProgress();

    document.getElementById('boss-hud').classList.remove('active');
    document.getElementById('death-reason').textContent = reason;
    document.getElementById('end-score').textContent = Math.floor(score);
    document.getElementById('end-coins').textContent = Math.floor(runCoins);
    document.getElementById('end-eaten').textContent = eatenCount;
    document.getElementById('gameover-overlay').classList.add('active');
}

document.getElementById('start-btn').addEventListener('click', startGame);
document.getElementById('restart-btn').addEventListener('click', () => {
    document.getElementById('gameover-overlay').classList.remove('active');
    updateMenuUI();
    document.getElementById('menu-overlay').classList.add('active');
});

document.getElementById('pause-btn').addEventListener('click', () => {
    if (!isPlaying) return;
    isPaused = true;
    document.getElementById('pause-overlay').classList.add('active');
});

document.getElementById('resume-btn').addEventListener('click', () => {
    isPaused = false;
    document.getElementById('pause-overlay').classList.remove('active');
});

document.getElementById('quit-btn').addEventListener('click', () => {
    isPaused = false;
    isPlaying = false;
    document.getElementById('pause-overlay').classList.remove('active');
    updateMenuUI();
    document.getElementById('menu-overlay').classList.add('active');
});

function addFloatingText(x, y, text, color) {
    floatingTexts.push({ x, y, text, color, alpha: 1 });
}

function spawnParticles(x, y, color, count = 8) {
    for (let i = 0; i < count; i++) {
        particles.push({
            x, y,
            vx: (Math.random() - 0.5) * 7,
            vy: (Math.random() - 0.5) * 7,
            r: Math.random() * 4 + 1.5,
            color,
            alpha: 1
        });
    }
}

// Рисование детализированной акулы
function drawShark() {
    ctx.save();
    ctx.translate(shark.x, shark.y);
    ctx.rotate(shark.angle);
    if (Math.abs(shark.angle) > Math.PI / 2) ctx.scale(1, -1);
    ctx.scale(shark.config.scale, shark.config.scale);

    const bodyCol = isGoldRushActive ? '#facc15' : shark.config.bodyColor;
    const bellyCol = isGoldRushActive ? '#fef08a' : shark.config.bellyColor;

    // Хвостовой плавник
    const tailWag = Math.sin(Date.now() * 0.018) * 7;
    ctx.fillStyle = bodyCol;
    ctx.beginPath();
    ctx.moveTo(-30, 0);
    ctx.lineTo(-54, -18 + tailWag);
    ctx.lineTo(-46, 0);
    ctx.lineTo(-54, 18 + tailWag);
    ctx.closePath();
    ctx.fill();

    // Спинной плавник
    ctx.beginPath();
    ctx.moveTo(-4, -14);
    ctx.lineTo(-18, -32);
    ctx.lineTo(8, -14);
    ctx.closePath();
    ctx.fill();

    // Основной корпус
    ctx.beginPath();
    ctx.ellipse(0, 0, 38, 16, 0, 0, Math.PI * 2);
    ctx.fill();

    // Светлое брюхо
    ctx.fillStyle = bellyCol;
    ctx.beginPath();
    ctx.ellipse(3, 6, 29, 8, 0, 0, Math.PI);
    ctx.fill();

    // Жабры
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.5)';
    ctx.lineWidth = 2;
    for (let g = 0; g < 3; g++) {
        ctx.beginPath();
        ctx.moveTo(4 - g * 5, -4);
        ctx.lineTo(2 - g * 5, 5);
        ctx.stroke();
    }

    // Глаз
    ctx.fillStyle = isGoldRushActive ? '#ef4444' : '#ffffff';
    ctx.beginPath();
    ctx.arc(22, -5, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#020617';
    ctx.beginPath();
    ctx.arc(23, -5, 2, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
}function spawnEntities() {
    if (fishes.length < 20) {
        const fromLeft = Math.random() > 0.5;
        const types = [
            { color: '#38bdf8', fin: '#0284c7', size: 11, speed: 2.3, hp: 7, pts: 10, coins: 2 },
            { color: '#f472b6', fin: '#db2777', size: 14, speed: 3.1, hp: 12, pts: 25, coins: 5 },
            { color: '#fbbf24', fin: '#d97706', size: 17, speed: 4.3, hp: 20, pts: 50, coins: 12 }
        ];
        const t = types[Math.floor(Math.random() * types.length)];
        fishes.push({
            x: fromLeft ? -30 : canvas.width + 30,
            y: Math.random() * (canvas.height - 140) + 60,
            vx: (fromLeft ? 1 : -1) * (t.speed + Math.random()),
            ...t
        });
    }

    if (hazards.length < 6 && Math.random() < 0.025) {
        const isMine = Math.random() > 0.45;
        hazards.push({
            x: Math.random() * (canvas.width - 80) + 40,
            y: isMine ? -30 : canvas.height + 30,
            vy: isMine ? 1.3 : -1.6,
            radius: isMine ? 19 : 15,
            isMine: isMine,
            dmg: isMine ? 35 : 20
        });
    }

    // Появление босса каждые 1500 очков
    if (!boss && score >= nextBossScore) {
        boss = {
            x: canvas.width + 120,
            y: 140,
            vx: -2.2,
            hp: 100,
            maxHp: 100,
            bombTimer: 90,
            invuln: 0
        };
        document.getElementById('boss-hud').classList.add('active');
        addFloatingText(canvas.width / 2, 180, 'БАТИСКАФ ПРИБЛИЖАЕТСЯ!', '#f87171');
    }
}

function updateAndDrawBoss() {
    if (!boss) return;

    boss.x += boss.vx;
    if (boss.x < 140) boss.vx = Math.abs(boss.vx);
    if (boss.x > canvas.width - 140) boss.vx = -Math.abs(boss.vx);
    if (boss.invuln > 0) boss.invuln--;

    // Сброс глубинных бомб
    boss.bombTimer--;
    if (boss.bombTimer <= 0) {
        boss.bombTimer = 110;
        bossBombs.push({ x: boss.x, y: boss.y + 30, vy: 3.2, radius: 12 });
    }

    // Столкновение акулы с батискафом
    const dist = Math.hypot(shark.x - boss.x, shark.y - boss.y);
    if (dist < shark.radius + 45 && boss.invuln === 0) {
        const isBoosting = mouse.isDown && shark.boost > 2;
        if (isGoldRushActive || isBoosting) {
            const dmg = isGoldRushActive ? 50 : 25;
            boss.hp -= dmg;
            boss.invuln = 30;
            playTone(300, 'square', 0.2);
            spawnParticles(boss.x, boss.y, '#facc15', 14);
            addFloatingText(boss.x, boss.y - 30, `УДАР -${dmg}%`, '#facc15');

            if (boss.hp <= 0) {
                runCoins += 150;
                score += 500;
                spawnParticles(boss.x, boss.y, '#ef4444', 35);
                addFloatingText(boss.x, boss.y, 'БАТИСКАФ УНИЧТОЖЕН! +150 МОНЕТ', '#facc15');
                boss = null;
                nextBossScore += 2000;
                document.getElementById('boss-hud').classList.remove('active');
                return;
            }
        } else {
            shark.hp -= 20;
            boss.invuln = 40;
            addFloatingText(shark.x, shark.y - 20, 'НУЖЕН РЫВОК ДЛЯ АТАКИ!', '#f87171');
            if (shark.hp <= 0) endGame('Акула разбилась о броню батискафа');
        }
    }

    // Отрисовка батискафа
    ctx.save();
    ctx.translate(boss.x, boss.y);
    ctx.fillStyle = '#eab308';
    ctx.beginPath();
    ctx.ellipse(0, 0, 55, 28, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 4;
    ctx.stroke();

    // Иллюминатор
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(boss.vx > 0 ? 22 : -22, 0, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    document.getElementById('boss-bar').style.width = `${(boss.hp / boss.maxHp) * 100}%`;
}

function gameLoop() {
    // Океанский фон и солнечные лучи
    const bgGrad = ctx.createLinearGradient(0, 0, 0, canvas.height);
    bgGrad.addColorStop(0, '#0369a1');
    bgGrad.addColorStop(0.55, '#0c4a6e');
    bgGrad.addColorStop(1, '#020617');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Лучи света сверху
    ctx.fillStyle = 'rgba(255, 255, 255, 0.03)';
    for (let r = 0; r < 4; r++) {
        ctx.beginPath();
        ctx.moveTo(150 + r * 280, 0);
        ctx.lineTo(260 + r * 280, 0);
        ctx.lineTo(420 + r * 280, canvas.height);
        ctx.lineTo(120 + r * 280, canvas.height);
        ctx.fill();
    }

    // Водоросли на дне
    ctx.strokeStyle = '#065f46';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    seaweeds.forEach(sw => {
        const sway = Math.sin(Date.now() * 0.003 + sw.offset) * 12;
        ctx.beginPath();
        ctx.moveTo(sw.x, canvas.height);
        ctx.quadraticCurveTo(sw.x + sway, canvas.height - sw.height / 2, sw.x + sway * 1.5, canvas.height - sw.height);
        ctx.stroke();
    });

    // Пузырьки
    ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
    bgBubbles.forEach(b => {
        b.y -= b.speed;
        if (b.y < 0) { b.y = canvas.height; b.x = Math.random() * canvas.width; }
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.fill();
    });

    if (isPlaying && !isPaused) {
        const dx = mouse.x - shark.x;
        const dy = mouse.y - shark.y;
        const dist = Math.hypot(dx, dy);
        shark.angle = Math.atan2(dy, dx);

        const baseSpeed = shark.config.baseSpeed * (1 + (saveData.speedLvl - 1) * 0.12);
        const isBoosting = mouse.isDown && shark.boost > 2;
        const currentSpeed = isBoosting ? baseSpeed * 1.85 : baseSpeed;

        if (isBoosting) {
            shark.boost = Math.max(0, shark.boost - 0.75);
            if (Math.random() < 0.45) spawnParticles(shark.x, shark.y, '#38bdf8', 1);
        } else {
            shark.boost = Math.min(100, shark.boost + 0.35);
        }

        if (dist > 5) {
            shark.x += Math.cos(shark.angle) * Math.min(dist, currentSpeed);
            shark.y += Math.sin(shark.angle) * Math.min(dist, currentSpeed);
        }

        shark.hp -= isGoldRushActive ? 0.02 : 0.07;
        if (shark.hp <= 0) endGame('Акула погибла от голода');

        if (comboTimer > 0) {
            comboTimer--;
            if (comboTimer === 0) combo = 1;
        }
        if (isGoldRushActive) {
            goldRush -= 0.25;
            if (goldRush <= 0) { goldRush = 0; isGoldRushActive = false; }
        }

        spawnEntities();

        // Рыбки
        const magnetRange = 65 + (saveData.magnetLvl - 1) * 40;
        for (let i = fishes.length - 1; i >= 0; i--) {
            const f = fishes[i];
            f.x += f.vx;

            const fDist = Math.hypot(shark.x - f.x, shark.y - f.y);
            if (fDist < magnetRange) {
                f.x += (shark.x - f.x) * 0.09;
                f.y += (shark.y - f.y) * 0.09;
            }

            if (fDist < shark.radius + f.size) {
                const mult = isGoldRushActive ? 3 : 1;
                const earnedPts = f.pts * combo * mult;
                const earnedCoins = f.coins * mult;

                score += earnedPts;
                runCoins += earnedCoins;
                eatenCount++;
                shark.hp = Math.min(shark.maxHp, shark.hp + f.hp);
                combo = Math.min(8, combo + 1);
                comboTimer = 140;

                if (!isGoldRushActive) {
                    goldRush = Math.min(100, goldRush + 6);
                    if (goldRush >= 100) {
                        isGoldRushActive = true;
                        hazards = [];
                        playTone(750, 'triangle', 0.3);
                        addFloatingText(shark.x, shark.y - 45, 'ЗОЛОТАЯ ЛИХОРАДКА!', '#facc15');
                    }
                }

                playTone(420 + combo * 30, 'sine', 0.07);
                spawnParticles(f.x, f.y, isGoldRushActive ? '#facc15' : f.color, 6);
                addFloatingText(f.x, f.y, `+${earnedCoins}`, '#facc15');
                fishes.splice(i, 1);continue;
            }

            if (f.x < -60 || f.x > canvas.width + 60) { fishes.splice(i, 1); continue; }

            // Отрисовка рыбки с хвостом
            ctx.save();
            ctx.translate(f.x, f.y);
            if (f.vx < 0) ctx.scale(-1, 1);
            ctx.fillStyle = isGoldRushActive ? '#facc15' : f.color;
            ctx.beginPath();
            ctx.ellipse(0, 0, f.size, f.size * 0.55, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.beginPath();
            ctx.moveTo(-f.size + 2, 0);
            ctx.lineTo(-f.size - 7, -6);
            ctx.lineTo(-f.size - 7, 6);
            ctx.fill();
            ctx.restore();
        }

        // Мины и медузы
        for (let i = hazards.length - 1; i >= 0; i--) {
            const h = hazards[i];
            h.y += h.vy;
            const hDist = Math.hypot(shark.x - h.x, shark.y - h.y);

            if (hDist < shark.radius + h.radius) {
                if (isGoldRushActive) {
                    runCoins += 20;
                    spawnParticles(h.x, h.y, '#facc15', 12);
                    addFloatingText(h.x, h.y, '+20', '#facc15');
                } else {
                    shark.hp -= h.dmg;
                    combo = 1;
                    playTone(140, 'sawtooth', 0.25);
                    spawnParticles(h.x, h.y, '#ef4444', 15);
                    addFloatingText(h.x, h.y, `-${h.dmg}`, '#ef4444');
                    if (shark.hp <= 0) endGame(h.isMine ? 'Подрыв на морской мине' : 'Укус ядовитой медузы');
                }
                hazards.splice(i, 1);
                continue;
            }

            if (h.y < -50 || h.y > canvas.height + 50) { hazards.splice(i, 1); continue; }

            ctx.fillStyle = h.isMine ? '#1e293b' : '#a855f7';
            ctx.beginPath();
            ctx.arc(h.x, h.y, h.radius, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = h.isMine ? '#ef4444' : '#f3e8ff';ctx.lineWidth = 3;
ctx.stroke();
}
// Бомбы батискафа
for (let i = bossBombs.length - 1; i >= 0; i--) {
const b = bossBombs[i];
b.y += b.vy;
if (Math.hypot(shark.x - b.x, shark.y - b.y) < shark.radius + b.radius) {
if (!isGoldRushActive) {
shark.hp -= 25;
playTone(130, 'sawtooth', 0.25);
spawnParticles(b.x, b.y, '#ef4444', 14);
if (shark.hp <= 0) endGame('Попадание глубинной бомбы батискафа');
}
bossBombs.splice(i, 1);
continue;
}
if (b.y > canvas.height + 30) { bossBombs.splice(i, 1); continue; }
ctx.fillStyle = '#ef4444';
ctx.beginPath();
ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
ctx.fill();
}
updateAndDrawBoss();
drawShark();
// Обновление HUD
        const hpPct = Math.max(0, Math.ceil((shark.hp / shark.maxHp) * 100));
        document.getElementById('hp-bar').style.width = `${hpPct}%`;
        document.getElementById('hp-text').textContent = `${hpPct}%`;
        document.getElementById('boost-bar').style.width = `${Math.ceil(shark.boost)}%`;
        document.getElementById('boost-text').textContent = `${Math.ceil(shark.boost)}%`;
        document.getElementById('gold-bar').style.width = `${Math.ceil(goldRush)}%`;
        document.getElementById('gold-text').textContent = `${Math.ceil(goldRush)}%`;
        document.getElementById('hud-score').textContent = Math.floor(score);
        document.getElementById('hud-coins').textContent = Math.floor(runCoins);

        const comboEl = document.getElementById('hud-combo');
        comboEl.textContent = `КОМБО x${combo}`;
        comboEl.classList.toggle('active', combo > 1);
    }
// Частицы и текст
for (let i = particles.length - 1; i >= 0; i--) {
const p = particles[i];
p.x += p.vx; p.y += p.vy; p.alpha -= 0.03;
if (p.alpha <= 0) { particles.splice(i, 1); continue; }
ctx.globalAlpha = p.alpha;
ctx.fillStyle = p.color;
ctx.beginPath();
ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
ctx.fill();
}
for (let i = floatingTexts.length - 1; i >= 0; i--) {
const ft = floatingTexts[i];
ft.y -= 1.2; ft.alpha -= 0.02;
if (ft.alpha <= 0) { floatingTexts.splice(i, 1); continue; }
ctx.globalAlpha = ft.alpha;
ctx.fillStyle = ft.color;
ctx.font = '800 14px Montserrat';
ctx.fillText(ft.text, ft.x, ft.y);
}
ctx.globalAlpha = 1;
requestAnimationFrame(gameLoop);
}
updateMenuUI();
gameLoop();