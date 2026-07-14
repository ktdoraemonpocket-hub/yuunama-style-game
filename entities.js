/* entities.js - ゲームキャラクター（魔王、魔物、勇者）の定義 */

// 全キャラクターのベースクラス
class Entity {
    constructor(dungeon, col, row, type) {
        this.dungeon = dungeon;
        this.col = col;
        this.row = row;
        this.type = type;
        
        const cs = dungeon.cellSize;
        this.x = col * cs + cs / 2;
        this.y = row * cs + cs / 2;
        this.targetX = this.x;
        this.targetY = this.y;
        
        this.hp = 100;
        this.maxHp = 100;
        this.speed = 1.5;
        this.isDead = false;
        
        this.animFrame = 0;
        this.animTimer = 0;
    }

    // グリッド位置からピクセル目標位置を設定して移動
    moveToCell(col, row) {
        this.col = col;
        this.row = row;
        const cs = this.dungeon.cellSize;
        this.targetX = col * cs + cs / 2;
        this.targetY = row * cs + cs / 2;
    }

    // 毎フレームの座標補間 (Lerp)
    updateMovement() {
        const dx = this.targetX - this.x;
        const dy = this.targetY - this.y;
        const dist = Math.sqrt(dx * dx + dy * dy);

        if (dist > this.speed) {
            this.x += (dx / dist) * this.speed;
            this.y += (dy / dist) * this.speed;
            return false; // 移動中
        } else {
            this.x = this.targetX;
            this.y = this.targetY;
            return true; // 目標に到達
        }
    }

    takeDamage(amount) {
        if (this.isDead) return;
        this.hp = Math.max(0, this.hp - amount);
        effects.addDamageText(this.x, this.y - 15, amount, this instanceof Hero);
        
        if (this.hp <= 0) {
            this.die();
        }
    }

    die() {
        this.isDead = true;
    }

    update() {
        this.animTimer++;
        if (this.animTimer > 15) {
            this.animFrame = (this.animFrame + 1) % 4;
            this.animTimer = 0;
        }
    }
}

// ==========================================
// 魔王 (Overlord)
// ==========================================
class Overlord extends Entity {
    constructor(dungeon, col, row) {
        super(dungeon, col, row, 'overlord');
        this.hp = 100;
        this.maxHp = 100;
        this.speed = 2.0; // 連行される時の速度
        this.state = 'safe'; // 'safe', 'captured'
        this.capturedBy = null;
    }

    update() {
        super.update();
        
        if (this.state === 'captured' && this.capturedBy) {
            if (this.capturedBy.isDead) {
                // 勇者が倒されたら解放される
                this.state = 'safe';
                this.capturedBy = null;
                effects.addHealText(this.x, this.y - 20, '魔王解放！', '#ffd32c');
                game.addLog('魔王が勇者から解放されました！', 'overlord');
            } else {
                // 連行する勇者の少し後ろを追従
                const cs = this.dungeon.cellSize;
                // 勇者の座標に追従
                this.x = this.capturedBy.x;
                this.y = this.capturedBy.y;
                this.col = Math.floor(this.x / cs);
                this.row = Math.floor(this.y / cs);
            }
        }
    }

