/* game.js - メインゲームロジックおよびコントロール */

class Game {
    constructor() {
        this.canvas = document.getElementById('game-canvas');
        this.ctx = this.canvas.getContext('2d');
        
        this.dungeon = null;
        this.overlord = null;
        this.monsters = [];
        this.heroes = [];
        this.projectiles = []; // 遠距離攻撃の弾
        
        // プレイヤーのステータス
        this.digPower = 400;
        this.maxDigPower = 400;
        this.score = 0;
        this.wave = 1;
        this.gameState = 'start'; // 'start', 'playing', 'gameover', 'victory'
        
        // 勇者侵入タイマー
        this.heroTimerMax = 1800; // 30秒 (60fps)
        this.heroTimer = this.heroTimerMax;
        
        // 入力管理
        this.selectedTool = 'dig'; // 'dig', 'poke', 'move'
        this.isMouseDown = false;
        this.lastDigCell = { col: -1, row: -1 };
        
        // 魔王移動用の選択状態
        this.movingOverlord = false;

        // ホバー中のグリッド座標
        this.hoverCol = -1;
        this.hoverRow = -1;

        this.initUI();
    }

    // ゲームの初期化
    initGame() {
        this.dungeon = new Dungeon();
        
        // 魔王を最下層の中央付近に初期配置
        const startCol = Math.floor(this.dungeon.cols / 2);
        const startRow = this.dungeon.rows - 2;
        this.dungeon.grid[startRow][startCol].type = 'empty';
        this.dungeon.grid[startRow][startCol].isDug = true;
        this.overlord = new Overlord(this.dungeon, startCol, startRow);
        
        this.monsters = [];
        this.heroes = [];
        this.projectiles = [];
        
        this.digPower = 400;
        this.maxDigPower = 400;
        this.score = 0;
        this.wave = 1;
        this.heroTimer = this.heroTimerMax;
        this.gameState = 'playing';
        this.movingOverlord = false;
        
        // 初期のログをクリアして追加
        const logContent = document.getElementById('log-content');
        logContent.innerHTML = '';
        this.addLog('ダンジョンの作成を開始しました。魔王様を安全な場所に配置してください。', 'system');
        this.addLog('養分（緑）や魔分（紫）を含んだ土を掘ると魔物が誕生します。', 'system');

        this.updateUI();
    }

    // UIイベントの設定
    initUI() {
        // ガイドモーダルの開閉
        const guideModal = document.getElementById('guide-modal');
        document.getElementById('open-guide-btn').addEventListener('click', () => {
            guideModal.classList.add('active');
        });
        document.getElementById('close-guide-btn').addEventListener('click', () => {
            guideModal.classList.remove('active');
        });
        guideModal.addEventListener('click', (e) => {
            if (e.target === guideModal) {
                guideModal.classList.remove('active');
            }
        });

        // スタートボタン
        document.getElementById('start-btn').addEventListener('click', () => {
            document.getElementById('game-overlay').classList.remove('active');
            this.initGame();
        });

        // ツール選択ボタン
        const toolButtons = document.querySelectorAll('.tool-btn');
        toolButtons.forEach(btn => {
            btn.addEventListener('click', (e) => {
                toolButtons.forEach(b => b.classList.remove('active'));
                const tool = btn.getAttribute('data-tool');
                this.selectedTool = tool;
                btn.classList.add('active');
                
                // キャンセル処理
                if (tool !== 'move') {
                    this.movingOverlord = false;
                }
            });
        });

        // キーボードショートカット
        window.addEventListener('keydown', (e) => {
            if (this.gameState !== 'playing') return;
            if (e.key === '1' || e.key === 'd' || e.key === 'D') {
                document.getElementById('tool-dig').click();
            } else if (e.key === '2' || e.key === 'p' || e.key === 'P') {
                document.getElementById('tool-poke').click();
            } else if (e.key === '3' || e.key === 'm' || e.key === 'M') {
                document.getElementById('tool-move').click();
            }
        });

        // マウス操作
        this.canvas.addEventListener('mousedown', (e) => this.handleMouseDown(e));
        this.canvas.addEventListener('mousemove', (e) => this.handleMouseMove(e));
        window.addEventListener('mouseup', () => {
            this.isMouseDown = false;
            this.lastDigCell = { col: -1, row: -1 };
        });

        // タッチ操作（モバイル対応）
        this.canvas.addEventListener('touchstart', (e) => {
            e.preventDefault();
            const touch = e.touches[0];
            this.handleMouseDown(touch);
        });
        this.canvas.addEventListener('touchmove', (e) => {
            e.preventDefault();
            const touch = e.touches[0];
            this.handleMouseMove(touch);
        });
        this.canvas.addEventListener('touchend', () => {
            this.isMouseDown = false;
            this.lastDigCell = { col: -1, row: -1 };
        });
    }

