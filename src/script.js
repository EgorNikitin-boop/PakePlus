(() => {
    const canvas = document.getElementById('game');
    const ctx = canvas.getContext('2d');
    const scoreEl = document.getElementById('score');
    const timeEl = document.getElementById('time');
    const bestEl = document.getElementById('best');
    const bestTimeEl = document.getElementById('bestTime');
    const gamesPlayedEl = document.getElementById('gamesPlayed');
    const overlay = document.getElementById('overlay');

    // ---------- Настройки поля ----------
    const COLS = 20;
    const ROWS = 20;
    const CELL = canvas.width / COLS;
    const SANDBOX_COLOR = '#e8d6a8';
    const SANDBOX_LINE = '#d6c08c';

    // ---------- Скорости и тайминги ----------
    const BASE_STEP_MS = 150;
    const MIN_STEP_MS = 70;
    const TONGUE_MIN = 1000;
    const TONGUE_MAX = 3000;

    // ---------- Состояние игры ----------
    let snake, dir, nextDir, apple, score, state, stepMs, lastStepTime;
    let tongueTimer, tongueActive, tongueStartTime;
    let lastFrame = 0;

    // Время игры
    let gameStartTime = 0;
    let elapsedMs = 0;

    // Рекорды
    let best = parseInt(localStorage.getItem('snake_best') || '0', 10);
    let bestTime = parseInt(localStorage.getItem('snake_best_time') || '0', 10);
    let gamesPlayed = parseInt(localStorage.getItem('snake_games') || '0', 10);

    bestEl.textContent = best;
    bestTimeEl.textContent = formatTime(bestTime);
    gamesPlayedEl.textContent = gamesPlayed;

    function formatTime(ms) {
        const totalSec = Math.floor(ms / 1000);
        const m = String(Math.floor(totalSec / 60)).padStart(2, '0');
        const s = String(totalSec % 60).padStart(2, '0');
        return `${m}:${s}`;
    }

    function updateTimeUI() {
        timeEl.textContent = formatTime(elapsedMs);
    }

    function resetGame() {
        snake = [
            {x: 10, y: 10},
            {x: 9,  y: 10},
            {x: 8,  y: 10}
        ];
        dir = {x: 1, y: 0};
        nextDir = {x: 1, y: 0};
        score = 0;
        stepMs = BASE_STEP_MS;
        lastStepTime = 0;
        elapsedMs = 0;
        scoreEl.textContent = '0';
        updateTimeUI();
        spawnApple();
        scheduleTongue();
        tongueActive = false;
        tongueStartTime = 0;
        state = 'menu';
    }

    function spawnApple() {
        const free = [];
        for (let y = 0; y < ROWS; y++) {
            for (let x = 0; x < COLS; x++) {
                if (!snake.some(s => s.x === x && s.y === y)) free.push({x, y});
            }
        }
        if (free.length === 0) { apple = null; return; }
        const pos = free[Math.floor(Math.random() * free.length)];
        apple = {
            x: pos.x,
            y: pos.y,
            color: Math.random() < 0.5 ? 'red' : 'green'
        };
    }

    function scheduleTongue() {
        tongueTimer = TONGUE_MIN + Math.random() * (TONGUE_MAX - TONGUE_MIN);
        tongueActive = false;
    }

    // ---------- Управление ----------
    const KEYMAP = {
        ArrowUp: {x: 0, y: -1},    KeyW: {x: 0, y: -1},
        ArrowDown: {x: 0, y: 1},   KeyS: {x: 0, y: 1},
        ArrowLeft: {x: -1, y: 0},  KeyA: {x: -1, y: 0},
        ArrowRight: {x: 1, y: 0},  KeyD: {x: 1, y: 0}
    };

    window.addEventListener('keydown', (e) => {
        if (e.code === 'Space') {
            e.preventDefault();
            if (state === 'menu' || state === 'gameover') startGame();
            return;
        }
        const nd = KEYMAP[e.code];
        if (!nd) return;
        e.preventDefault();
        if (nd.x === -dir.x && nd.y === -dir.y) return;
        if (nd.x === -nextDir.x && nd.y === -nextDir.y) return;
        nextDir = nd;
    });

    overlay.addEventListener('click', () => {
        if (state === 'menu' || state === 'gameover') startGame();
    });

    function startGame() {
        resetGame();
        state = 'playing';
        overlay.classList.add('hidden');
        lastFrame = performance.now();
        lastStepTime = lastFrame;
        gameStartTime = lastFrame;
        requestAnimationFrame(loop);
    }

    // ---------- Логика ----------
    function step() {
        dir = nextDir;
        const head = {x: snake[0].x + dir.x, y: snake[0].y + dir.y};

        if (head.x < 0 || head.y < 0 || head.x >= COLS || head.y >= ROWS) {
            gameOver();
            return;
        }
        if (snake.some((s, i) => i < snake.length - 1 && s.x === head.x && s.y === head.y)) {
            gameOver();
            return;
        }

        snake.unshift(head);

        if (apple && head.x === apple.x && head.y === apple.y) {
            score++;
            scoreEl.textContent = score;
            stepMs = Math.max(MIN_STEP_MS, stepMs - 4);
            spawnApple();
        } else {
            snake.pop();
        }
    }

    function gameOver() {
        state = 'gameover';
        gamesPlayed++;
        localStorage.setItem('snake_games', String(gamesPlayed));
        gamesPlayedEl.textContent = gamesPlayed;

        if (score > best) {
            best = score;
            localStorage.setItem('snake_best', String(best));
            bestEl.textContent = best;
        }
        if (elapsedMs > bestTime) {
            bestTime = elapsedMs;
            localStorage.setItem('snake_best_time', String(bestTime));
            bestTimeEl.textContent = formatTime(bestTime);
        }

        overlay.innerHTML = `<h1>Игра окончена</h1>
            <p>Ваш счёт: <b>${score}</b></p>
            <p>Время: <b>${formatTime(elapsedMs)}</b></p>
            <p>Рекорд: <b>${best}</b> · Лучшее время: <b>${formatTime(bestTime)}</b></p>
            <p>Нажмите <b>пробел</b> или кликните, чтобы играть снова</p>`;
        overlay.classList.remove('hidden');
    }

    // ---------- Отрисовка ----------
    function drawField() {
        ctx.fillStyle = SANDBOX_COLOR;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.strokeStyle = SANDBOX_LINE;
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let i = 1; i < COLS; i++) {
            ctx.moveTo(i * CELL, 0);
            ctx.lineTo(i * CELL, canvas.height);
        }
        for (let j = 1; j < ROWS; j++) {
            ctx.moveTo(0, j * CELL);
            ctx.lineTo(canvas.width, j * CELL);
        }
        ctx.stroke();
    }

    function drawApple() {
        if (!apple) return;
        const cx = apple.x * CELL + CELL / 2;
        const cy = apple.y * CELL + CELL / 2;
        const r = CELL * 0.38;

        ctx.beginPath();
        ctx.ellipse(cx, cy + r * 0.35, r * 0.9, r * 0.45, 0, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(0,0,0,0.18)';
        ctx.fill();

        const g = ctx.createRadialGradient(
            cx - r * 0.35, cy - r * 0.35, r * 0.15,
            cx, cy, r
        );
        if (apple.color === 'red') {
            g.addColorStop(0, '#ff9a9a');
            g.addColorStop(0.5, '#e63946');
            g.addColorStop(1, '#8b0f1a');
        } else {
            g.addColorStop(0, '#c8f59a');
            g.addColorStop(0.5, '#4caf50');
            g.addColorStop(1, '#1b5e20');
        }
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fillStyle = g;
        ctx.fill();

        ctx.beginPath();
        ctx.arc(cx - r * 0.35, cy - r * 0.4, r * 0.25, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255,255,255,0.65)';
        ctx.fill();

        ctx.strokeStyle = '#5a3a1a';
        ctx.lineWidth = Math.max(2, CELL * 0.08);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cx, cy - r * 0.85);
        ctx.lineTo(cx + r * 0.15, cy - r * 1.25);
        ctx.stroke();

        ctx.beginPath();
        ctx.fillStyle = '#3f8f3f';
        ctx.ellipse(
            cx + r * 0.35, cy - r * 1.05,
            r * 0.28, r * 0.14,
            Math.PI / 4, 0, Math.PI * 2
        );
        ctx.fill();
    }

    function buildPath() {
        return snake.map(s => ({
            x: s.x * CELL + CELL / 2,
            y: s.y * CELL + CELL / 2
        }));
    }

    function strokePath(pts, width, color) {
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
        ctx.stroke();
    }

    function drawSnake() {
        if (snake.length === 0) return;
        const pts = buildPath();
        const bodyWidth = CELL * 0.86;
        const coreWidth = CELL * 0.55;

        strokePath(pts, bodyWidth + 4, '#0b3d0b');
        strokePath(pts, bodyWidth, '#1f6b1f');
        strokePath(pts, coreWidth, '#4eff4e');

        const head = snake[0];
        const headPts = snake[1] || head;
        const hx = head.x * CELL + CELL / 2;
        const hy = head.y * CELL + CELL / 2;
        const angle = Math.atan2(
            (head.y - headPts.y),
            (head.x - headPts.x)
        );

        ctx.save();
        ctx.translate(hx, hy);
        ctx.rotate(angle);

        ctx.beginPath();
        ctx.arc(2, 3, CELL * 0.45, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(0,0,0,0.2)';
        ctx.fill();

        const hg = ctx.createRadialGradient(
            -CELL * 0.15, -CELL * 0.15, CELL * 0.1,
            0, 0, CELL * 0.5
        );
        hg.addColorStop(0, '#a6ffa6');
        hg.addColorStop(0.5, '#4eff4e');
        hg.addColorStop(1, '#1f6b1f');
        ctx.beginPath();
        ctx.arc(0, 0, CELL * 0.46, 0, Math.PI * 2);
        ctx.fillStyle = hg;
        ctx.fill();

        ctx.beginPath();
        ctx.arc(0, 0, CELL * 0.46, 0, Math.PI * 2);
        ctx.strokeStyle = '#0b3d0b';
        ctx.lineWidth = 3;
        ctx.stroke();

        const eyeOffsetX = CELL * 0.16;
        const eyeOffsetY = CELL * 0.20;
        const eyeR = CELL * 0.12;

        for (const sign of [-1, 1]) {
            ctx.beginPath();
            ctx.arc(eyeOffsetX, sign * eyeOffsetY, eyeR, 0, Math.PI * 2);
            ctx.fillStyle = '#ffffff';
            ctx.fill();
            ctx.strokeStyle = '#0b3d0b';
            ctx.lineWidth = 1.5;
            ctx.stroke();

            ctx.beginPath();
            ctx.arc(
                eyeOffsetX + eyeR * 0.35,
                sign * eyeOffsetY,
                eyeR * 0.55, 0, Math.PI * 2
            );
            ctx.fillStyle = '#111';
            ctx.fill();

            ctx.beginPath();
            ctx.arc(
                eyeOffsetX + eyeR * 0.15,
                sign * eyeOffsetY - eyeR * 0.3,
                eyeR * 0.22, 0, Math.PI * 2
            );
            ctx.fillStyle = '#fff';
            ctx.fill();
        }

        if (tongueActive) {
            const tongueLen = CELL * 0.55;
            const mouthX = CELL * 0.42;
            ctx.strokeStyle = '#ff2b6b';
            ctx.lineWidth = 3;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(mouthX, 0);
            ctx.lineTo(mouthX + tongueLen * 0.55, 0);
            ctx.stroke();

            ctx.beginPath();
            ctx.moveTo(mouthX + tongueLen * 0.55, 0);
            ctx.lineTo(mouthX + tongueLen, -CELL * 0.09);
            ctx.moveTo(mouthX + tongueLen * 0.55, 0);
            ctx.lineTo(mouthX + tongueLen, CELL * 0.09);
            ctx.stroke();
        }

        ctx.restore();
    }

    // ---------- Главный цикл ----------
    function loop(now) {
        if (state !== 'playing') return;

        // обновляем время
        elapsedMs = now - gameStartTime;
        updateTimeUI();

        if (now - lastStepTime >= stepMs) {
            lastStepTime = now;
            step();
            if (state !== 'playing') {
                drawField();
                drawApple();
                drawSnake();
                return;
            }
        }

        if (!tongueActive) {
            if (now - (tongueStartTime || 0) >= tongueTimer) {
                tongueActive = true;
                tongueStartTime = now;
                setTimeout(() => {
                    tongueActive = false;
                    scheduleTongue();
                    tongueStartTime = performance.now();
                }, 400);
            }
        }

        drawField();
        drawApple();
        drawSnake();

        lastFrame = now;
        requestAnimationFrame(loop);
    }

    // ---------- Инициализация ----------
    resetGame();
    drawField();
    drawApple();
    drawSnake();
})();
