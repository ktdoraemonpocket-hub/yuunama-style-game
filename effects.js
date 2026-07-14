/* effects.js - エフェクト管理システム */

// 個別のパーティクル
class Particle {
    constructor(x, y, vx, vy, size, color, maxLife, gravity = 0.1) {
        this.x = x;
        this.y = y;
        this.vx = vx;
        this.vy = vy;
        this.size = size;
        this.color = color;
        this.life = maxLife;
        this.maxLife = maxLife;
        this.gravity = gravity;
    }

    update() {
        this.x += this.vx;
        this.y += this.vy;
        this.vy += this.gravity; // 重力適用
        this.life--;
    }

    draw(ctx) {
        ctx.save();
        ctx.globalAlpha = this.life / this.maxLife;
        ctx.fillStyle = this.color;
        ctx.shadowBlur = 4;
        ctx.shadowColor = this.color;
        ctx.fillRect(this.x - this.size / 2, this.y - this.size / 2, this.size, this.size);
        ctx.restore();
    }
}

// ポップアップするテキスト（ダメージ数値など）
class PopupText {
    constructor(x, y, text, color, fontSize = 14, maxLife = 45) {
        this.x = x;
        this.y = y;
        this.text = text;
        this.color = color;
        this.fontSize = fontSize;
        this.vy = -1.2; // 上昇速度
        this.life = maxLife;
        this.maxLife = maxLife;
    }

    update() {
        this.y += this.vy;
        this.vy *= 0.96; // 減速
        this.life--;
    }

    draw(ctx) {
        ctx.save();
        ctx.globalAlpha = this.life / this.maxLife;
        ctx.fillStyle = this.color;
        // 太字で縁取り
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 3;
        ctx.font = `bold ${this.fontSize}px 'Outfit', sans-serif`;
        ctx.textAlign = 'center';
        ctx.strokeText(this.text, this.x, this.y);
        ctx.fillText(this.text, this.x, this.y);
        ctx.restore();
    }
}

// エフェクトマネージャー
class EffectManager {
    constructor() {
        this.particles = [];
        this.popups = [];
        
        // 画面揺れパラメータ
        this.shakeTime = 0;
        this.shakeIntensity = 0;
        this.shakeX = 0;
        this.shakeY = 0;
    }

    // 画面揺れを設定
    shake(intensity, duration) {
        this.shakeIntensity = intensity;
        this.shakeTime = duration;
    }

    // 掘削エフェクト（土の破片）
    addDigEffect(x, y, soilType) {
        let colors = ['#8b5a2b', '#a0522d', '#cd853f']; // デフォルト茶色
        
        if (soilType === 'nutrient1') colors = ['#4ef037', '#78e08f', '#2ed573'];
        else if (soilType === 'nutrient2') colors = ['#00e676', '#1dd1a1', '#10ac84'];
        else if (soilType === 'nutrient3') colors = ['#00ff00', '#00ffc4', '#05c46b'];
        else if (soilType === 'mana1') colors = ['#cc33ff', '#a55eea', '#d6a2e8'];
        else if (soilType === 'mana2') colors = ['#ff00ff', '#ef5777', '#f53b57'];
        else if (soilType === 'mana3') colors = ['#ff007f', '#d21f3c', '#ff003c'];
        else if (soilType === 'stone') colors = ['#7f8c8d', '#95a5a6', '#bdc3c7'];
        
        // 破片パーティクルを生成
        for (let i = 0; i < 15; i++) {
            const angle = Math.random() * Math.PI * 2;
            const speed = Math.random() * 4 + 1;
            const vx = Math.cos(angle) * speed;
            const vy = Math.sin(angle) * speed - 1; // やや上向き
            const size = Math.random() * 5 + 3;
            const color = colors[Math.floor(Math.random() * colors.length)];
            const life = Math.random() * 20 + 20;
            this.particles.push(new Particle(x, y, vx, vy, size, color, life));
        }
    }

    // ダメージ表記
    addDamageText(x, y, amount, isHero = false) {
        const text = isHero ? `-${amount}` : `-${amount}`;
        const color = isHero ? '#ff4757' : '#ffd32c'; // 勇者は赤、魔物は黄色
        const fontSize = isHero ? 16 : 14;
        this.popups.push(new PopupText(x, y, text, color, fontSize));
    }

    // 回復やバフのポップアップ
    addHealText(x, y, text, color = '#2ed573') {
        this.popups.push(new PopupText(x, y, text, color, 14));
    }

    // 魔物誕生などの光エフェクト
    addGlowEffect(x, y, color) {
        for (let i = 0; i < 12; i++) {
            const angle = Math.random() * Math.PI * 2;
            const speed = Math.random() * 1.5 + 0.5;
            const vx = Math.cos(angle) * speed;
            const vy = Math.sin(angle) * speed;
            const size = Math.random() * 4 + 2;
            const life = Math.random() * 15 + 15;
            this.particles.push(new Particle(x, y, vx, vy, size, color, life, 0)); // 重力なし
        }
    }

    // 毎フレームの更新
    update() {
        // パーティクルの更新
        for (let i = this.particles.length - 1; i >= 0; i--) {
            this.particles[i].update();
            if (this.particles[i].life <= 0) {
                this.particles.splice(i, 1);
            }
        }

        // ポップアップテキストの更新
        for (let i = this.popups.length - 1; i >= 0; i--) {
            this.popups[i].update();
            if (this.popups[i].life <= 0) {
                this.popups.splice(i, 1);
            }
        }

        // 画面揺れの更新
        if (this.shakeTime > 0) {
            this.shakeX = (Math.random() - 0.5) * this.shakeIntensity;
            this.shakeY = (Math.random() - 0.5) * this.shakeIntensity;
            this.shakeTime--;
        } else {
            this.shakeX = 0;
            this.shakeY = 0;
        }
    }

    // 描画処理の前に呼び出してCanvasを揺らす
    applyShake(ctx) {
        if (this.shakeTime > 0) {
            ctx.save();
            ctx.translate(this.shakeX, this.shakeY);
        }
    }

    // 描画処理の後に呼び出して揺れを戻す
    restoreShake(ctx) {
        if (this.shakeTime > 0) {
            ctx.restore();
        }
    }

    // 全エフェクトの描画
    draw(ctx) {
        this.particles.forEach(p => p.draw(ctx));
        this.popups.forEach(pop => pop.draw(ctx));
    }
}

// グローバルなエフェクトマネージャーのインスタンスを作成
const effects = new EffectManager();