    // キャンバスクリック位置からグリッド座標を計算
    getGridCoords(e) {
        const rect = this.canvas.getBoundingClientRect();
        const scaleX = this.canvas.width / rect.width;
        const scaleY = this.canvas.height / rect.height;
        const x = (e.clientX - rect.left) * scaleX;
        const y = (e.clientY - rect.top) * scaleY;
        const col = Math.floor(x / this.dungeon.cellSize);
        const row = Math.floor(y / this.dungeon.cellSize);
        return { col, row, px: x, py: y };
    }

    handleMouseDown(e) {
        if (this.gameState !== 'playing') return;
        this.isMouseDown = true;
        
        const coords = this.getGridCoords(e);
        this.executeToolAction(coords.col, coords.row, coords.px, coords.py);
    }

    handleMouseMove(e) {
        if (this.gameState !== 'playing') return;
        
        const coords = this.getGridCoords(e);
        this.hoverCol = coords.col;
        this.hoverRow = coords.row;
        
        // 「掘る」ツールのみドラッグで連続実行
        if (this.isMouseDown && this.selectedTool === 'dig') {
            if (coords.col !== this.lastDigCell.col || coords.row !== this.lastDigCell.row) {
                this.executeToolAction(coords.col, coords.row, coords.px, coords.py);
            }
        }
    }

    // ツールアクション実行
    executeToolAction(col, row, px, py) {
        if (!this.dungeon.isValidCoords(col, row)) return;

        const cell = this.dungeon.getCell(col, row);

        if (this.selectedTool === 'dig') {
            // 掘る処理
            if (cell && cell.type !== 'empty') {
                // 消費パワー算出
                const cost = cell.type === 'stone' ? 6 : 1;
                
                if (this.digPower >= cost) {
                    this.digPower -= cost;
                    this.lastDigCell = { col, row };
                    
                    // 掘る実行
                    const result = this.dungeon.dig(col, row);
                    effects.addDigEffect(px, py, result.oldType === 'stone' ? 'stone' : (result.nutrient > 0 ? `nutrient${result.nutrient >= 70 ? 3 : result.nutrient >= 35 ? 2 : 1}` : result.mana > 0 ? `mana${result.mana >= 70 ? 3 : result.mana >= 35 ? 2 : 1}` : 'default'));
                    effects.shake(1.5, 4);

                    // 魔物の誕生
                    if (result.spawnType) {
                        this.spawnMonster(col, row, result.spawnType);
                    }
                    this.updateUI();
                } else {
                    effects.addDamageText(px, py, 'パワー不足！', false);
                }
            }
        } 
        else if (this.selectedTool === 'poke') {
            // つつく処理 (空マスにいる魔物を刺激/間引く)
            const monster = this.getEntityAtCell(col, row);
            if (monster && monster instanceof Monster) {
                effects.addGlowEffect(monster.x, monster.y, '#f1c40f');
                effects.shake(1, 3);
                
                // コケをつついた場合：分裂を促進
                if (monster.type.startsWith('moss')) {
                    monster.satiety += 30; // 養分付与
                    monster.takeDamage(2); // 少しダメージ
                    this.addLog('コケをつついて刺激しました。', 'system');
                } 
                // 幼虫をつついた場合：サナギ化を促進
                else if (monster.type === 'bug_larva') {
                    monster.satiety += 25;
                    monster.takeDamage(4);
                }
                // それ以外の魔物をつついた場合：間引く（ダメージ）
                else {
                    monster.takeDamage(25);
                }
            }
        } 
        else if (this.selectedTool === 'move') {
            // 魔王移動
            if (!this.movingOverlord) {
                // 魔王をクリックして選択
                if (col === this.overlord.col && row === this.overlord.row && this.overlord.state === 'safe') {
                    this.movingOverlord = true;
                    this.addLog('魔王様を選択しました。移動先の通路（空きマス）をクリックしてください。', 'overlord');
                }
            } else {
                // 移動先が空きマスであり、別のキャラがいないこと
                if (cell && cell.type === 'empty' && !this.getEntityAtCell(col, row)) {
                    const cost = 25; // 魔王ワープにはパワー25消費
                    if (this.digPower >= cost) {
                        this.digPower -= cost;
                        effects.addGlowEffect(this.overlord.x, this.overlord.y, '#eccc68');
                        
                        this.overlord.moveToCell(col, row);
                        this.overlord.x = this.overlord.targetX;
                        this.overlord.y = this.overlord.targetY;
                        
                        effects.addGlowEffect(this.overlord.x, this.overlord.y, '#eccc68');
                        this.movingOverlord = false;
                        this.addLog('魔王様を退避させました。', 'overlord');
                        this.updateUI();
                    } else {
                        effects.addDamageText(px, py, 'パワー不足！', false);
                        this.movingOverlord = false;
                    }
                } else {
                    this.movingOverlord = false;
                    this.addLog('そこには移動できません。移動をキャンセルしました。', 'system');
                }
            }
        }
    }

