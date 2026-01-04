const fs = require('fs');
const path = require('path');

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
const total = data.length;
const forbidden = data.filter(item => item.image_download_allowed === false);
const aiGenerated = data.filter(item => item.is_ai_generated);

console.log(`Total Items: ${total}`);
console.log(`AI Generated: ${aiGenerated.length}`);
console.log(`Remaining Forbidden: ${forbidden.length}`);

if (forbidden.length > 0) {
    console.log("Remaining items:");
    forbidden.forEach(item => console.log(`- ${item.name} (${item.prefecture})`));
} else {
    console.log("No remaining forbidden items found.");
}
