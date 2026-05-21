const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const scoreElement = document.getElementById('score');
const livesElement = document.getElementById('lives');
const explosionContainer = document.getElementById('explosion-container');
const gameOverScreen = document.getElementById('game-over-screen');
const finalScoreElement = document.getElementById('final-score');
const startScreen = document.getElementById('start-screen');
const uiElement = document.getElementById('ui');

function resizeCanvas() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
}
resizeCanvas();
window.addEventListener('resize', resizeCanvas);

let score = 0;
let lives = 3;
let gameObjects = [];
let particles = [];
let swordPath = [];
let trailParticles = [];
let currentChar = 'teto';
let isGameOver = false;
let isGameStarted = false; 

// Assets
const assets = {
    fruit: new Image(), half1: new Image(), half2: new Image(),
    tetopera: new Image(), tpera_half1: new Image(), tpera_half2: new Image(),
    bomb: new Image(), teto: new Image(), miku: new Image()
};

assets.fruit.src = 'assets/melancia.png';
assets.half1.src = 'assets/melancia_metade1.png';
assets.half2.src = 'assets/melancia_metade2.png';
assets.tetopera.src = 'assets/tetopera.png';
assets.tpera_half1.src = 'assets/tetopera_metade1.png';
assets.tpera_half2.src = 'assets/tetopera_metade2.png';
assets.bomb.src = 'assets/bomba.png';
assets.teto.src = 'assets/teto_pequena.png';
assets.miku.src = 'assets/miku_pequena.png';

function startGame() {
    isGameStarted = true;
    startScreen.style.opacity = '0';
    setTimeout(() => {
        startScreen.style.display = 'none';
        uiElement.classList.remove('hidden-ui');
    }, 500);
}

function toggleMenu() {
    if(!isGameOver && isGameStarted) document.getElementById('sidebar').classList.toggle('hidden');
}

function changeChar(char) {
    currentChar = char;
    document.getElementById('sidebar').style.borderLeftColor = char === 'teto' ? '#ff4d4d' : '#00f2ff';
}

class TrailParticle {
    constructor(x, y, type) {
        this.x = x; this.y = y;
        this.type = type;
        // CORRIGIDO: Partículas da Teto e Miku agora estão maiores e mais visíveis!
        this.size = Math.random() * 15 + 28; 
        this.sx = (Math.random() - 0.5) * 4;
        this.sy = (Math.random() - 0.5) * 4;
        this.life = 1.0;
        this.rot = Math.random() * Math.PI * 2;
    }
    update() { this.x += this.sx; this.y += this.sy; this.life -= 0.03; } // Somem um pouquinho mais devagar
    draw() {
        if (this.life <= 0) return;
        ctx.save();
        ctx.globalAlpha = this.life;
        ctx.translate(this.x, this.y);
        ctx.rotate(this.rot);
        const img = this.type === 'teto' ? assets.teto : assets.miku;
        ctx.drawImage(img, -this.size/2, -this.size/2, this.size, this.size);
        ctx.restore();
    }
}

class GameObject {
    constructor(isBomb) {
        this.isBomb = isBomb;
        this.x = Math.random() * (canvas.width - 200) + 100;
        this.y = canvas.height + 60;
        this.isSliced = false;
        
        this.vx = (this.x < canvas.width/2 ? 1 : -1) * (Math.random() * 3 + 3);
        this.vy = -(Math.random() * 4 + 16); 
        this.gravity = 0.34; 
        this.angle = 0;
        this.angleSpeed = (Math.random() - 0.5) * 0.06;

        if (!this.isBomb) {
            this.fruitType = Math.random() < 0.5 ? 'melancia' : 'tetopera';
        }

        if (this.isBomb || this.fruitType === 'melancia') {
            this.radius = 48; 
        } else {
            this.radius = 42; // Tamanho ideal de Pitaya
        }
    }
    update() {
        this.x += this.vx; this.y += this.vy; this.vy += this.gravity;
        this.angle += this.angleSpeed;
    }
    draw() {
        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.rotate(this.angle);
        let img = this.isBomb ? assets.bomb : (this.fruitType === 'melancia' ? assets.fruit : assets.tetopera);
        ctx.drawImage(img, -this.radius, -this.radius, this.radius * 2, this.radius * 2);
        ctx.restore();
    }
}

class Piece {
    constructor(x, y, img, vx, radius) {
        this.x = x; this.y = y; this.img = img;
        this.vx = vx; this.vy = -3;
        this.gravity = 0.55; this.rot = 0;
        this.radius = radius;
        this.rotSpeed = vx > 0 ? 0.1 : -0.1;
    }
    update() { this.x += this.vx; this.y += this.vy; this.vy += this.gravity; this.rot += this.rotSpeed; }
    draw() {
        ctx.save();
        ctx.translate(this.x, this.y); ctx.rotate(this.rot);
        ctx.drawImage(this.img, -this.radius, -this.radius, this.radius * 2, this.radius * 2);
        ctx.restore();
    }
}

