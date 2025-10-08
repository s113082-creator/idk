document.addEventListener('DOMContentLoaded', () => {
            const canvas = document.getElementById('tetris');
            const context = canvas.getContext('2d');
            const nextCanvas = document.getElementById('next');
            const nextContext = nextCanvas.getContext('2d');
            const holdCanvas = document.getElementById('hold');
            const holdContext = holdCanvas.getContext('2d');
            const scoreElement = document.getElementById('score');
            const highScoreElement = document.getElementById('high-score');
            const timerElement = document.getElementById('timer');
            const timerContainer = document.getElementById('timer-container');
            const startScreen = document.getElementById('start-screen');
            const gameWrapper = document.getElementById('game-wrapper');
            const startClassicButton = document.getElementById('start-classic-button');
            const startTimeAttackButton = document.getElementById('start-time-attack-button');
            const pauseButton = document.getElementById('pause-button');
            const gameOverScreen = document.getElementById('game-over-screen');
            const finalScore = document.getElementById('final-score');
            const restartButton = document.getElementById('restart-button');

            const COLS = 10, ROWS = 20, BLOCK_SIZE = 24;
            let score = 0, highScore = localStorage.getItem('highScore') || 0, board = [], piece, nextPiece, heldPiece = null, canSwap = true, isPaused = false, gameMode = 'classic', timerInterval, timeLeft = 120, animationFrameId, lastTime = 0, dropCounter = 0, dropInterval = 1000;

            const COLORS = { 1: '#FF0D72', 2: '#0DC2FF', 3: '#0DFF72', 4: '#F538FF', 5: '#FF8E0D', 6: '#FFE138', 7: '#3877FF' };
            const SHAPES = [[],[[1,1,1],[0,1,0]],[[2,2],[2,2]],[[0,0,3],[3,3,3]],[[4,0,0],[4,4,4]],[[5,5,5,5]],[[0,6,6],[6,6,0]],[[7,7,0],[0,7,7]]];

            const hexToRgb = (hex) => {
                let r = 0, g = 0, b = 0;
                if (hex.length === 4) { r = parseInt(hex[1] + hex[1], 16); g = parseInt(hex[2] + hex[2], 16); b = parseInt(hex[3] + hex[3], 16); }
                else if (hex.length === 7) { r = parseInt(hex.substring(1, 3), 16); g = parseInt(hex.substring(3, 5), 16); b = parseInt(hex.substring(5, 7), 16); }
                return { r, g, b };
            };

            const darkenColor = (hex, percent) => {
                const { r, g, b } = hexToRgb(hex);
                const factor = 1 - (percent / 100);
                return `rgb(${Math.round(r * factor)}, ${Math.round(g * factor)}, ${Math.round(b * factor)})`;
            };

            const drawBlock = (ctx, x, y, color, size) => {
                const gradient = ctx.createLinearGradient(x, y, x, y + size);
                gradient.addColorStop(0, color);
                gradient.addColorStop(1, darkenColor(color, 30));
                ctx.fillStyle = gradient;
                ctx.fillRect(x, y, size, size);
                ctx.strokeStyle = darkenColor(color, 50);
                ctx.lineWidth = 2;
                ctx.strokeRect(x, y, size, size);
            };

            const drawBoard = () => board.forEach((row, r) => row.forEach((value, c) => value && drawBlock(context, c * BLOCK_SIZE, r * BLOCK_SIZE, COLORS[value], BLOCK_SIZE)));

            const drawPiece = (p, ctx = context, size = BLOCK_SIZE) => {
                const color = COLORS[p.shape.flat().find(val => val !== 0)];
                p.shape.forEach((row, y) => row.forEach((value, x) => value && drawBlock(ctx, (p.x + x) * size, (p.y + y) * size, color, size)));
            };

            const drawGhostPiece = (p) => {
                const color = COLORS[p.shape.flat().find(val => val !== 0)];
                const { r, g, b } = hexToRgb(color);
                context.fillStyle = `rgba(${r}, ${g}, ${b}, 0.2)`;
                p.shape.forEach((row, y) => {
                    row.forEach((value, x) => {
                        if (value) {
                            context.fillRect((p.x + x) * BLOCK_SIZE, (p.y + y) * BLOCK_SIZE, BLOCK_SIZE, BLOCK_SIZE);
                        }
                    });
                });
            };

            const draw = () => {
                context.clearRect(0, 0, canvas.width, canvas.height);
                drawBoard();

                if (piece) {
                    const ghostPiece = { ...piece, y: piece.y, shape: piece.shape };
                    while (isValid(ghostPiece)) {
                        ghostPiece.y++;
                    }
                    ghostPiece.y--;
                    drawGhostPiece(ghostPiece);
                }

                if (piece) drawPiece(piece);
                nextContext.clearRect(0, 0, nextCanvas.width, nextCanvas.height);
                if (nextPiece) drawPiece({ ...nextPiece, x: 0.5, y: 0.5 }, nextContext, 20);
                holdContext.clearRect(0, 0, holdCanvas.width, holdCanvas.height);
                if (heldPiece) drawPiece({ ...heldPiece, x: 0.5, y: 0.5 }, holdContext, 20);
            };

            const isValid = (p) => p.shape.every((row, dy) => row.every((value, dx) => value === 0 || (p.x + dx >= 0 && p.x + dx < COLS && p.y + dy < ROWS && !board[p.y + dy]?.[p.x + dx])));

            const lock = () => {
                const shapeValue = piece.shape.flat().find(v => v > 0);
                piece.shape.forEach((row, y) => row.forEach((value, x) => value > 0 && (board[piece.y + y][piece.x + x] = shapeValue)));
                let linesCleared = 0;
                for (let r = ROWS - 1; r >= 0; r--) {
                    if (board[r].every(cell => cell > 0)) {
                        linesCleared++;
                        board.splice(r, 1);
                        board.unshift(Array(COLS).fill(0));
                        r++;
                    }
                }
                if (linesCleared > 0) {
                    score += linesCleared * 10 * linesCleared;
                    scoreElement.innerText = score;
                    if (score > highScore) { localStorage.setItem('highScore', score); highScore = score; highScoreElement.innerText = highScore; }
                }
                canSwap = true;
            };

            const hold = () => {
                if (!canSwap) return;
                if (heldPiece) {
                    [piece, heldPiece] = [heldPiece, piece];
                    piece.x = Math.floor(COLS / 2) - Math.floor(piece.shape[0].length / 2);
                    piece.y = 0;
                } else {
                    heldPiece = piece;
                    newPiece();
                }
                canSwap = false;
            };

            const rotate = (p) => ({ ...p, shape: p.shape[0].map((_, colIndex) => p.shape.map(row => row[colIndex]).reverse()) });

            const drop = () => {
                const p = { ...piece, y: piece.y + 1 };
                if (isValid(p)) { piece.y++; } else { lock(); newPiece(); }
                dropCounter = 0;
            };

            const newPiece = () => {
                piece = nextPiece || createPiece();
                nextPiece = createPiece();
                piece.x = Math.floor(COLS / 2) - Math.floor(piece.shape[0].length / 2);
                piece.y = 0;
                if (!isValid(piece)) {
                    showGameOverScreen();
                }
            };

            const createPiece = () => ({ shape: SHAPES[Math.floor(Math.random() * (SHAPES.length - 1)) + 1] });

            const init = () => {
                highScoreElement.innerText = highScore;
                board = Array.from({ length: ROWS }, () => Array(COLS).fill(0));
                score = 0;
                scoreElement.innerText = score;
                heldPiece = null;
                canSwap = true;
            };

            const gameLoop = (time = 0) => {
                if (isPaused) return animationFrameId = requestAnimationFrame(gameLoop);
                const deltaTime = time - lastTime; lastTime = time; dropCounter += deltaTime;
                if (dropCounter > dropInterval) drop();
                draw();
                animationFrameId = requestAnimationFrame(gameLoop);
            };

            const showGameOverScreen = () => {
                cancelAnimationFrame(animationFrameId);
                clearInterval(timerInterval);
                finalScore.innerText = score;
                gameOverScreen.classList.remove('hidden');
                gameWrapper.classList.add('hidden');
            }

            const resetGame = () => {
                gameOverScreen.classList.add('hidden');
                startScreen.classList.remove('hidden');
            };

            const updateTimer = () => {
                timeLeft--;
                timerElement.innerText = `${Math.floor(timeLeft/60).toString().padStart(2,'0')}:${(timeLeft%60).toString().padStart(2,'0')}`;
                if (timeLeft <= 0) { 
                    showGameOverScreen();
                }
            };

            const togglePause = () => { isPaused = !isPaused; pauseButton.innerText = isPaused ? '繼續' : '暫停'; };

            const startGame = (mode) => {
                gameMode = mode;
                startScreen.classList.add('hidden');
                gameWrapper.classList.remove('hidden');
                timerContainer.classList.toggle('hidden', mode !== 'time-attack');
                if (mode === 'time-attack') { timeLeft = 120; updateTimer(); timerInterval = setInterval(updateTimer, 1000); }
                init(); newPiece(); newPiece(); gameLoop();
            };

            startClassicButton.addEventListener('click', () => startGame('classic'));
            startTimeAttackButton.addEventListener('click', () => startGame('time-attack'));
            pauseButton.addEventListener('click', togglePause);
            restartButton.addEventListener('click', resetGame);

            document.addEventListener('keydown', e => {
                if (isPaused) return;
                if (e.key === 'ArrowLeft') { const p = { ...piece, x: piece.x - 1 }; if (isValid(p)) piece.x--; }
                else if (e.key === 'ArrowRight') { const p = { ...piece, x: piece.x + 1 }; if (isValid(p)) piece.x++; }
                else if (e.key === 'ArrowDown') { drop(); }
                else if (e.key === 'ArrowUp') { const p = rotate(piece); if (isValid(p)) piece.shape = p.shape; }
                else if (e.key === 'c' || e.key === 'C') { hold(); }
                else if (e.key === 'p' || e.key === 'P') { togglePause(); }
            });

            init();
        });