    // 魔物の召喚
    spawnMonster(col, row, type) {
        const monster = new Monster(this.dungeon, col, row, type);
        this.monsters.push(monster);
        
        let monsterName = '魔物';
        if (type.startsWith('moss')) monsterName = 'コケ';
        else if (type.startsWith('bug')) monsterName = 'ダンジョン虫';
        else if (type === 'lizard') monsterName = 'トカゲ男';
        else if (type.startsWith('spirit')) monsterName = '精霊';
        else if (type === 'golem') monsterName = 'ゴーレム';

        this.addLog(`${monsterName}が誕生しました！`, 'monster');
    }

    // 指定セルにいるキャラクターを取得 (コケは除く、移動キャラ優先)
    getEntityAtCell(col, row) {
        // 重なっているモンスター（コケ以外優先）
        for (const mon of this.monsters) {
            if (!mon.isDead && mon.col === col && mon.row === row && !mon.type.startsWith('moss')) {
                return mon;
            }
        }
        // コケ
        for (const mon of this.monsters) {
            if (!mon.isDead && mon.col === col && mon.row === row && mon.type.startsWith('moss')) {
                return mon;
            }
        }
        // 勇者
        for (const hero of this.heroes) {
            if (!hero.isDead && hero.col === col && hero.row === row) {
                return hero;
            }
        }
        return null;
    }

    // 勇者の召喚
    spawnHeroes() {
        this.addLog(`警告：勇者一行が侵入してきました！ (WAVE ${this.wave})`, 'hero');
        effects.shake(8, 25);

        // ウェーブに応じた人数を召喚 (1〜4人)
        const count = Math.min(4, 1 + Math.floor((this.wave - 1) / 2));
        
        for (let i = 0; i < count; i++) {
            // 地上の入り口(上部中央)から召喚
            const startCol = Math.floor(this.dungeon.cols / 2) - 1 + (i % 3);
            const hero = new Hero(this.dungeon, startCol, 0, this.wave);
            // 出現に少しズレを出す
            hero.y -= i * 20; 
            hero.targetY -= i * 20;
            this.heroes.push(hero);
        }
    }

    // ログにメッセージを追加
    addLog(text, type = 'system') {
        const logContent = document.getElementById('log-content');
        const msg = document.createElement('div');
        msg.className = `log-message ${type}`;
        
        // タイムスタンプ風表示
        const time = new Date();
        const timeStr = `${String(time.getMinutes()).padStart(2, '0')}:${String(time.getSeconds()).padStart(2, '0')}`;
        msg.innerHTML = `[${timeStr}] ${text}`;
        
        logContent.appendChild(msg);
        
        // 50件を超えたら古いものを削除
        while (logContent.children.length > 50) {
            logContent.removeChild(logContent.firstChild);
        }

        // 最下部にスクロール
        logContent.scrollTop = logContent.scrollHeight;
    }

    addScore(amount) {
        this.score += amount;
        document.getElementById('current-score').textContent = String(this.score).padStart(5, '0');
    }

