// bubble.js - 泡泡龙小程序页面

// 游戏常量
const BUBBLE_RADIUS = 20;
const BUBBLE_COLORS = ['#c0392b', '#16a085', '#27ae60', '#d68910', '#7d3c98', '#c0392b', '#d68910', '#2980b9'];
const ROWS = 12;
const COLS = 8;
const SHOOTER_Y = 550;
const BUBBLE_SPEED = 8;

// 多语言文本
const TEXTS = {
  zh: {
    score: '得分',
    level: '关卡',
    shots: '剩余发射',
    next: '下一个',
    newGame: '新游戏',
    pause: '暂停',
    resume: '继续',
    help: '帮助',
    backToGames: '返回游戏选择',
    touchInstruction: '点击屏幕瞄准并发射泡泡',
    gameOver: '游戏结束',
    finalScore: '最终得分',
    finalLevel: '到达关卡',
    playAgain: '再玩一次',
    backToMenu: '返回菜单',
    gamePaused: '游戏暂停',
    restart: '重新开始',
    gameHelp: '游戏帮助',
    objective: '游戏目标',
    objectiveText: '发射泡泡，消除相同颜色的泡泡群（3个或以上），清除所有泡泡过关。',
    controls: '操作方法',
    control1: '点击屏幕瞄准发射方向',
    control2: '泡泡会沿直线飞行直到碰撞',
    control3: '消除3个或以上相同颜色的泡泡',
    control4: '悬空的泡泡会自动掉落',
    tips: '游戏技巧',
    tip1: '利用墙壁反弹到达难以直达的位置',
    tip2: '优先消除上方的泡泡群',
    tip3: '注意下一个泡泡的颜色，提前规划',
    close: '关闭',
    levelComplete: '关卡完成！',
    levelScore: '本关得分',
    bonus: '奖励分数',
    nextLevel: '下一关'
  },
  en: {
    score: 'Score',
    level: 'Level',
    shots: 'Shots Left',
    next: 'Next',
    newGame: 'New Game',
    pause: 'Pause',
    resume: 'Resume',
    help: 'Help',
    backToGames: 'Back to Games',
    touchInstruction: 'Tap screen to aim and shoot bubbles',
    gameOver: 'Game Over',
    finalScore: 'Final Score',
    finalLevel: 'Level Reached',
    playAgain: 'Play Again',
    backToMenu: 'Back to Menu',
    gamePaused: 'Game Paused',
    restart: 'Restart',
    gameHelp: 'Game Help',
    objective: 'Objective',
    objectiveText: 'Shoot bubbles to eliminate groups of 3 or more same-colored bubbles. Clear all bubbles to advance.',
    controls: 'Controls',
    control1: 'Tap screen to aim and shoot',
    control2: 'Bubbles fly straight until collision',
    control3: 'Eliminate 3+ same-colored bubbles',
    control4: 'Hanging bubbles will fall automatically',
    tips: 'Tips',
    tip1: 'Use wall bounces to reach difficult spots',
    tip2: 'Prioritize eliminating upper bubble groups',
    tip3: 'Plan ahead using next bubble color',
    close: 'Close',
    levelComplete: 'Level Complete!',
    levelScore: 'Level Score',
    bonus: 'Bonus Score',
    nextLevel: 'Next Level'
  }
};

