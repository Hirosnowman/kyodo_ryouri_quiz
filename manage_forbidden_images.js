const fs = require('fs');
const path = require('path');

// Mock window
global.window = {};
const foodDataPath = path.join(__dirname, 'food_data.js');
const foodDataContent = fs.readFileSync(foodDataPath, 'utf8');

// Load data
try {
    eval(foodDataContent.replace('const FOOD_DATA', 'global.FOOD_DATA'));
} catch (e) {
    console.error("Error evaluating food_data.js", e);
    process.exit(1);
}

const data = global.FOOD_DATA;
const forbiddenItems = data.filter(item => item.image_download_allowed === false);

console.log(`Found ${forbiddenItems.length} forbidden items.`);

const trustPicDir = path.join(__dirname, 'TRUSTpic');
if (!fs.existsSync(trustPicDir)) {
    fs.mkdirSync(trustPicDir);
}

// Move images and prepare list for generation
const batchSize = 5;
const batch = [];

forbiddenItems.forEach((item, index) => {
    if (item.img && fs.existsSync(path.join(__dirname, item.img))) {
        const oldPath = path.join(__dirname, item.img);
        const fileName = path.basename(item.img);
        const newPath = path.join(trustPicDir, fileName);

        // Move file
        try {
            // Check if already moved (or exists in dest)
            if (!fs.existsSync(newPath)) {
                fs.renameSync(oldPath, newPath);
                console.log(`Moved: ${fileName}`);
            } else {
                console.log(`Already in TRUSTpic: ${fileName}`);
            }
        } catch (e) {
            console.error(`Failed to move ${fileName}:`, e);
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

console.log("\nBatch 1 Targets:");
console.log(JSON.stringify(batch, null, 2));