    // UIのステータス表示更新
    updateUI() {
        // 掘削パワー
        document.getElementById('dig-power-num').textContent = this.digPower;
        document.getElementById('max-dig-power-num').textContent = this.maxDigPower;
        const digPercent = Math.min(100, (this.digPower / this.maxDigPower) * 100);
        document.getElementById('dig-power-bar').style.width = `${digPercent}%`;

        // 魔王のHP
        const hp = this.overlord ? this.overlord.hp : 100;
        document.getElementById('overlord-hp-num').textContent = hp;
        const hpBar = document.getElementById('overlord-hp-bar');
        hpBar.style.width = `${hp}%`;
        
        hpBar.classList.remove('warning', 'critical');
        if (hp <= 30) {
            hpBar.classList.add('critical');
        } else if (hp <= 60) {
            hpBar.classList.add('warning');
        }

        // 魔王のステータス文言
        const statusText = document.getElementById('overlord-status-text');
        statusText.className = 'status-subtext';
        if (this.overlord) {
            if (this.overlord.state === 'captured') {
                statusText.textContent = '状態: 捕縛！連行されています！';
                statusText.classList.add('state-crit');
            } else {
                // 勇者と同じマップにいるか
                if (this.heroes.length > 0) {
                    statusText.textContent = '状態: 警戒中 (勇者侵入中)';
                    statusText.classList.add('state-warn');
                } else {
                    statusText.textContent = '状態: 安全 (迷宮の奥深く)';
                    statusText.classList.add('state-safe');
                }
            }
        }

        // WAVE数
        document.getElementById('current-wave').textContent = this.wave;

        // タイマー
        const timerPercent = Math.max(0, (this.heroTimer / this.heroTimerMax) * 100);
        document.getElementById('hero-timer-bar').style.width = `${timerPercent}%`;
        
        if (this.heroes.length > 0) {
            document.getElementById('hero-timer').textContent = '交戦中';
        } else {
            document.getElementById('hero-timer').textContent = `${Math.ceil(this.heroTimer / 60)}s`;
        }
    }

    // ゲームオーバー判定
    triggerGameOver() {
        this.gameState = 'gameover';
        
        const overlay = document.getElementById('game-overlay');
        const title = overlay.querySelector('.overlay-title');
        const desc = overlay.querySelector('.overlay-desc');
        const btn = document.getElementById('start-btn');

        title.textContent = 'GAME OVER';
        title.style.background = 'linear-gradient(135deg, #ff4757 0%, #ff6b81 100%)';
        title.style.webkitBackgroundClip = 'text';
        title.style.webkitTextFillColor = 'transparent';
        
        desc.innerHTML = `魔王様が地上に連れ去られてしまいました…<br><br>最終到達WAVE: <span style="color:#00f2fe;font-weight:bold;">${this.wave}</span><br>最終スコア: <span style="color:#00f2fe;font-weight:bold;">${this.score}</span>`;
        btn.textContent = 'もう一度挑戦';
        
        overlay.classList.add('active');
        this.addLog('魔王が地上に連れ去られました。ゲームオーバーです。', 'hero');
    }

    // 毎フレームの更新
    update() {
        // エフェクトの更新（ゲームの状態に関わらずアニメーションさせる）
        effects.update();

        if (this.gameState !== 'playing') return;

        // 魔法弾の更新
        for (let i = this.projectiles.length - 1; i >= 0; i--) {
            const p = this.projectiles[i];
            p.progress += 0.05; // 弾速
            if (p.progress >= 1.0) {
                // 命中エフェクト
                effects.addGlowEffect(p.tx, p.ty, p.color);
                this.projectiles.splice(i, 1);
            }
        }

        // モンスターの更新
        for (let i = this.monsters.length - 1; i >= 0; i--) {
            const mon = this.monsters[i];
            mon.update();
            if (mon.isDead) {
                this.monsters.splice(i, 1);
            }
        }

        // 魔王の更新
        if (this.overlord) {
            this.overlord.update();
        }

        // 勇者の更新
        for (let i = this.heroes.length - 1; i >= 0; i--) {
            const hero = this.heroes[i];
            hero.update();
            if (hero.isDead) {
                this.heroes.splice(i, 1);
                
                // 全滅チェック
                if (this.heroes.length === 0) {
                    this.triggerWaveClear();
                }
            }
        }

        // 勇者侵入タイマーの更新
        if (this.heroes.length === 0) {
            this.heroTimer--;
            if (this.heroTimer <= 0) {
                this.spawnHeroes();
                this.heroTimer = this.heroTimerMax;
            }
        }

        // UI更新（高頻度で更新し数値を追従）
        if (Date.now() % 5 === 0) {
            this.updateUI();
        }
    }

