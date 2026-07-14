/* dungeon.js - ダンジョンマップと土壌システム */

class Dungeon {
    constructor(cols = 24, rows = 16, cellSize = 40) {
        this.cols = cols;
        this.rows = rows;
        this.cellSize = cellSize;
        this.grid = [];
        
        this.init();
    }

    init() {
        this.grid = [];
        for (let r = 0; r < this.rows; r++) {
            const rowData = [];
            for (let c = 0; c < this.cols; c++) {
                // デフォルトは通常の土
                rowData.push({
                    col: c,
                    row: r,
                    type: 'soil', // 'soil', 'stone', 'empty'
                    nutrient: 0,   // 養分 (0 - 100)
                    mana: 0,       // 魔分 (0 - 100)
                    isDug: false
                });
            }
            this.grid.push(rowData);
        }

        // 入り口（地上の穴）を上部中央に作成
        const entranceStart = Math.floor(this.cols / 2) - 2;
        for (let c = entranceStart; c < entranceStart + 4; c++) {
            this.grid[0][c].type = 'empty';
            this.grid[0][c].isDug = true;
        }

        // 岩（掘削不可、または硬い土）をランダムに配置
        this.generateStones();

        // 養分と魔分の鉱脈を生成
        this.generateVeins();
    }

    // 岩の生成
    generateStones() {
        // ランダムな位置にクラスタとして岩を配置
        const clusters = 5;
        for (let i = 0; i < clusters; i++) {
            const centerCol = Math.floor(Math.random() * (this.cols - 4)) + 2;
            const centerRow = Math.floor(Math.random() * (this.rows - 5)) + 3; // 浅いところには少なく
            
            const radius = Math.floor(Math.random() * 2) + 1;
            for (let r = -radius; r <= radius; r++) {
                for (let c = -radius; c <= radius; c++) {
                    const col = centerCol + c;
                    const row = centerRow + r;
                    if (this.isValidCoords(col, row)) {
                        // 確率的に石にする
                        if (Math.random() < 0.7 && this.grid[row][col].type !== 'empty') {
                            this.grid[row][col].type = 'stone';
                        }
                    }
                }
            }
        }
    }

    // 養分・魔分の鉱脈生成
    generateVeins() {
        // 養分鉱脈 (緑) - 上〜中層に多め
        const nutrientVeins = 5;
        for (let i = 0; i < nutrientVeins; i++) {
            const centerCol = Math.floor(Math.random() * this.cols);
            // 上層（1）〜下層手前（rows-2）に分布
            const centerRow = Math.floor(Math.random() * (this.rows - 3)) + 1;
            const intensity = Math.random() * 60 + 40; // 鉱脈の中心強度
            const radius = Math.floor(Math.random() * 3) + 2; // 影響半径
            
            this.spreadResource(centerCol, centerRow, radius, intensity, 'nutrient');
        }

        // 魔分鉱脈 (紫) - 中〜下層に少なめ
        const manaVeins = 3;
        for (let i = 0; i < manaVeins; i++) {
            const centerCol = Math.floor(Math.random() * this.cols);
            // 中層（4）〜最下層（rows-1）に分布
            const centerRow = Math.floor(Math.random() * (this.rows - 5)) + 4;
            const intensity = Math.random() * 70 + 30;
            const radius = Math.floor(Math.random() * 2) + 2;
            
            this.spreadResource(centerCol, centerRow, radius, intensity, 'mana');
        }
    }

    // 鉱脈を中心に資源を放射状に拡散
    spreadResource(centerCol, centerRow, radius, intensity, type) {
        for (let r = -radius; r <= radius; r++) {
            for (let c = -radius; c <= radius; c++) {
                const col = centerCol + c;
                const row = centerRow + r;
                if (this.isValidCoords(col, row)) {
                    const dist = Math.sqrt(r * r + c * c);
                    if (dist <= radius) {
                        const cell = this.grid[row][col];
                        if (cell.type !== 'empty') {
                            const val = intensity * (1 - dist / radius) * (Math.random() * 0.4 + 0.8);
                            if (type === 'nutrient') {
                                cell.nutrient = Math.min(100, cell.nutrient + Math.floor(val));
                            } else {
                                cell.mana = Math.min(100, cell.mana + Math.floor(val));
                            }
                        }
                    }
                }
            }
        }
    }

    // 座標がマップ内か判定
    isValidCoords(col, row) {
        return col >= 0 && col < this.cols && row >= 0 && row < this.rows;
    }