    draw(ctx) {
        ctx.save();
        
        // 浮遊アニメーション
        const hover = Math.sin(Date.now() * 0.005) * 4;
        const drawX = this.x;
        const drawY = this.y + hover;
        const r = 16;

        // ネオンの光
        ctx.shadowBlur = 15;
        ctx.shadowColor = '#eccc68';

        // マント
        ctx.fillStyle = '#7d5fff';
        ctx.beginPath();
        ctx.moveTo(drawX - r, drawY);
        ctx.lineTo(drawX + r, drawY);
        ctx.lineTo(drawX + r + 5, drawY + r + 8);
        ctx.lineTo(drawX - r - 5, drawY + r + 8);
        ctx.closePath();
        ctx.fill();

        // 本体（黒い球体）
        ctx.fillStyle = '#1e1f29';
        ctx.strokeStyle = '#eccc68';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(drawX, drawY, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // 王冠
        ctx.fillStyle = '#ffb142';
        ctx.beginPath();
        ctx.moveTo(drawX - 10, drawY - r + 2);
        ctx.lineTo(drawX - 12, drawY - r - 8);
        ctx.lineTo(drawX - 4, drawY - r - 2);
        ctx.lineTo(drawX, drawY - r - 10); // 中央のツノ
        ctx.lineTo(drawX + 4, drawY - r - 2);
        ctx.lineTo(drawX + 12, drawY - r - 8);
        ctx.lineTo(drawX + 10, drawY - r + 2);
        ctx.closePath();
        ctx.fill();

        // 悪そうな赤い目
        ctx.fillStyle = '#ff4757';
        ctx.beginPath();
        // 左目
        ctx.moveTo(drawX - 9, drawY - 4);
        ctx.lineTo(drawX - 2, drawY - 2);
        ctx.lineTo(drawX - 8, drawY);
        ctx.closePath();
        ctx.fill();
        // 右目
        ctx.beginPath();
        ctx.moveTo(drawX + 9, drawY - 4);
        ctx.lineTo(drawX + 2, drawY - 2);
        ctx.lineTo(drawX + 8, drawY);
        ctx.closePath();
        ctx.fill();

        ctx.restore();
        
        // 連行中のエフェクト
        if (this.state === 'captured') {
            ctx.save();
            ctx.strokeStyle = '#ff4757';
            ctx.lineWidth = 2;
            ctx.setLineDash([4, 4]);
            ctx.beginPath();
            ctx.arc(this.x, this.y, 25, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
        }
    }
}

// ==========================================
// 魔物クラス (Monster)
// ==========================================
class Monster extends Entity {
    constructor(dungeon, col, row, type) {
        super(dungeon, col, row, type);
        this.lifespan = 1800; // 30秒 (60fps)
        this.satiety = 50;     // 満腹度 (0 - 100)
        this.atk = 5;
        this.atkCooldown = 0;
        this.atkRate = 60; // 1秒に1回
        
        this.targetHero = null;

        // コケの移動方向と吸収・放出フェーズの初期化
        this.dir = { c: 0, r: 0 };
        this.phase = 'absorb'; // 'absorb' or 'release'

        this.initParams();
    }

    initParams() {
        // 魔物の種類別初期パラメータ
        switch (this.type) {
            case 'moss1':
                this.hp = this.maxHp = 15;
                this.speed = 0.4; // 移動速度
                this.lifespan = 1200;
                break;
            case 'moss2':
                this.hp = this.maxHp = 35;
                this.speed = 0.5;
                this.lifespan = 1800;
                break;
            case 'moss3':
                this.hp = this.maxHp = 70;
                this.speed = 0.6;
                this.lifespan = 2400;
                break;
            case 'bug_larva':
                this.hp = this.maxHp = 25;
                this.speed = 0.8;
                this.lifespan = 1500;
                this.atk = 2;
                break;
            case 'bug_pupa':
                this.hp = this.maxHp = 50;
                this.speed = 0; // 動けないサナギ
                this.lifespan = 300; // 5秒で羽化
                break;
            case 'bug_fly':
                this.hp = this.maxHp = 20;
                this.speed = 1.6;
                this.lifespan = 800;
                this.atk = 4;
                break;
            case 'lizard':
                this.hp = this.maxHp = 90;
                this.speed = 1.2;
                this.lifespan = 2400;
                this.atk = 12;
                this.atkRate = 50;
                break;
            case 'spirit1':
                this.hp = this.maxHp = 30;
                this.speed = 1.5; // 空中浮遊
                this.lifespan = 1000;
                this.atk = 6; // 魔法遠距離
                this.atkRate = 80;
                break;
            case 'spirit2':
                this.hp = this.maxHp = 60;
                this.speed = 1.8;
                this.lifespan = 1500;
                this.atk = 12;
                this.atkRate = 70;
                break;
            case 'golem':
                this.hp = this.maxHp = 250;
                this.speed = 0.3; // 極めて遅い
                this.lifespan = 3600;
                this.atk = 25;
                this.atkRate = 100;
                break;
        }
    }

    update() {
        super.update();
        
        if (this.isDead) return;

        // 寿命減衰（サナギ以外）
        if (this.type !== 'bug_pupa') {
            this.lifespan--;
            if (this.lifespan <= 0) {
                this.die();
                return;
            }
        }

        // クールダウン減少
        if (this.atkCooldown > 0) this.atkCooldown--;

        // 行動AIの実行
        this.aiBehavior();
    }

    aiBehavior() {
        // コケ類のAI (繁殖)
        if (this.type.startsWith('moss')) {
            this.mossBehavior();
            return;
        }

        // サナギのAI (羽化待ち)
        if (this.type === 'bug_pupa') {
            if (this.lifespan <= 0) {
                this.evolveToFly();
            }
            return;
        }

        // 周囲に勇者がいるか索敵
        this.findNearbyHero();

        if (this.targetHero) {
            // 勇者がいるなら戦闘
            this.fightHero();
        } else {
            // 平常時のAI
            this.normalBehavior();
        }
    }

    // コケの挙動：直進移動し、移動完了ごとに養分の吸収・放出を行う
    mossBehavior() {
        // 移動を実行
        const arrived = this.updateMovement();
        
        if (arrived) {
            // 目的地に到着したら養分アクション（吸収と放出の交互）を実行
            this.mossEcosystemAction();
            
            // 次の進行セルを決定 (直進優先、壁にぶつかったらランダム転換)
            let nextCol = this.col + this.dir.c;
            let nextRow = this.row + this.dir.r;
            
            let canContinue = false;
            if (this.dir.c !== 0 || this.dir.r !== 0) {
                const nextCell = this.dungeon.getCell(nextCol, nextRow);
                if (nextCell && nextCell.type === 'empty') {
                    canContinue = true;
                }
            }
            
            if (canContinue) {
                // 壁にぶつからない限り、そのまま直進
                this.moveToCell(nextCol, nextRow);
            } else {
                // 壁にぶつかったか、まだ進行方向が決まっていない場合、方向変更
                const directions = [
                    { c: 0, r: -1 }, // 上
                    { c: 0, r: 1 },  // 下
                    { c: -1, r: 0 }, // 左
                    { c: 1, r: 0 }   // 右
                ];
                
                // 通行可能なempty通路をすべてリストアップ
                const validDirections = [];
                for (const d of directions) {
                    const cell = this.dungeon.getCell(this.col + d.c, this.row + d.r);
                    if (cell && cell.type === 'empty') {
                        validDirections.push(d);
                    }
                }
                
                if (validDirections.length > 0) {
                    // 直前の進行方向と真逆（Uターン）以外の選択肢があればそれを優先する
                    let chosenDir = null;
                    const oppositeDir = { c: -this.dir.c, r: -this.dir.r };
                    const nonOppositeDirs = validDirections.filter(d => d.c !== oppositeDir.c || d.r !== oppositeDir.r);
                    
                    if (nonOppositeDirs.length > 0) {
                        chosenDir = nonOppositeDirs[Math.floor(Math.random() * nonOppositeDirs.length)];
                    } else {
                        chosenDir = validDirections[Math.floor(Math.random() * validDirections.length)];
                    }
                    
                    this.dir = chosenDir;
                    this.moveToCell(this.col + this.dir.c, this.row + this.dir.r);
                } else {
                    // 動ける方向がない場合（閉ざされた1マス）は、その場で待機
                    this.dir = { c: 0, r: 0 };
                }
            }
        }
    }

    // コケの養分アクション（吸収と放出を交互に切り替え）
    mossEcosystemAction() {
        const neighbors = [
            { c: 0, r: -1 }, { c: 0, r: 1 }, { c: -1, r: 0 }, { c: 1, r: 0 }
        ];

        // コケの強さ(レベル)によって養分アクション量を調整
        const level = this.type === 'moss1' ? 1 : this.type === 'moss2' ? 2 : 3;
        const actionAmt = 2 + level * 2; // 吸収・放出量 (レベル1:4, レベル2:6, レベル3:8)

        if (this.phase === 'absorb') {
            // 【吸収フェーズ】隣接する土（掘られていないセル）から養分を吸い上げる
            let totalAbsorbed = 0;
            for (const d of neighbors) {
                const cell = this.dungeon.getCell(this.col + d.c, this.row + d.r);
                if (cell && cell.type !== 'empty' && cell.nutrient > 0) {
                    const amt = Math.min(actionAmt, cell.nutrient);
                    cell.nutrient -= amt;
                    totalAbsorbed += amt;
                }
            }

            if (totalAbsorbed > 0) {
                this.satiety += totalAbsorbed;
                effects.addGlowEffect(this.x, this.y, '#4ef037'); // 吸収の緑エフェクト
            }
            
            // 次回は放出フェーズへ
            this.phase = 'release';
        } 
        else {
            // 【放出フェーズ】蓄積した養分を隣接する土へ分け与える
            if (this.satiety > 20) { // 生命維持のための最低養分20はキープ
                // 放出可能な隣接セル（まだ掘られていない土）をリストアップ
                const targetCells = [];
                for (const d of neighbors) {
                    const cell = this.dungeon.getCell(this.col + d.c, this.row + d.r);
                    if (cell && cell.type !== 'empty' && cell.nutrient < 100) {
                        targetCells.push(cell);
                    }
                }

                if (targetCells.length > 0) {
                    const releasePerCell = Math.floor(actionAmt / targetCells.length) || 1;
                    const finalRelease = Math.min(this.satiety - 20, releasePerCell * targetCells.length);
                    
                    if (finalRelease > 0) {
                        this.satiety -= finalRelease;
                        const share = Math.floor(finalRelease / targetCells.length);
                        for (const cell of targetCells) {
                            cell.nutrient = Math.min(100, cell.nutrient + share);
                        }
                        effects.addGlowEffect(this.x, this.y, '#78e08f'); // 放出の薄緑エフェクト
                    }
                }
            }
            
            // 次回は吸収フェーズへ
            this.phase = 'absorb';
        }

        // 繁殖判定 (蓄積養分が100を超えたら隣のemptyマスへ分裂)
        if (this.satiety >= 100) {
            this.satiety = 30; // 繁殖パワー消費
            this.spreadMossSpore();
        }
    }

    // コケが胞子を飛ばして隣の empty マスに繁殖
    spreadMossSpore() {
        const directions = [
            { c: 0, r: -1 }, { c: 0, r: 1 }, { c: -1, r: 0 }, { c: 1, r: 0 }
        ];
        // ランダム順にチェック
        directions.sort(() => Math.random() - 0.5);

        for (const dir of directions) {
            const nc = this.col + dir.c;
            const nr = this.row + dir.r;
            const cell = this.dungeon.getCell(nc, nr);
            
            // 空の通路であり、かつそこに魔物がいない場合
            if (cell && cell.type === 'empty') {
                const entityAt = game.getEntityAtCell(nc, nr);
                if (!entityAt) {
                    game.spawnMonster(nc, nr, this.type);
                    effects.addGlowEffect(nc * 40 + 20, nr * 40 + 20, '#4ef037');
                    break; // 1回につき1箇所のみ
                }
            }
        }
    }

    // サナギから羽虫へ進化
    evolveToFly() {
        this.type = 'bug_fly';
        this.initParams();
        effects.addGlowEffect(this.x, this.y, '#ffdd44');
        game.addLog('サナギがダンジョン羽虫に羽化しました！', 'monster');
    }

    // 索敵：同じマスか隣接マスにいる勇者を探す
    findNearbyHero() {
        if (this.targetHero && (!this.targetHero.isDead && Math.abs(this.targetHero.col - this.col) <= 1 && Math.abs(this.targetHero.row - this.row) <= 1)) {
            return; // ターゲット追尾中
        }

        this.targetHero = null;
        let minDist = 2; // 隣接マス以内 (距離1.5程度)
        
        // 魔法使い（スピリット）は射程が広い (距離3)
        if (this.type.startsWith('spirit')) {
            minDist = 3.5;
        }

        for (const hero of game.heroes) {
            if (hero.isDead) continue;
            const dx = hero.col - this.col;
            const dy = hero.row - this.row;
            const dist = Math.sqrt(dx * dx + dy * dy);
            
            if (dist < minDist) {
                this.targetHero = hero;
                break;
            }
        }
    }

    // 戦闘挙動
    fightHero() {
        // スピリット（精霊）は遠距離魔法攻撃
        if (this.type.startsWith('spirit')) {
            // 移動を止め、少し浮遊しながら魔法弾を発射
            if (this.atkCooldown <= 0) {
                this.atkCooldown = this.atkRate;
                // 魔法弾エフェクトとダメージ
                effects.addGlowEffect(this.x, this.y, '#cc33ff');
                this.targetHero.takeDamage(this.atk);
                
                // 魔法弾の軌跡エフェクト（簡易）
                game.projectiles.push({
                    sx: this.x, sy: this.y,
                    tx: this.targetHero.x, ty: this.targetHero.y,
                    progress: 0,
                    color: '#cc33ff'
                });
            }
            return;
        }

        // それ以外の魔物は近接戦闘
        // 勇者と同じマスにいる場合のみ攻撃
        if (this.col === this.targetHero.col && this.row === this.targetHero.row) {
            this.x = this.targetHero.x; // 位置を固定
            this.y = this.targetHero.y;
            
            if (this.atkCooldown <= 0) {
                this.atkCooldown = this.atkRate;
                this.targetHero.takeDamage(this.atk);
                effects.shake(2, 5);
            }
        } else {
            // 勇者と同じマスへ移動する
            this.moveToCell(this.targetHero.col, this.targetHero.row);
            this.updateMovement();
        }
    }

    // 平常時のAI挙動
    normalBehavior() {
        // 移動完了していれば次のアクション
        if (this.updateMovement()) {
            if (this.type === 'bug_larva') {
                this.larvaMoveAI();
            } else if (this.type === 'bug_fly') {
                this.flyMoveAI();
            } else if (this.type === 'lizard') {
                this.lizardMoveAI();
            } else if (this.type.startsWith('spirit')) {
                this.spiritMoveAI();
            } else if (this.type === 'golem') {
                this.golemMoveAI();
            }
        }
    }

    // 幼虫のAI: 周囲のコケを探して食べる
    larvaMoveAI() {
        // コケが同じマスにあれば食べる
        const ent = game.getEntityAtCell(this.col, this.row);
        if (ent && ent.type.startsWith('moss')) {
            ent.takeDamage(5); // コケにダメージ
            this.satiety += 15;
            this.lifespan = Math.min(this.lifespan + 100, 1500); // 寿命延長
            effects.addHealText(this.x, this.y - 15, 'ムシャムシャ', '#4ef037');

            // 満腹度が100になったらサナギになる
            if (this.satiety >= 100) {
                this.type = 'bug_pupa';
                this.initParams();
                game.addLog('ダンジョン虫がサナギになりました。', 'monster');
            }
            return;
        }

        // 周囲のコケを探す
        let targetMoss = null;
        let minDist = 999;
        
        for (const mon of game.monsters) {
            if (mon.isDead || !mon.type.startsWith('moss')) continue;
            const dist = Math.abs(mon.col - this.col) + Math.abs(mon.row - this.row);
            if (dist < minDist) {
                minDist = dist;
                targetMoss = mon;
            }
        }

        if (targetMoss && minDist < 6) {
            // コケへのルートを探して移動
            const path = this.dungeon.findPath(this.col, this.row, targetMoss.col, targetMoss.row);
            if (path && path.length > 0) {
                this.moveToCell(path[0].col, path[0].row);
                return;
            }
        }

        // コケがない、または遠いならランダム移動
        this.randomWalk();
    }

    // 羽虫のAI: ランダムに飛び回り、時々卵を産み落とす
    flyMoveAI() {
        // 確率で産卵して死亡する
        if (Math.random() < 0.04 && this.lifespan < 400) {
            // 卵を産み落とす (卵＝生まれたての幼虫として簡易実装)
            const emptyCell = this.dungeon.getCell(this.col, this.row);
            if (emptyCell && emptyCell.type === 'empty') {
                game.spawnMonster(this.col, this.row, 'bug_larva');
                effects.addHealText(this.x, this.y - 15, '産卵！', '#ffdd44');
                game.addLog('羽虫が卵を産み落としました。', 'monster');
                this.die(); // 親は死ぬ
                return;
            }
        }

        this.randomWalk();
    }

    // トカゲのAI: 虫（幼虫、羽虫、サナギ）を探して食べる
    lizardMoveAI() {
        // 虫が同じマスにあれば捕食
        const ent = game.getEntityAtCell(this.col, this.row);
        if (ent && ent.type.startsWith('bug') && ent !== this) {
            ent.die(); // 虫即死
            this.satiety += 30;
            this.lifespan = Math.min(this.lifespan + 300, 2400); // 寿命延長
            effects.addHealText(this.x, this.y - 15, '捕食！', '#ff5533');
            
            // 満腹度が100を超えたら産卵
            if (this.satiety >= 100) {
                this.satiety = 30;
                // 周囲の空きマスにトカゲの卵(幼獣＝トカゲ)を配置
                const directions = [{c:0,r:-1},{c:0,r:1},{c:-1,r:0},{c:1,r:0}].sort(() => Math.random()-0.5);
                for (const d of directions) {
                    const cell = this.dungeon.getCell(this.col + d.c, this.row + d.r);
                    if (cell && cell.type === 'empty' && !game.getEntityAtCell(cell.col, cell.row)) {
                        game.spawnMonster(cell.col, cell.row, 'lizard');
                        effects.addGlowEffect(cell.col * 40 + 20, cell.row * 40 + 20, '#ff5533');
                        game.addLog('トカゲ男が卵を産み、繁殖しました！', 'monster');
                        break;
                    }
                }
            }
            return;
        }

        // 最も近い虫を探す
        let targetBug = null;
        let minDist = 999;
        
        for (const mon of game.monsters) {
            if (mon.isDead || !mon.type.startsWith('bug')) continue;
            const dist = Math.abs(mon.col - this.col) + Math.abs(mon.row - this.row);
            if (dist < minDist) {
                minDist = dist;
                targetBug = mon;
            }
        }

        if (targetBug && minDist < 8) {
            const path = this.dungeon.findPath(this.col, this.row, targetBug.col, targetBug.row);
            if (path && path.length > 0) {
                this.moveToCell(path[0].col, path[0].row);
                return;
            }
        }

        this.randomWalk();
    }

    // 精霊のAI: 壁を無視して（空中）ランダムにふわふわ動く
    spiritMoveAI() {
        // 空中浮遊なのでDungeonのempty判定を無視して隣接マスに移動可能とする
        const dirs = [
            { c: 0, r: -1 }, { c: 0, r: 1 }, { c: -1, r: 0 }, { c: 1, r: 0 }
        ];
        const dir = dirs[Math.floor(Math.random() * dirs.length)];
        const nc = this.col + dir.c;
        const nr = this.row + dir.r;
        
        if (this.dungeon.isValidCoords(nc, nr)) {
            // スピリットは壁(soil/stone)も通り抜け可能
            this.moveToCell(nc, nr);
        }
    }

    // ゴーレムのAI: 基本的に動かないが、ごくたまに一歩歩く
    golemMoveAI() {
        if (Math.random() < 0.15) {
            this.randomWalk();
        }
    }

    // ランダムウォーク（通常の通路移動用）
    randomWalk() {
        const directions = [
            { c: 0, r: -1 }, { c: 0, r: 1 }, { c: -1, r: 0 }, { c: 1, r: 0 }
        ];
        directions.sort(() => Math.random() - 0.5);

        for (const dir of directions) {
            const nc = this.col + dir.c;
            const nr = this.row + dir.r;
            const cell = this.dungeon.getCell(nc, nr);
            if (cell && cell.type === 'empty') {
                this.moveToCell(nc, nr);
                break;
            }
        }
    }

    die() {
        super.die();
        // 死亡時に土に養分・魔分を還元
        const cell = this.dungeon.getCell(this.col, this.row);
        if (cell && cell.type !== 'empty') return; // 通路以外なら何もしない
        
        // 還元する値の決定
        let nutAmt = 0;
        let manaAmt = 0;
        
        if (this.type === 'moss1') nutAmt = 8;
        else if (this.type === 'moss2') nutAmt = 15;
        else if (this.type === 'moss3') nutAmt = 25;
        else if (this.type === 'bug_larva') nutAmt = 12;
        else if (this.type === 'bug_pupa') nutAmt = 20;
        else if (this.type === 'bug_fly') nutAmt = 10;
        else if (this.type === 'lizard') nutAmt = 40;
        else if (this.type === 'spirit1') manaAmt = 15;
        else if (this.type === 'spirit2') manaAmt = 30;
        else if (this.type === 'golem') manaAmt = 65;

        // 還元処理（死んだマスの周囲に拡散）
        this.dungeon.spreadOnDig(this.col, this.row, nutAmt, manaAmt);
        
        // 還元のビジュアル
        const color = nutAmt > 0 ? '#4ef037' : '#cc33ff';
        effects.addGlowEffect(this.x, this.y, color);
    }

    draw(ctx) {
        ctx.save();
        const cs = this.dungeon.cellSize;
        const x = this.x;
        const y = this.y;

        // 体力バー表示 (減っているときだけ)
        if (this.hp < this.maxHp) {
            ctx.fillStyle = '#ff4d4d';
            ctx.fillRect(x - 12, y - cs/2 - 2, 24, 3);
            ctx.fillStyle = '#2ecc71';
            ctx.fillRect(x - 12, y - cs/2 - 2, 24 * (this.hp / this.maxHp), 3);
        }

        // キャラクター固有描画
        switch (this.type) {
            case 'moss1':
            case 'moss2':
            case 'moss3':
                this.drawMoss(ctx, x, y);
                break;
            case 'bug_larva':
                this.drawLarva(ctx, x, y);
                break;
            case 'bug_pupa':
                this.drawPupa(ctx, x, y);
                break;
            case 'bug_fly':
                this.drawFly(ctx, x, y);
                break;
            case 'lizard':
                this.drawLizard(ctx, x, y);
                break;
            case 'spirit1':
            case 'spirit2':
                this.drawSpirit(ctx, x, y);
                break;
            case 'golem':
                this.drawGolem(ctx, x, y);
                break;
        }

        ctx.restore();
    }

    drawMoss(ctx, x, y) {
        const level = this.type === 'moss1' ? 1 : this.type === 'moss2' ? 2 : 3;
        const color = level === 1 ? '#55efc4' : level === 2 ? '#00b894' : '#006266';
        
        ctx.fillStyle = color;
        ctx.shadowBlur = 8;
        ctx.shadowColor = color;
        
        // コケの広がりを複数の円で表現
        ctx.beginPath();
        ctx.arc(x - 8, y + 6, 8, 0, Math.PI * 2);
        ctx.arc(x + 6, y + 8, 6, 0, Math.PI * 2);
        ctx.arc(x, y - 4, 9, 0, Math.PI * 2);
        ctx.arc(x - 4, y + 4, 10, 0, Math.PI * 2);
        ctx.fill();

        // 花（レベル3のみ）
        if (level === 3) {
            ctx.fillStyle = '#fd79a8';
            ctx.beginPath();
            ctx.arc(x, y - 8, 3, 0, Math.PI * 2);
            ctx.arc(x - 6, y, 2.5, 0, Math.PI * 2);
            ctx.fill();
        }
    }

    drawLarva(ctx, x, y) {
        ctx.fillStyle = '#ffeaa7'; // 黄色
        ctx.strokeStyle = '#d63031';
        ctx.lineWidth = 1;

        // イモムシ（3つのセグメント）
        const offset = Math.sin(Date.now() * 0.01) * 3;
        
        ctx.beginPath();
        ctx.arc(x - 8 + offset/2, y + 2, 5, 0, Math.PI * 2);
        ctx.arc(x + offset, y + 1, 6, 0, Math.PI * 2);
        ctx.arc(x + 8 - offset/2, y + 2, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // 顔のドット
        ctx.fillStyle = '#000';
        ctx.fillRect(x - 9 + offset/2, y - 1, 1.5, 1.5);
    }

    drawPupa(ctx, x, y) {
        // サナギ（茶色い殻）
        ctx.fillStyle = '#b2bec3';
        ctx.strokeStyle = '#636e72';
        ctx.lineWidth = 1.5;
        
        ctx.beginPath();
        ctx.ellipse(x, y, 7, 12, 0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // 横縞模様
        ctx.strokeStyle = '#2d3436';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x - 6, y - 4); ctx.lineTo(x + 6, y - 3);
        ctx.moveTo(x - 7, y); ctx.lineTo(x + 7, y);
        ctx.moveTo(x - 6, y + 4); ctx.lineTo(x + 6, y + 3);
        ctx.stroke();
    }

    drawFly(ctx, x, y) {
        // 羽虫（黄色い体とパタパタする羽）
        ctx.fillStyle = '#fdcb6e';
        ctx.beginPath();
        ctx.arc(x, y, 5, 0, Math.PI * 2);
        ctx.fill();

        // 羽（左右）
        ctx.fillStyle = 'rgba(236, 240, 241, 0.6)';
        const wingOffset = Math.sin(Date.now() * 0.08) * 8; // 高速パタパタ
        
        ctx.beginPath();
        ctx.ellipse(x - 4, y - 4, 3, 7, -0.5 - wingOffset * 0.05, 0, Math.PI * 2);
        ctx.ellipse(x + 4, y - 4, 3, 7, 0.5 + wingOffset * 0.05, 0, Math.PI * 2);
        ctx.fill();
    }

    drawLizard(ctx, x, y) {
        // トカゲ（赤いトカゲ戦士）
        ctx.fillStyle = '#ff7675'; // 赤
        ctx.strokeStyle = '#d63031';
        ctx.lineWidth = 1.5;

        // 尻尾
        const tailOffset = Math.sin(Date.now() * 0.01) * 5;
        ctx.fillStyle = '#e17055';
        ctx.beginPath();
        ctx.moveTo(x - 4, y + 10);
        ctx.quadraticCurveTo(x - 10 + tailOffset, y + 15, x - 14 + tailOffset, y + 12);
        ctx.lineTo(x - 4, y + 6);
        ctx.fill();

        // 体
        ctx.fillStyle = '#ff7675';
        ctx.beginPath();
        ctx.ellipse(x, y + 2, 7, 10, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // 頭
        ctx.beginPath();
        ctx.arc(x, y - 8, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // 剣
        ctx.strokeStyle = '#dfe6e9';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(x + 6, y);
        ctx.lineTo(x + 14, y - 8);
        ctx.stroke();
    }

    drawSpirit(ctx, x, y) {
        const isUp = this.type === 'spirit2';
        const color = isUp ? '#ff7675' : '#a55eea'; // 上級はピンク、通常は紫
        
        ctx.fillStyle = color;
        ctx.shadowBlur = 12;
        ctx.shadowColor = color;

        // フワフワ浮遊
        const hover = Math.sin(Date.now() * 0.007 + this.x) * 3;
        
        ctx.beginPath();
        ctx.arc(x, y + hover, 8, 0, Math.PI * 2);
        ctx.fill();

        // 魔法陣の軌跡（周囲を回る粒子）
        const time = Date.now() * 0.005;
        const px = x + Math.cos(time) * 12;
        const py = y + hover + Math.sin(time) * 12;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(px, py, 2, 0, Math.PI * 2);
        ctx.fill();
    }

    drawGolem(ctx, x, y) {
        // ゴーレム（巨大な青灰色の石）
        ctx.fillStyle = '#74b9ff';
        ctx.strokeStyle = '#0984e3';
        ctx.lineWidth = 2;

        ctx.shadowBlur = 8;
        ctx.shadowColor = '#74b9ff';

        // 胴体
        ctx.fillRect(x - 14, y - 10, 28, 22);
        ctx.strokeRect(x - 14, y - 10, 28, 22);

        // 頭部（小さい四角）
        ctx.fillStyle = '#0984e3';
        ctx.fillRect(x - 6, y - 16, 12, 6);

        // 肩のハイライト
        ctx.fillStyle = '#a29bfe';
        ctx.fillRect(x - 11, y - 8, 6, 6);
        ctx.fillRect(x + 5, y - 8, 6, 6);
    }
}

// ==========================================
// 勇者クラス (Hero)
// ==========================================
class Hero extends Entity {
    constructor(dungeon, col, row, wave) {
        super(dungeon, col, row, 'hero');
        this.wave = wave;
        
        this.path = null;
        this.pathTimer = 0;
        
        this.atk = 6 + wave * 2;
        this.maxHp = this.hp = 80 + wave * 35;
        this.speed = 1.0 + Math.min(0.5, wave * 0.05);
        this.atkCooldown = 0;
        this.atkRate = 50;

        // 勇者のタイプ（戦士、魔法使いなど）
        this.heroClass = wave % 3 === 0 ? 'mage' : (wave % 3 === 2 ? 'knight' : 'warrior');
        if (this.heroClass === 'mage') {
            this.maxHp = this.hp = Math.floor(this.maxHp * 0.7); // HP低め
            this.atk = Math.floor(this.atk * 1.5); // 攻撃力高め
        } else if (this.heroClass === 'knight') {
            this.maxHp = this.hp = Math.floor(this.maxHp * 1.4); // HP高め
            this.atk = Math.floor(this.atk * 0.8);
        }

        this.targetMonster = null;
        this.capturedOverlord = null;
    }

    update() {
        super.update();

        if (this.isDead) return;

        if (this.atkCooldown > 0) this.atkCooldown--;

        // 戦闘中かチェック
        this.findMonsterToFight();

        if (this.targetMonster) {
            this.fightMonster();
        } else {
            // 戦闘していないときは魔王探索か連行
            this.exploreOrCarry();
        }
    }

    // 戦闘相手の索敵 (同じマスか隣接マスにいる魔物)
    findMonsterToFight() {
        if (this.targetMonster && !this.targetMonster.isDead && Math.abs(this.targetMonster.col - this.col) <= 1 && Math.abs(this.targetMonster.row - this.row) <= 1) {
            return;
        }

        this.targetMonster = null;
        let minDist = 1.5; // 隣接マス

        // 魔法使いは少し離れた魔物も狙う
        if (this.heroClass === 'mage') minDist = 3.5;

        for (const mon of game.monsters) {
            if (mon.isDead || mon.type === 'bug_pupa') continue; // サナギは無視
            const dist = Math.abs(mon.col - this.col) + Math.abs(mon.row - this.row);
            if (dist <= minDist) {
                this.targetMonster = mon;
                break;
            }
        }
    }

    // 魔物と戦闘
    fightMonster() {
        if (this.heroClass === 'mage') {
            // 魔法遠距離攻撃
            if (this.atkCooldown <= 0) {
                this.atkCooldown = this.atkRate;
                this.targetMonster.takeDamage(this.atk);
                
                // 魔法弾
                game.projectiles.push({
                    sx: this.x, sy: this.y,
                    tx: this.targetMonster.x, ty: this.targetMonster.y,
                    progress: 0,
                    color: '#ff4757'
                });
            }
            return;
        }

        // 戦士・ナイトは近接戦闘 (同じマスまで移動)
        if (this.col === this.targetMonster.col && this.row === this.targetMonster.row) {
            if (this.atkCooldown <= 0) {
                this.atkCooldown = this.atkRate;
                this.targetMonster.takeDamage(this.atk);
                effects.shake(2, 5);
            }
        } else {
            this.moveToCell(this.targetMonster.col, this.targetMonster.row);
            this.updateMovement();
        }
    }

    // 探索または連行
    exploreOrCarry() {
        // 魔王が同じマスにいる場合、捕獲する
        const overlord = game.overlord;
        if (overlord.state === 'safe' && this.col === overlord.col && this.row === overlord.row) {
            this.captureOverlord(overlord);
        }

        // 定期的に（あるいは移動完了時に）経路を再計算
        this.pathTimer++;
        const finishedMove = this.updateMovement();

        if (finishedMove || !this.path || this.pathTimer > 120) {
            this.pathTimer = 0;
            this.recalculateRoute();
        }

        // 経路に従って移動
        if (this.path && this.path.length > 0 && finishedMove) {
            const nextCell = this.path.shift();
            // 移動開始
            this.moveToCell(nextCell.col, nextCell.row);
        }
    }

    // 魔王を捕獲
    captureOverlord(overlord) {
        overlord.state = 'captured';
        overlord.capturedBy = this;
        this.capturedOverlord = overlord;
        game.addLog('魔王が勇者に捕らえられました！連れ去られる前に救出してください！', 'hero');
        effects.shake(8, 30);
    }

    // ルート再計算
    recalculateRoute() {
        if (this.capturedOverlord) {
            // 連行中: 入り口（地上）を目指す (1行目のいずれかのemptyマス)
            const entranceCol = Math.floor(this.dungeon.cols / 2);
            this.path = this.dungeon.findPath(this.col, this.row, entranceCol, 0);
            
            // もし入り口に到達したらゲームオーバー
            if (this.row === 0) {
                game.triggerGameOver();
            }
        } else {
            // 魔王探索中: 魔王のいるセルを目指す
            this.path = this.dungeon.findPath(this.col, this.row, game.overlord.col, game.overlord.row);
        }
    }

    die() {
        super.die();
        // 連行していた魔王がいれば解放
        if (this.capturedOverlord) {
            this.capturedOverlord.state = 'safe';
            this.capturedOverlord.capturedBy = null;
        }

        // 倒された場所に魔分を大量に残す
        const cell = this.dungeon.getCell(this.col, this.row);
        if (cell && cell.type === 'empty') {
            // 勇者の強さ(ウェーブ)に応じて魔分を撒く
            const manaAmount = Math.min(100, 30 + this.wave * 10);
            this.dungeon.spreadOnDig(this.col, this.row, 0, manaAmount);
        }

        // スコア加算
        game.addScore(100 * this.wave);
        game.addLog(`勇者（ウェーブ ${this.wave}）を撃退しました！`, 'system');
    }

    draw(ctx) {
        ctx.save();
        const cs = this.dungeon.cellSize;
        const x = this.x;
        const y = this.y;

        // HPバー
        ctx.fillStyle = '#ff4d4d';
        ctx.fillRect(x - 14, y - cs/2 - 5, 28, 4);
        ctx.fillStyle = '#2ecc71';
        ctx.fillRect(x - 14, y - cs/2 - 5, 28 * (this.hp / this.maxHp), 4);

        // 勇者の描画 (鎧と剣)
        let primaryColor = '#dfe6e9'; // warrior/knight
        if (this.heroClass === 'mage') primaryColor = '#74b9ff'; // 青い魔道衣
        else if (this.heroClass === 'knight') primaryColor = '#ffeaa7'; // 黄金の鎧

        // マント
        ctx.fillStyle = '#d63031';
        ctx.fillRect(x - 10, y + 2, 20, 10);

        // 体(鎧)
        ctx.fillStyle = primaryColor;
        ctx.strokeStyle = '#2d3436';
        ctx.lineWidth = 1.5;
        ctx.fillRect(x - 8, y - 6, 16, 14);
        ctx.strokeRect(x - 8, y - 6, 16, 14);

        // 頭 (兜)
        ctx.fillStyle = primaryColor;
        ctx.beginPath();
        ctx.arc(x, y - 10, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // 武器
        ctx.strokeStyle = '#b2bec3';
        ctx.lineWidth = 2;
        ctx.beginPath();
        if (this.heroClass === 'mage') {
            // 杖
            ctx.strokeStyle = '#e17055';
            ctx.moveTo(x + 8, y + 6);
            ctx.lineTo(x + 12, y - 12);
            ctx.stroke();
            // 杖の先（光）
            ctx.fillStyle = '#ff7675';
            ctx.beginPath();
            ctx.arc(x + 12, y - 12, 3, 0, Math.PI * 2);
            ctx.fill();
        } else {
            // 剣
            ctx.moveTo(x + 8, y + 4);
            ctx.lineTo(x + 14, y - 6);
            ctx.stroke();
        }

        ctx.restore();
    }
}