function handleInput(x, y) {
    if (isGameOver || !isGameStarted) return;

    swordPath.push({x, y});
    if (swordPath.length > 12) swordPath.shift();
    
    trailParticles.push(new TrailParticle(x, y, currentChar));

    for (let i = gameObjects.length - 1; i >= 0; i--) {
        const obj = gameObjects[i];
        if (obj.isSliced) continue;

        const d = Math.hypot(x - obj.x, y - obj.y);
        if (d < obj.radius) {
            obj.isSliced = true;

            if (obj.isBomb) {
                spawnGifExplosion(obj.x, obj.y);
                lives--; 
                livesElement.innerText = lives;
                gameObjects.splice(i, 1);
                if (lives <= 0) triggerGameOver();
            } else {
                score += 10; 
                scoreElement.innerText = score;

                if (obj.fruitType === 'melancia') {
                    particles.push(new Piece(obj.x, obj.y, assets.half1, -5, obj.radius));
                    particles.push(new Piece(obj.x, obj.y, assets.half2, 5, obj.radius));
                } else {
                    particles.push(new Piece(obj.x, obj.y, assets.tpera_half1, -5, obj.radius));
                    particles.push(new Piece(obj.x, obj.y, assets.tpera_half2, 5, obj.radius));
                }
                
                let juiceColor = obj.fruitType === 'melancia' ? '#ff4d4d' : '#ff4da6';
                for (let k = 0; k < 22; k++) { 
                    particles.push({
                        x: obj.x, y: obj.y,
                        vx: (Math.random() - 0.5) * 10,
                        vy: (Math.random() - 0.5) * 10,
                        life: 1.0,
                        color: juiceColor,
                        isSpark: true
                    });
                }
                gameObjects.splice(i, 1);
            }
        }
    }
}

function spawnGifExplosion(x, y) {
    const gif = document.createElement('img');
    gif.src = 'assets/explode.gif?t=' + Date.now(); 
    gif.className = 'gif-explosion';
    gif.style.left = x + 'px';
    gif.style.top = y + 'px';
    explosionContainer.appendChild(gif);
    setTimeout(() => { gif.remove(); }, 800);
}

function drawSword() {
    if (swordPath.length < 2) return;
    
    const color = currentChar === 'teto' ? '#ff4d4d' : '#00f2ff';
    
    for (let i = 1; i < swordPath.length; i++) {
        ctx.save();
        ctx.strokeStyle = color;
        ctx.lineWidth = (i / swordPath.length) * 14; 
        ctx.lineCap = 'round'; 
        ctx.lineJoin = 'round';
        ctx.shadowBlur = 20; 
        ctx.shadowColor = color;
        
        ctx.beginPath();
        ctx.moveTo(swordPath[i-1].x, swordPath[i-1].y);
        ctx.lineTo(swordPath[i].x, swordPath[i].y);
        ctx.stroke();
        
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = (i / swordPath.length) * 4;
        ctx.stroke();
        ctx.restore();
    }
}

function triggerGameOver() {
    isGameOver = true;
    finalScoreElement.innerText = score;
    gameOverScreen.classList.remove('game-over-hidden');
    swordPath = [];
}

function resetGame() {
    score = 0; lives = 3;
    scoreElement.innerText = score;
    livesElement.innerText = lives;
    gameObjects = []; particles = []; trailParticles = []; swordPath = [];
    gameOverScreen.classList.add('game-over-hidden');
    isGameOver = false;
}

canvas.addEventListener('mousemove', e => handleInput(e.clientX, e.clientY));
canvas.addEventListener('mouseleave', () => { swordPath = []; });

function gameLoop() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    if (isGameStarted && !isGameOver && Math.random() < 0.05) {
        gameObjects.push(new GameObject(Math.random() < 0.25));
    }

    for (let i = gameObjects.length - 1; i >= 0; i--) {
        const o = gameObjects[i];
        o.update();
        o.draw();
        
        // CORRIGIDO: Agora quando os objetos caem da tela, eles apenas somem. Nenhuma vida é retirada aqui!
        if (o.y > canvas.height + 100) {
            gameObjects.splice(i, 1);
        }
    }

    for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        if (p instanceof Piece) {
            p.update(); p.draw();
            if (p.y > canvas.height + 100) particles.splice(i, 1);
        } else if (p.isSpark) {
            p.x += p.vx; p.y += p.vy; p.life -= 0.035;
            ctx.save();
            ctx.globalAlpha = p.life; ctx.fillStyle = p.color;
            ctx.beginPath(); ctx.arc(p.x, p.y, 4, 0, Math.PI * 2); ctx.fill();
            ctx.restore();
            if (p.life <= 0) particles.splice(i, 1);
        }
    }
    
    for (let i = trailParticles.length - 1; i >= 0; i--) {
        const t = trailParticles[i];
        t.update(); t.draw();
        if (t.life <= 0) trailParticles.splice(i, 1);
    }

    drawSword();
    if (swordPath.length > 0 && Math.random() < 0.3) swordPath.shift();

    requestAnimationFrame(gameLoop);
}

gameLoop();