Page({
  data: {
    currentLanguage: 'zh',
    texts: TEXTS.zh,
    gameState: {
      bubbles: [],
      shooter: { x: 200, y: SHOOTER_Y, angle: 0 },
      currentBubble: null,
      nextBubble: null,
      shootingBubble: null,
      score: 0,
      level: 1,
      shots: 0,
      maxShots: 0,
      isPaused: false,
      isGameOver: false
    },
    nextBubbleColor: BUBBLE_COLORS[0],
    showHelpModal: false,
    showLevelComplete: false,
    levelScore: 0,
    bonusScore: 0,
    canvas: null,
    ctx: null,
    animationId: null,
    touchState: {
      isTouch: false,
      startX: 0,
      startY: 0
    },
    // 广告相关
    rewardedVideoAd: null,
    canRevive: true,
    // 排行榜相关
    showRankModal: false,
    rankTab: 'today',
    rankList: [],
    myRank: 0,
    myBestScore: 0
  },

  onLoad() {
    this.initGame();
    this.initRewardedVideoAd();
    this.loadBestScore();
  },

  onShow() {
    if (this.data.canvas && !this.data.gameState.isPaused && !this.data.gameState.isGameOver) {
      this.startGameLoop();
    }
  },

  onHide() {
    this.stopGameLoop();
  },

  onUnload() {
    this.stopGameLoop();
    // 清理定时器
    if (this.moveTimer) {
      clearTimeout(this.moveTimer);
      this.moveTimer = null;
    }
    // 清理广告资源
    if (this.data.rewardedVideoAd) {
      this.data.rewardedVideoAd.destroy();
    }
    // 清理canvas引用
    this.data.canvas = null;
    this.data.ctx = null;
  },

  // 初始化游戏
  initGame() {
    this.setData({
      gameState: {
        bubbles: this.generateBubbles(),
        shooter: { x: 200, y: 550, color: this.getRandomColor() },
        nextBubble: { color: this.getRandomColor() },
        score: 0,
        level: 1,
        isPaused: false,
        isGameOver: false,
        shootingBubble: null
      },
      touchState: {
        isTouch: false,
        startX: 0,
        startY: 0
      }
    });
    
    // 标记需要重绘
    this.needsRedraw = true;
    this.lastAimAngle = undefined;
    
    this.initCanvas();
  },

  // 初始化Canvas
  initCanvas() {
    const query = wx.createSelectorQuery().in(this);
    query.select('#gameCanvas')
      .fields({ node: true, size: true })
      .exec((res) => {
        if (res[0]) {
          const canvas = res[0].node;
          const ctx = canvas.getContext('2d');
          
          const dpr = wx.getSystemInfoSync().pixelRatio;
          canvas.width = res[0].width * dpr;
          canvas.height = res[0].height * dpr;
          ctx.scale(dpr, dpr);
          
          this.setData({
            canvas: canvas,
            ctx: ctx
          });
          
          this.newGame();
        }
      });
  },

  // 开始新游戏
  newGame() {
    const gameState = {
      bubbles: [],
      shooter: { x: 200, y: SHOOTER_Y, angle: 0 },
      currentBubble: this.createRandomBubble(),
      nextBubble: this.createRandomBubble(),
      shootingBubble: null,
      score: 0,
      level: 1,
      shots: 0,
      maxShots: 0,
      isPaused: false,
      isGameOver: false
    };
    
    this.setData({
      gameState: gameState,
      nextBubbleColor: gameState.nextBubble.color,
      showLevelComplete: false
    });
    
    this.initLevel();
    this.startGameLoop();
  },

  // 初始化关卡
  initLevel() {
    const bubbles = [];
    const colors = this.getAvailableColors();
    
    // 生成初始泡泡布局
    for (let row = 0; row < Math.min(6 + this.data.gameState.level, ROWS - 2); row++) {
      for (let col = 0; col < COLS; col++) {
        if (row % 2 === 1 && col === COLS - 1) continue;
        
        if (Math.random() < 0.8) {
          bubbles.push({
            row: row,
            col: col,
            color: colors[Math.floor(Math.random() * colors.length)],
            x: this.getBubbleX(col, row),
            y: this.getBubbleY(row)
          });
        }
      }
    }
    
    this.setData({
      'gameState.bubbles': bubbles
    });
  },

  // 获取可用颜色
  getAvailableColors() {
    const usedColors = new Set();
    this.data.gameState.bubbles.forEach(bubble => {
      usedColors.add(bubble.color);
    });
    
    const availableColors = Array.from(usedColors);
    if (availableColors.length === 0) {
      return BUBBLE_COLORS.slice(0, Math.min(4 + Math.floor(this.data.gameState.level / 2), BUBBLE_COLORS.length));
    }
    
    return availableColors;
  },

  // 创建随机泡泡
  createRandomBubble() {
    const colors = this.getAvailableColors();
    return {
      color: colors[Math.floor(Math.random() * colors.length)],
      x: 200,
      y: SHOOTER_Y
    };
  },

  // 获取泡泡X坐标
  getBubbleX(col, row) {
    const offsetX = (row % 2 === 1) ? BUBBLE_RADIUS : 0;
    return col * (BUBBLE_RADIUS * 2) + BUBBLE_RADIUS + offsetX;
  },

  // 获取泡泡Y坐标
  getBubbleY(row) {
    return row * (BUBBLE_RADIUS * 1.8) + BUBBLE_RADIUS;
  },

  // 游戏循环
  startGameLoop() {
    if (this.data.animationId) return;
    
    const gameLoop = () => {
      this.update();
      this.render();
      if (this.data.canvas) {
        this.data.animationId = this.data.canvas.requestAnimationFrame(gameLoop);
      }
    };
    
    if (this.data.canvas) {
      this.data.animationId = this.data.canvas.requestAnimationFrame(gameLoop);
    }
  },

  stopGameLoop() {
    if (this.data.animationId && this.data.canvas) {
      this.data.canvas.cancelAnimationFrame(this.data.animationId);
      this.data.animationId = null;
    }
  },

  // 更新游戏状态
  update() {
    if (this.data.gameState.isPaused || this.data.gameState.isGameOver) return;
    
    this.updateShootingBubble();
  },

  // 更新发射中的泡泡
  updateShootingBubble() {
    const shootingBubble = this.data.gameState.shootingBubble;
    if (!shootingBubble) return;
    
    // 更新位置
    shootingBubble.x += shootingBubble.vx;
    shootingBubble.y += shootingBubble.vy;
    
    // 边界反弹
    if (shootingBubble.x <= BUBBLE_RADIUS || shootingBubble.x >= 400 - BUBBLE_RADIUS) {
      shootingBubble.vx = -shootingBubble.vx;
      shootingBubble.x = Math.max(BUBBLE_RADIUS, Math.min(400 - BUBBLE_RADIUS, shootingBubble.x));
      this.playCollisionSound();
    }
    
    // 检查碰撞
    if (this.checkCollision(shootingBubble)) {
      this.attachBubble(shootingBubble);
      this.setData({
        'gameState.shootingBubble': null
      });
      
      // 检查匹配
      setTimeout(() => {
        this.checkMatches();
        this.checkGameState();
      }, 100);
    }
  },

  // 检查碰撞
  checkCollision(shootingBubble) {
    // 检查顶部边界
    if (shootingBubble.y <= BUBBLE_RADIUS) {
      return true;
    }
    
    // 检查与其他泡泡的碰撞
    for (let bubble of this.data.gameState.bubbles) {
      const dx = shootingBubble.x - bubble.x;
      const dy = shootingBubble.y - bubble.y;
      const distance = Math.sqrt(dx * dx + dy * dy);
      
      if (distance < BUBBLE_RADIUS * 2) {
        this.playCollisionSound();
        return true;
      }
    }
    
    return false;
  },

  // 附加泡泡到网格
  attachBubble(shootingBubble) {
    let bestRow = 0;
    let bestCol = 0;
    let minDistance = Infinity;
    
    // 找到最近的网格位置
    for (let row = 0; row < ROWS; row++) {
      const maxCol = (row % 2 === 1) ? COLS - 1 : COLS;
      for (let col = 0; col < maxCol; col++) {
        const gridX = this.getBubbleX(col, row);
        const gridY = this.getBubbleY(row);
        
        const dx = shootingBubble.x - gridX;
        const dy = shootingBubble.y - gridY;
        const distance = Math.sqrt(dx * dx + dy * dy);
        
        if (distance < minDistance) {
          // 检查该位置是否已被占用
          const occupied = this.data.gameState.bubbles.some(b => b.row === row && b.col === col);
          if (!occupied) {
            minDistance = distance;
            bestRow = row;
            bestCol = col;
          }
        }
      }
    }
    
    // 添加新泡泡
    const newBubble = {
      row: bestRow,
      col: bestCol,
      color: shootingBubble.color,
      x: this.getBubbleX(bestCol, bestRow),
      y: this.getBubbleY(bestRow)
    };
    
    const bubbles = [...this.data.gameState.bubbles, newBubble];
    this.setData({
      'gameState.bubbles': bubbles
    });
  },

  // 检查匹配
  checkMatches() {
    const bubbles = this.data.gameState.bubbles;
    const visited = new Set();
    const toRemove = [];
    
    for (let bubble of bubbles) {
      const key = `${bubble.row}-${bubble.col}`;
      if (visited.has(key)) continue;
      
      const group = this.findConnectedGroup(bubble.row, bubble.col, bubble.color, visited);
      if (group.length >= 3) {
        toRemove.push(...group);
      }
    }
    
    if (toRemove.length > 0) {
      this.playPopSound();
      this.removeBubbles(toRemove);
      this.removeFloatingBubbles();
      
      // 更新分数
      const points = toRemove.length * 10 * this.data.gameState.level;
      this.setData({
        'gameState.score': this.data.gameState.score + points
      });
    }
    
    // 准备下一发
    this.nextShot();
  },

  // 查找连接的同色泡泡组
  findConnectedGroup(startRow, startCol, color, globalVisited) {
    const group = [];
    const stack = [{ row: startRow, col: startCol }];
    const localVisited = new Set();
    
    while (stack.length > 0) {
      const { row, col } = stack.pop();
      const key = `${row}-${col}`;
      
      if (localVisited.has(key) || globalVisited.has(key)) continue;
      
      const bubble = this.data.gameState.bubbles.find(b => b.row === row && b.col === col);
      if (!bubble || bubble.color !== color) continue;
      
      localVisited.add(key);
      globalVisited.add(key);
      group.push(bubble);
      
      // 检查邻居
      const neighbors = this.getNeighbors(row, col);
      for (let neighbor of neighbors) {
        stack.push(neighbor);
      }
    }
    
    return group;
  },

  // 获取邻居位置
  getNeighbors(row, col) {
    const neighbors = [];
    const isOddRow = row % 2 === 1;
    
    const directions = isOddRow ? [
      [-1, 0], [-1, 1], [0, -1], [0, 1], [1, 0], [1, 1]
    ] : [
      [-1, -1], [-1, 0], [0, -1], [0, 1], [1, -1], [1, 0]
    ];
    
    for (let [dr, dc] of directions) {
      const newRow = row + dr;
      const newCol = col + dc;
      
      if (newRow >= 0 && newRow < ROWS && newCol >= 0) {
        const maxCol = (newRow % 2 === 1) ? COLS - 1 : COLS;
        if (newCol < maxCol) {
          neighbors.push({ row: newRow, col: newCol });
        }
      }
    }
    
    return neighbors;
  },

  // 移除泡泡
  removeBubbles(toRemove) {
    const bubbles = this.data.gameState.bubbles.filter(bubble => 
      !toRemove.some(remove => remove.row === bubble.row && remove.col === bubble.col)
    );
    
    this.setData({
      'gameState.bubbles': bubbles
    });
  },

  // 移除悬空泡泡
  removeFloatingBubbles() {
    const bubbles = this.data.gameState.bubbles;
    const connected = new Set();
    
    // 标记与顶部连接的泡泡
    for (let bubble of bubbles) {
      if (bubble.row === 0) {
        this.markConnected(bubble.row, bubble.col, connected);
      }
    }
    
    // 移除未连接的泡泡
    const remainingBubbles = bubbles.filter(bubble => {
      const key = `${bubble.row}-${bubble.col}`;
      return connected.has(key);
    });
    
    const removedCount = bubbles.length - remainingBubbles.length;
    if (removedCount > 0) {
      this.setData({
        'gameState.bubbles': remainingBubbles,
        'gameState.score': this.data.gameState.score + removedCount * 5
      });
    }
  },

  // 标记连接的泡泡
  markConnected(row, col, connected) {
    const key = `${row}-${col}`;
    if (connected.has(key)) return;
    
    const bubble = this.data.gameState.bubbles.find(b => b.row === row && b.col === col);
    if (!bubble) return;
    
    connected.add(key);
    
    const neighbors = this.getNeighbors(row, col);
    for (let neighbor of neighbors) {
      this.markConnected(neighbor.row, neighbor.col, connected);
    }
  },

  // 准备下一发
  nextShot() {
    const gameState = this.data.gameState;
    gameState.currentBubble = gameState.nextBubble;
    gameState.nextBubble = this.createRandomBubble();
    
    this.setData({
      gameState: gameState,
      nextBubbleColor: gameState.nextBubble.color
    });
  },

  // 检查游戏状态
  checkGameState() {
    // 检查是否获胜
    if (this.data.gameState.bubbles.length === 0) {
      this.levelComplete();
      return;
    }
    
    // 检查是否失败
    const maxRow = Math.max(...this.data.gameState.bubbles.map(b => b.row));
    if (maxRow >= ROWS - 3) {
      this.gameOver();
    }
  },

  // 关卡完成
  levelComplete() {
    const levelScore = this.data.gameState.score;
    const bonusScore = this.data.gameState.level * 100;
    
    this.setData({
      showLevelComplete: true,
      levelScore: levelScore,
      bonusScore: bonusScore,
      'gameState.score': levelScore + bonusScore
    });
  },

  // 下一关
  nextLevel() {
    this.setData({
      showLevelComplete: false,
      'gameState.level': this.data.gameState.level + 1
    });
    
    this.initLevel();
  },

  // 游戏结束
  gameOver() {
    this.stopGameLoop();
    this.setData({
      'gameState.isGameOver': true
    });
    // 提交分数到排行榜
    this.submitScore();
  },

  // 再玩一次
  playAgain() {
    this.newGame();
  },

  // 重新开始
  restartGame() {
    this.newGame();
  },

  // 暂停/继续游戏
  togglePause() {
    const isPaused = !this.data.gameState.isPaused;
    this.setData({
      'gameState.isPaused': isPaused
    });
    
    if (isPaused) {
      this.stopGameLoop();
    } else {
      this.startGameLoop();
    }
  },

  // 显示帮助
  showHelp() {
    this.setData({
      showHelpModal: true
    });
  },

  // 隐藏帮助
  hideHelp() {
    this.setData({
      showHelpModal: false
    });
  },

  // 切换语言
  switchLanguage(e) {
    const lang = e.currentTarget.dataset.lang;
    this.setData({
      currentLanguage: lang,
      texts: TEXTS[lang]
    });
  },

  // 返回首页
  backToIndex() {
    wx.navigateBack();
  },

  // 触摸事件处理（优化版本）
  handleTouchStart(e) {
    if (this.data.gameState.isPaused || this.data.gameState.isGameOver || this.data.gameState.shootingBubble) {
      return;
    }
    
    const touch = e.touches[0];
    this.data.touchState = {
      isTouch: true,
      startX: touch.x,
      startY: touch.y
    };
  },

  handleTouchMove(e) {
    if (!this.data.touchState.isTouch) return;
    
    const touch = e.touches[0];
    // 防抖处理，减少不必要的计算
    if (this.moveTimer) {
      clearTimeout(this.moveTimer);
    }
    this.moveTimer = setTimeout(() => {
      // 这里可以添加瞄准线的实时更新
      this.updateAimLine(touch.x, touch.y);
    }, 16); // 约60fps
  },

  handleTouchEnd(e) {
    if (!this.data.touchState.isTouch || this.data.gameState.shootingBubble) return;
    
    const touch = e.changedTouches[0];
    this.shootBubble(touch.x, touch.y);
    
    this.data.touchState.isTouch = false;
    
    if (this.moveTimer) {
      clearTimeout(this.moveTimer);
      this.moveTimer = null;
    }
  },

  // 更新瞄准线（性能优化）
  updateAimLine(targetX, targetY) {
    // 只在需要时更新瞄准线，避免频繁的setData调用
    const shooter = this.data.gameState.shooter;
    const dx = targetX - shooter.x;
    const dy = targetY - shooter.y;
    const angle = Math.atan2(dy, dx);
    
    if (Math.abs(angle - this.lastAimAngle) > 0.1) {
      this.lastAimAngle = angle;
      // 这里可以直接在canvas上绘制瞄准线，而不是通过setData
    }
  },

  // 发射泡泡
  shootBubble(targetX, targetY) {
    if (!this.data.gameState.currentBubble || this.data.gameState.shootingBubble) return;
    
    const shooter = this.data.gameState.shooter;
    const dx = targetX - shooter.x;
    const dy = targetY - shooter.y;
    const distance = Math.sqrt(dx * dx + dy * dy);
    
    if (distance === 0) return;
    
    const shootingBubble = {
      x: shooter.x,
      y: shooter.y,
      color: this.data.gameState.currentBubble.color,
      vx: (dx / distance) * BUBBLE_SPEED,
      vy: (dy / distance) * BUBBLE_SPEED
    };
    
    this.setData({
      'gameState.shootingBubble': shootingBubble,
      'gameState.shots': this.data.gameState.shots + 1
    });
  },

  // 渲染游戏（性能优化版本）
  render() {
    if (!this.data.ctx) return;
    
    const ctx = this.data.ctx;
    
    // 只在需要时清除画布
    if (this.needsRedraw) {
      ctx.clearRect(0, 0, 400, 600);
      this.drawBackground(ctx);
      this.drawBubbles(ctx);
      this.needsRedraw = false;
    }
    
    // 总是绘制动态元素
    this.drawShooter(ctx);
    
    if (this.data.gameState.shootingBubble) {
      this.drawBubble(ctx, this.data.gameState.shootingBubble.x, this.data.gameState.shootingBubble.y, this.data.gameState.shootingBubble.color);
    }
    
    // 绘制瞄准线
    if (this.data.touchState.isTouch && this.lastAimAngle !== undefined) {
      this.drawAimLine(ctx);
    }
  },

  // 绘制背景
  drawBackground(ctx) {
    const gradient = ctx.createLinearGradient(0, 0, 0, 600);
    gradient.addColorStop(0, '#87CEEB');
    gradient.addColorStop(1, '#E0F6FF');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 400, 600);
  },

  // 绘制泡泡
  drawBubbles(ctx) {
    for (let bubble of this.data.gameState.bubbles) {
      this.drawBubble(ctx, bubble.x, bubble.y, bubble.color);
    }
  },

  // 绘制单个泡泡
  drawBubble(ctx, x, y, color) {
    ctx.save();
    
    // 主泡泡
    ctx.beginPath();
    ctx.arc(x, y, BUBBLE_RADIUS, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    
    // 边框
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    ctx.stroke();
    
    // 高光效果
    const gradient = ctx.createRadialGradient(x - 5, y - 5, 0, x - 5, y - 5, BUBBLE_RADIUS);
    gradient.addColorStop(0, 'rgba(255, 255, 255, 0.6)');
    gradient.addColorStop(0.3, 'rgba(255, 255, 255, 0.2)');
    gradient.addColorStop(1, 'rgba(255, 255, 255, 0)');
    
    ctx.beginPath();
    ctx.arc(x, y, BUBBLE_RADIUS, 0, Math.PI * 2);
    ctx.fillStyle = gradient;
    ctx.fill();
    
    ctx.restore();
  },

  // 绘制瞄准线
  drawAimLine(ctx) {
    const shooter = this.data.gameState.shooter;
    const lineLength = 100;
    const endX = shooter.x + Math.cos(this.lastAimAngle) * lineLength;
    const endY = shooter.y + Math.sin(this.lastAimAngle) * lineLength;
    
    ctx.beginPath();
    ctx.moveTo(shooter.x, shooter.y);
    ctx.lineTo(endX, endY);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 5]);
    ctx.stroke();
    ctx.setLineDash([]);
  },

  // 绘制发射器
  drawShooter(ctx) {
    const shooter = this.data.gameState.shooter;
    
    if (this.data.gameState.currentBubble) {
      this.drawBubble(ctx, shooter.x, shooter.y, this.data.gameState.currentBubble.color);
    }
  },

  // 播放碰撞音效
  playCollisionSound() {
    // 小程序中可以使用 wx.createInnerAudioContext() 播放音效
    // 这里暂时省略，可以后续添加
  },

  // 播放消除音效
  playPopSound() {
    // 小程序中可以使用 wx.createInnerAudioContext() 播放音效
    // 这里暂时省略，可以后续添加
  },

  // 初始化激励视频广告
  initRewardedVideoAd() {
    // 检查是否支持激励视频广告
    if (wx.createRewardedVideoAd) {
      const rewardedVideoAd = wx.createRewardedVideoAd({
        adUnitId: 'adunit-rewardvideo-xxxxxxxx' // 替换为真实的广告位ID
      });
      
      this.setData({
        rewardedVideoAd: rewardedVideoAd
      });
      
      // 监听广告关闭事件
      rewardedVideoAd.onClose((res) => {
        if (res && res.isEnded) {
          // 用户看完广告，给予奖励
          this.handleAdReward();
        } else {
          // 用户中途关闭广告
          wx.showToast({
            title: '观看完整广告才能获得奖励',
            icon: 'none'
          });
        }
      });
      
      // 监听广告加载失败
      rewardedVideoAd.onError((err) => {
        console.error('激励视频广告加载失败', err);
        wx.showToast({
          title: '广告加载失败',
          icon: 'none'
        });
      });
    }
  },

  // 显示激励视频广告
  showRewardedVideoAd() {
    if (!this.data.canRevive) {
      wx.showToast({
        title: '每局游戏只能复活一次',
        icon: 'none'
      });
      return;
    }
    
    if (this.data.rewardedVideoAd) {
      this.data.rewardedVideoAd.show().catch(() => {
        // 广告显示失败，先加载再显示
        this.data.rewardedVideoAd.load()
          .then(() => this.data.rewardedVideoAd.show())
          .catch(err => {
            console.error('激励视频广告显示失败', err);
            wx.showToast({
              title: '广告暂时无法显示',
              icon: 'none'
            });
          });
      });
    } else {
      wx.showToast({
        title: '广告功能暂不可用',
        icon: 'none'
      });
    }
  },

  // 处理广告奖励
  handleAdReward() {
    // 复活玩家
    this.setData({
      'gameState.isGameOver': false,
      'gameState.isPaused': false,
      canRevive: false
    });
    
    // 清除一些底部的泡泡，给玩家更多机会
    const bubbles = this.data.gameState.bubbles;
    const filteredBubbles = bubbles.filter(bubble => bubble.row < ROWS - 3);
    
    this.setData({
      'gameState.bubbles': filteredBubbles
    });
    
    // 重新开始游戏循环
    this.startGameLoop();
    
    wx.showToast({
      title: '复活成功！',
      icon: 'success'
    });
  },

  // 分享功能
  onShareAppMessage() {
    return {
      title: `我在泡泡龙游戏中得了${this.data.gameState.score}分！`,
      path: '/pages/bubble/bubble',
      imageUrl: '/images/bubble-share.png' // 分享图片
    };
  },

  // 分享到朋友圈
  onShareTimeline() {
    return {
      title: `泡泡龙游戏 - 我得了${this.data.gameState.score}分！`,
      imageUrl: '/images/bubble-share.png'
    };
  },

  // 显示排行榜
  showRankList() {
    this.setData({
      showRankModal: true
    });
    this.loadRankData();
  },

  // 隐藏排行榜
  hideRankModal() {
    this.setData({
      showRankModal: false
    });
  },

  // 切换排行榜标签
  switchRankTab(e) {
    const tab = e.currentTarget.dataset.tab;
    this.setData({
      rankTab: tab
    });
    this.loadRankData();
  },

  // 加载排行榜数据
  loadRankData() {
    // 模拟排行榜数据，实际应用中应该从服务器获取
    const mockData = {
      today: [
        { nickname: '泡泡大师', score: 15800, level: 12, avatar: '' },
        { nickname: '消除达人', score: 12600, level: 10, avatar: '' },
        { nickname: '彩虹射手', score: 11200, level: 9, avatar: '' },
        { nickname: '泡泡猎人', score: 9800, level: 8, avatar: '' },
        { nickname: '色彩专家', score: 8500, level: 7, avatar: '' }
      ],
      week: [
        { nickname: '周冠军', score: 28900, level: 18, avatar: '' },
        { nickname: '泡泡之王', score: 25600, level: 16, avatar: '' },
        { nickname: '消除王者', score: 22300, level: 14, avatar: '' },
        { nickname: '彩球高手', score: 19800, level: 13, avatar: '' },
        { nickname: '射击精英', score: 17200, level: 11, avatar: '' }
      ],
      all: [
        { nickname: '传奇玩家', score: 45600, level: 25, avatar: '' },
        { nickname: '泡泡神话', score: 42100, level: 23, avatar: '' },
        { nickname: '终极大师', score: 38800, level: 21, avatar: '' },
        { nickname: '无敌射手', score: 35500, level: 19, avatar: '' },
        { nickname: '完美消除', score: 32200, level: 17, avatar: '' }
      ]
    };

    this.setData({
      rankList: mockData[this.data.rankTab] || [],
      myRank: Math.floor(Math.random() * 50) + 1,
      myBestScore: Math.max(this.data.gameState.score, this.data.myBestScore)
    });
  },

  // 提交分数到排行榜
  submitScore() {
    // 实际应用中应该调用服务器API提交分数
    const score = this.data.gameState.score;
    const level = this.data.gameState.level;
    
    // 这里可以调用云函数或服务器API
    console.log('提交分数:', { score, level });
    
    // 更新本地最高分
    if (score > this.data.myBestScore) {
      this.setData({
        myBestScore: score
      });
      
      // 可以存储到本地存储
      wx.setStorageSync('bubble_best_score', score);
    }
  },

  // 加载本地最高分
  loadBestScore() {
    try {
      const bestScore = wx.getStorageSync('bubble_best_score') || 0;
      this.setData({
        myBestScore: bestScore
      });
    } catch (e) {
      console.error('加载最高分失败:', e);
    }
  }
});