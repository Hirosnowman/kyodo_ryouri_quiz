const fs = require('fs');
const path = require('path');

// Mock window
global.window = {};
const foodDataPath = path.join(__dirname, 'food_data.js');
const foodDataContent = fs.readFileSync(foodDataPath, 'utf8');

try {
    eval(foodDataContent.replace('const FOOD_DATA', 'global.FOOD_DATA'));
} catch (e) {
    console.error("Error evaluating food_data.js", e);
    process.exit(1);
}

const data = global.FOOD_DATA;
// Only select items that are FALSE and do NOT have is_ai_generated: true yet
const forbiddenItems = data.filter(item => item.image_download_allowed === false && !item.is_ai_generated);

console.log(`Remaining forbidden items: ${forbiddenItems.length}`);

const trustPicDir = path.join(__dirname, 'TRUSTpic');
const batchSize = 5;
const batch = [];

forbiddenItems.forEach((item, index) => {
    // Determine target TRUSTpic path
    if (item.img) {
        const fileName = path.basename(item.img);
        const oldPath = path.join(__dirname, item.img);
        const newPath = path.join(trustPicDir, fileName);

        if (fs.existsSync(oldPath)) {
            if (!fs.existsSync(newPath)) {
                fs.renameSync(oldPath, newPath);
                console.log(`Moved: ${fileName}`);
            }
        }
    }

    if (index < batchSize) {
        batch.push({
            name: item.name,
            prefecture: item.prefecture,
            description: item.description
        });
    }
});

console.log("\nBatch 2 Targets:");
console.log(JSON.stringify(batch, null, 2));