    // セル情報を取得
    getCell(col, row) {
        if (this.isValidCoords(col, row)) {
            return this.grid[row][col];
        }
        return null;
    }

    // 土を掘る
    dig(col, row) {
        const cell = this.getCell(col, row);
        if (!cell || cell.type === 'empty') return null;

        // 掘削前の状態を保持
        const beforeType = cell.type;
        const nutrient = cell.nutrient;
        const mana = cell.mana;
        
        // 土のタイプをemptyにする
        cell.type = 'empty';
        cell.isDug = true;

        // 周囲に養分・魔分を拡散（ゆうなまの特徴的システム）
        this.spreadOnDig(col, row, nutrient, mana);

        // 誕生する魔物の種類を判定
        let spawnType = null;
        if (beforeType === 'soil') {
            if (nutrient >= 70) {
                spawnType = 'moss3'; // 巨大コケ
            } else if (nutrient >= 35) {
                spawnType = 'moss2'; // 中コケ
            } else if (nutrient >= 10) {
                spawnType = 'moss1'; // コケ
            } else if (mana >= 70) {
                spawnType = 'golem';  // ゴーレム
            } else if (mana >= 35) {
                spawnType = 'spirit2'; // 上級エレメンタル
            } else if (mana >= 10) {
                spawnType = 'spirit1'; // エレメンタル
            }
        }

        // 掘られたマスの養分・魔分をゼロにする
        cell.nutrient = 0;
        cell.mana = 0;

        return {
            spawnType: spawnType,
            nutrient: nutrient,
            mana: mana,
            oldType: beforeType
        };
    }

    // 掘削時に、周囲の掘られていない土に養分と魔分を分配する
    spreadOnDig(col, row, nutrient, mana) {
        if (nutrient === 0 && mana === 0) return;

        // 隣接する掘られていない土のセルをリストアップ
        const neighbors = [];
        const directions = [
            { c: 0, r: -1 }, // 上
            { c: 0, r: 1 },  // 下
            { c: -1, r: 0 }, // 左
            { c: 1, r: 0 }   // 右
        ];

        for (const dir of directions) {
            const nc = col + dir.c;
            const nr = row + dir.r;
            const neighbor = this.getCell(nc, nr);
            // 掘られておらず、空でもないセル
            if (neighbor && neighbor.type !== 'empty') {
                neighbors.push(neighbor);
            }
        }

        if (neighbors.length > 0) {
            // 養分と魔分を等分して配る
            const nutShare = Math.floor(nutrient / neighbors.length);
            const manaShare = Math.floor(mana / neighbors.length);

            for (const n of neighbors) {
                // 岩(stone)には吸着しにくくするか、あるいは同じように吸収させる
                // ここでは岩も養分を吸収できるようにする（削ると養分が手に入る）
                n.nutrient = Math.min(100, n.nutrient + nutShare);
                n.mana = Math.min(100, n.mana + manaShare);
            }
        }
    }

    // 最短経路探索 (BFS)
    // 勇者の移動や、魔物の移動AIに使用
    findPath(startCol, startRow, targetCol, targetRow) {
        if (!this.isValidCoords(startCol, startRow) || !this.isValidCoords(targetCol, targetRow)) {
            return null;
        }

        // スタートとゴールが同じなら空パス
        if (startCol === targetCol && startRow === targetRow) {
            return [];
        }

        const queue = [[startCol, startRow]];
        const visited = new Set();
        visited.add(`${startCol},${startRow}`);
        
        // 経路復元用の親ノード記録マップ
        const parentMap = new Map();

        const directions = [
            { c: 0, r: -1 },
            { c: 0, r: 1 },
            { c: -1, r: 0 },
            { c: 1, r: 0 }
        ];

        let found = false;

        while (queue.length > 0) {
            const [currCol, currRow] = queue.shift();

            if (currCol === targetCol && currRow === targetRow) {
                found = true;
                break;
            }

            for (const dir of directions) {
                const nextCol = currCol + dir.c;
                const nextRow = currRow + dir.r;
                const key = `${nextCol},${nextRow}`;

                if (this.isValidCoords(nextCol, nextRow) && !visited.has(key)) {
                    const cell = this.grid[nextRow][nextCol];
                    // 通路(empty)のみ通行可能
                    if (cell.type === 'empty') {
                        visited.add(key);
                        parentMap.set(key, [currCol, currRow]);
                        queue.push([nextCol, nextRow]);
                    }
                }
            }
        }

        if (!found) return null; // 経路が見つからない

        // 経路の復元
        const path = [];
        let curr = `${targetCol},${targetRow}`;
        const startKey = `${startCol},${startRow}`;

        while (curr !== startKey) {
            const [c, r] = curr.split(',').map(Number);
            path.push({ col: c, row: r });
            const parent = parentMap.get(curr);
            curr = `${parent[0]},${parent[1]}`;
        }

        return path.reverse(); // スタートからゴールへの順に
    }