    // ウェーブクリア処理
    triggerWaveClear() {
        this.addLog(`勇者を撃退しました！WAVE ${this.wave} クリア！`, 'system');
        this.addScore(this.wave * 250);
        
        // 報酬：掘削パワーの最大値が上昇し、かつ全回復する
        this.maxDigPower = Math.min(999, this.maxDigPower + 25);
        this.digPower = this.maxDigPower;
        
        this.wave++;
        this.heroTimer = this.heroTimerMax; // タイマーリセット
        
        this.addLog(`破壊神パワーが回復しました！最大値が ${this.maxDigPower} に上昇！`, 'system');
        effects.shake(4, 15);
        this.updateUI();
    }

    // 描画処理
    draw() {
        // キャンバスのクリア
        this.ctx.fillStyle = '#0a0b10';
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

        // 画面揺れの適用
        effects.applyShake(this.ctx);

        // ダンジョン（土）の描画
        if (this.dungeon) {
            this.dungeon.draw(this.ctx);
        }

        // モンスターの描画
        this.monsters.forEach(mon => mon.draw(this.ctx));

        // 魔王の描画
        if (this.overlord) {
            this.overlord.draw(this.ctx);
        }

        // 勇者の描画
        this.heroes.forEach(hero => hero.draw(this.ctx));

        // 魔法弾の描画
        this.projectiles.forEach(p => {
            this.ctx.save();
            const x = p.sx + (p.tx - p.sx) * p.progress;
            const y = p.sy + (p.ty - p.sy) * p.progress;
            this.ctx.fillStyle = p.color;
            this.ctx.shadowBlur = 8;
            this.ctx.shadowColor = p.color;
            this.ctx.beginPath();
            this.ctx.arc(x, y, 4, 0, Math.PI * 2);
            this.ctx.fill();
            this.ctx.restore();
        });

        // エフェクトの描画
        effects.draw(this.ctx);

        // 選択中セルのハイライト & カーソル描画
        this.drawCursorHighlight();

        // 画面揺れの復元
        effects.restoreShake(this.ctx);
    }

    // カーソル位置のハイライト
    drawCursorHighlight() {
        if (this.gameState !== 'playing') return;
        if (!this.dungeon.isValidCoords(this.hoverCol, this.hoverRow)) return;

        const cs = this.dungeon.cellSize;
        const x = this.hoverCol * cs;
        const y = this.hoverRow * cs;

        this.ctx.save();
        
        // 選択ツールに応じたネオンハイライト
        let color = 'rgba(0, 242, 254, 0.4)'; // デフォルト: 水色
        if (this.selectedTool === 'dig') {
            color = 'rgba(255, 159, 67, 0.5)'; // 掘る: オレンジ
        } else if (this.selectedTool === 'poke') {
            color = 'rgba(46, 213, 115, 0.5)'; // つつく: 緑
        } else if (this.selectedTool === 'move') {
            color = 'rgba(165, 94, 234, 0.5)'; // 魔王移動: 紫
        }

        // 魔王移動中のガイドライン描画
        if (this.selectedTool === 'move' && this.movingOverlord) {
            color = 'rgba(255, 211, 44, 0.6)'; // 魔王移動中: 金
            
            const ox = this.overlord.col * cs + cs/2;
            const oy = this.overlord.row * cs + cs/2;
            
            this.ctx.strokeStyle = 'rgba(255, 211, 44, 0.4)';
            this.ctx.lineWidth = 1.5;
            this.ctx.setLineDash([4, 4]);
            this.ctx.beginPath();
            this.ctx.moveTo(ox, oy);
            this.ctx.lineTo(x + cs/2, y + cs/2);
            this.ctx.stroke();
        }

        // ハイライト枠の描画
        this.ctx.strokeStyle = color;
        this.ctx.lineWidth = 2;
        this.ctx.shadowBlur = 8;
        this.ctx.shadowColor = color;
        this.ctx.strokeRect(x + 1, y + 1, cs - 2, cs - 2);

        this.ctx.restore();
    }
}

// ゲームインスタンスを作成
const game = new Game();

// ループの駆動
function gameLoop() {
    game.update();
    game.draw();
    requestAnimationFrame(gameLoop);
}

// ループ開始
gameLoop();
