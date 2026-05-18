(() => {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const W = canvas.width, H = canvas.height;

  // Pixel scale for drawing invader 'pixels'
  const PIX = 3; // size of one pixel block

  // Simple 8x8-ish invader patterns (two frames) for three types
  const PATTERNS = [
    // Type 0 (green)
    {
      color: '#00d800',
      frames: [
        [
          '0011100',
          '0111110',
          '1111111',
          '1011111',
          '1111111',
          '0110110',
          '0010010',
          '0100001'
        ],
        [
          '0011100',
          '0111110',
          '1111111',
          '1110111',
          '1111111',
          '0110110',
          '0010010',
          '0100001'
        ]
      ]
    },
    // Type 1 (magenta)
    {
      color: '#d800d8',
      frames: [
        [
          '0010010',
          '0111110',
          '1111111',
          '1111111',
          '0111110',
          '0010110',
          '0100010',
          '1000001'
        ],
        [
          '0010010',
          '0111110',
          '1111111',
          '1111111',
          '0111110',
          '0010110',
          '0100010',
          '1000001'
        ]
      ]
    },
    // Type 2 (cyan)
    {
      color: '#00d8d8',
      frames: [
        [
          '0001000',
          '0011100',
          '0111110',
          '1111111',
          '1101101',
          '0111110',
          '0010010',
          '0100001'
        ],
        [
          '0001000',
          '0011100',
          '0111110',
          '1111111',
          '1101101',
          '0111110',
          '0010010',
          '0100001'
        ]
      ]
    }
  ];

  const invaderPixelW = PATTERNS[0].frames[0][0].length; // width in 'pixels'
  const invaderPixelH = PATTERNS[0].frames[0].length; // height in 'pixels'
  const invaderW = invaderPixelW * PIX;
  const invaderH = invaderPixelH * PIX;

  const cols = 11;
  const rows = 5; // 5 rows across 3 types
  const hSpacing = invaderW + 12;
  const vSpacing = invaderH + 12;

  const formation = {
    offsetX: 50,
    offsetY: 60,
    vx: 0.35, // pixels per ms
    direction: 1,
    lastFlipTime: 0,
    flipCooldown: 250 // ms to avoid double flips
  };

  // Create invader instances with type assignment per row
  let invaders = [];
  function createInvaders(){
    invaders = [];
    for (let r = 0; r < rows; r++) {
      let typeIndex = r < 2 ? 0 : (r < 4 ? 1 : 2);
      for (let c = 0; c < cols; c++) {
        invaders.push({ col: c, row: r, type: typeIndex, frame: 0, alive: true });
      }
    }
  }
  createInvaders();

  let frameToggle = 0;
  let lastTime = performance.now();
  let animAccumulator = 0;

  // Player
  const player = { x: W/2 - 12, y: H - 60, w: 24, h: 10, speed: 0.45, color:'#fff' };
  let keys = { left:false, right:false, shoot:false };
  const bullets = [];
  let score = 0;
  let lives = 3;
  let gameOver = false;

  // Update HUD
  function updateHUD(){
    const s = document.getElementById('score');
    const l = document.getElementById('lives');
    if(s) s.textContent = 'Score: ' + score;
    if(l) l.textContent = 'Lives: ' + lives;
  }

  function drawInvader(typeObj, frameIndex, x, y) {
    const pattern = typeObj.frames[frameIndex % typeObj.frames.length];
    ctx.fillStyle = typeObj.color;
    for (let py = 0; py < pattern.length; py++) {
      const row = pattern[py];
      for (let px = 0; px < row.length; px++) {
        if (row[px] === '1') {
          ctx.fillRect(x + px * PIX, y + py * PIX, PIX, PIX);
        }
      }
    }
  }

  function update(delta) {
    if(gameOver) return;

    // player movement
    if(keys.left) player.x -= player.speed * delta;
    if(keys.right) player.x += player.speed * delta;
    player.x = Math.max(8, Math.min(W - player.w - 8, player.x));

    // shooting
    if(!player._shootTimer) player._shootTimer = 0;
    player._shootTimer -= delta;
    if(keys.shoot && player._shootTimer <= 0){
      bullets.push({ x: player.x + player.w/2 - 2, y: player.y - 8, w:4, h:8, vy: -0.8 });
      player._shootTimer = 280; // ms
    }

    // update bullets
    for(let i = bullets.length-1; i >= 0; i--){
      bullets[i].y += bullets[i].vy * delta;
      if(bullets[i].y + bullets[i].h < 0) bullets.splice(i,1);
    }

    // move formation horizontally
    formation.offsetX += formation.direction * formation.vx * delta;

    // determine alive columns for bounds
    const aliveInvaders = invaders.filter(inv=>inv.alive);
    if(aliveInvaders.length > 0){
      const aliveCols = aliveInvaders.map(inv=>inv.col);
      const minCol = Math.min(...aliveCols);
      const maxCol = Math.max(...aliveCols);
      const left = formation.offsetX + minCol * hSpacing;
      const right = formation.offsetX + maxCol * hSpacing + invaderW;
      const now = performance.now();
      if(right >= W - 10 && formation.direction > 0 && now - formation.lastFlipTime > formation.flipCooldown){
        formation.direction = -1;
        formation.offsetX = Math.min(formation.offsetX, W - 10 - (maxCol * hSpacing) - invaderW);
        formation.offsetY += vSpacing;
        formation.lastFlipTime = now;
      } else if(left <= 10 && formation.direction < 0 && now - formation.lastFlipTime > formation.flipCooldown){
        formation.direction = 1;
        formation.offsetX = Math.max(formation.offsetX, 10 - (minCol * hSpacing));
        formation.offsetY += vSpacing;
        formation.lastFlipTime = now;
      }
    }

    // bullets vs invaders collision
    for(let b = bullets.length-1; b >= 0; b--){
      const B = bullets[b];
      for(let i = 0; i < invaders.length; i++){
        const inv = invaders[i];
        if(!inv.alive) continue;
        const ix = formation.offsetX + inv.col * hSpacing;
        const iy = formation.offsetY + inv.row * vSpacing;
        if(B.x < ix + invaderW && B.x + B.w > ix && B.y < iy + invaderH && B.y + B.h > iy){
          inv.alive = false;
          bullets.splice(b,1);
          score += 10;
          updateHUD();
          break;
        }
      }
    }

    // check win
    const anyAlive = invaders.some(inv=>inv.alive);
    if(!anyAlive){ gameOver = true; }

    // invaders reach player?
    const aliveRows = invaders.filter(inv=>inv.alive).map(inv=>inv.row);
    if(aliveRows.length > 0){
      const lowest = Math.max(...aliveRows);
      if(formation.offsetY + (lowest+1) * vSpacing + invaderH >= player.y){
        lives -= 1;
        updateHUD();
        if(lives <= 0){ gameOver = true; }
        else {
          formation.offsetX = 50; formation.offsetY = 60; formation.direction = 1;
        }
      }
    }

    // animation toggle
    animAccumulator += delta;
    if (animAccumulator > 300) {
      frameToggle = (frameToggle + 1) % 2;
      animAccumulator = 0;
    }
  }

  function render() {
    ctx.clearRect(0, 0, W, H);
    // draw invaders
    for (const inv of invaders) {
      if(!inv.alive) continue;
      const typeObj = PATTERNS[inv.type];
      const fx = formation.offsetX + inv.col * hSpacing;
      const fy = formation.offsetY + inv.row * vSpacing;
      drawInvader(typeObj, frameToggle, fx, fy);
    }

    // draw bullets
    ctx.fillStyle = '#fff';
    for(const b of bullets) ctx.fillRect(b.x, b.y, b.w, b.h);

    // draw player
    ctx.fillStyle = '#fff';
    ctx.fillRect(player.x, player.y, player.w, player.h);

    // game over overlay
    if(gameOver){
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillRect(0,0,W,H);
      ctx.fillStyle = '#fff';
      ctx.font = '26px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(lives <= 0 ? 'GAME OVER' : 'YOU WIN!', W/2, H/2 - 10);
      ctx.font = '18px monospace';
      ctx.fillText('Press Enter to restart', W/2, H/2 + 20);
    }
  }

  function loop(now) {
    const delta = now - lastTime;
    lastTime = now;
    update(delta);
    render();
    requestAnimationFrame(loop);
  }

  requestAnimationFrame(loop);

  // input
  window.addEventListener('keydown', (e)=>{
    if(e.key === 'ArrowLeft') keys.left = true;
    if(e.key === 'ArrowRight') keys.right = true;
    if(e.key === ' ' || e.key === 'Spacebar') keys.shoot = true;
    if(e.key === 'Enter' && gameOver){
      // restart
      score = 0; lives = 3; gameOver = false; createInvaders(); formation.offsetX = 50; formation.offsetY = 60; updateHUD();
    }
  });
  window.addEventListener('keyup', (e)=>{
    if(e.key === 'ArrowLeft') keys.left = false;
    if(e.key === 'ArrowRight') keys.right = false;
    if(e.key === ' ' || e.key === 'Spacebar') keys.shoot = false;
  });

  updateHUD();
})();