    // 描画処理
    draw(ctx) {
        for (let r = 0; r < this.rows; r++) {
            for (let c = 0; c < this.cols; c++) {
                const cell = this.grid[r][c];
                const x = c * this.cellSize;
                const y = r * this.cellSize;
                const size = this.cellSize;

                if (cell.type === 'empty') {
                    // 掘られた通路: 暗いグレーのチェック柄またはプレーン
                    ctx.fillStyle = (r + c) % 2 === 0 ? '#161722' : '#12131c';
                    ctx.fillRect(x, y, size, size);
                    
                    // グリッド線（非常に薄く）
                    ctx.strokeStyle = 'rgba(255, 255, 255, 0.02)';
                    ctx.lineWidth = 1;
                    ctx.strokeRect(x, y, size, size);
                } 
                else if (cell.type === 'stone') {
                    // 岩: 濃いグレー＋ディテール
                    ctx.fillStyle = '#2c3e50';
                    ctx.fillRect(x, y, size, size);
                    
                    // 岩のハイライトと影
                    ctx.strokeStyle = '#34495e';
                    ctx.lineWidth = 2;
                    ctx.strokeRect(x + 2, y + 2, size - 4, size - 4);
                    
                    ctx.fillStyle = '#1a252f';
                    ctx.fillRect(x + size - 6, y + 2, 4, size - 4);
                    ctx.fillRect(x + 2, y + size - 6, size - 4, 4);
                } 
                else {
                    // 通常の土、または養分/魔分土
                    let color = '#573d26'; // 基本の土（茶色）
                    let strokeColor = '#3d2b1a';
                    let hasResource = false;
                    let resourceColor = '';

                    if (cell.nutrient > 0) {
                        hasResource = true;
                        // 養分のレベルに応じた緑色の強さ
                        if (cell.nutrient >= 70) {
                            color = '#10ac84'; // 濃い緑
                            resourceColor = '#4ef037';
                        } else if (cell.nutrient >= 35) {
                            color = '#2ed573'; // 中くらいの緑
                            resourceColor = '#78e08f';
                        } else {
                            color = '#5c7a43'; // 薄い緑
                            resourceColor = '#9ee38b';
                        }
                    } else if (cell.mana > 0) {
                        hasResource = true;
                        // 魔分のレベルに応じた紫色の強さ
                        if (cell.mana >= 70) {
                            color = '#833471'; // 濃い紫
                            resourceColor = '#cc33ff';
                        } else if (cell.mana >= 35) {
                            color = '#a55eea'; // 中くらいの紫
                            resourceColor = '#d6a2e8';
                        } else {
                            color = '#6d5a75'; // 薄い紫
                            resourceColor = '#ecccfc';
                        }
                    }

                    ctx.fillStyle = color;
                    ctx.fillRect(x, y, size, size);

                    // セル境界線
                    ctx.strokeStyle = strokeColor;
                    ctx.lineWidth = 1;
                    ctx.strokeRect(x, y, size, size);

                    // 養分や魔分がある場合、光るドット（パルス状）を描画してアピール
                    if (hasResource) {
                        ctx.save();
                        const time = Date.now() * 0.003;
                        const pulseSize = (Math.sin(time + (r * c)) * 1.5) + 2.5;
                        ctx.fillStyle = resourceColor;
                        ctx.shadowBlur = 6;
                        ctx.shadowColor = resourceColor;
                        
                        // 中心と四隅に少しドットを散らす
                        ctx.beginPath();
                        ctx.arc(x + size / 2, y + size / 2, pulseSize, 0, Math.PI * 2);
                        if (cell.nutrient >= 35 || cell.mana >= 35) {
                            ctx.arc(x + size / 4, y + size / 4, pulseSize * 0.6, 0, Math.PI * 2);
                            ctx.arc(x + size * 0.75, y + size * 0.75, pulseSize * 0.6, 0, Math.PI * 2);
                        }
                        ctx.fill();
                        ctx.restore();
                    }
                }
            }
        }
    }
}
