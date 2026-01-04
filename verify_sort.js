const fs = require('fs');
const path = require('path');

// Mock window and FOOD_DATA
global.window = {};
// Read food_data.js content
const foodDataPath = path.join(__dirname, 'food_data.js');
const foodDataContent = fs.readFileSync(foodDataPath, 'utf8');

// Execute food_data.js to load FOOD_DATA into global scope (or const)
// Since food_data.js starts with "const FOOD_DATA = ...", we can just eval it or slightly modify it to export.
// Simple way: just strip "const " and eval, assigning to global.
try {
    eval(foodDataContent.replace('const FOOD_DATA', 'global.FOOD_DATA'));
} catch (e) {
    console.error("Error evaluating food_data.js", e);
}

// Now apply sorting logic
const data = global.FOOD_DATA;
let PREFECTURES = [...new Set(data.map(item => item.prefecture))].filter(p => p);

const PREFECTURE_ORDER = [
    "北海道",
    "青森県", "岩手県", "宮城県", "秋田県", "山形県", "福島県",
    "茨城県", "栃木県", "群馬県", "埼玉県", "千葉県", "東京都", "神奈川県",
    "新潟県", "富山県", "石川県", "福井県",
    "山梨県", "長野県", "岐阜県", "静岡県", "愛知県",
    "三重県", "滋賀県", "京都府", "大阪府", "兵庫県", "奈良県", "和歌山県",
    "鳥取県", "島根県", "岡山県", "広島県", "山口県",
    "徳島県", "香川県", "愛媛県", "高知県",
    "福岡県", "佐賀県", "長崎県", "熊本県", "大分県", "宮崎県", "鹿児島県", "沖縄県"
];

PREFECTURES.sort((a, b) => {
    const indexA = PREFECTURE_ORDER.indexOf(a);
    const indexB = PREFECTURE_ORDER.indexOf(b);
    const valA = indexA === -1 ? 999 : indexA;
    const valB = indexB === -1 ? 999 : indexB;
    return valA - valB;
});

console.log("Sorted Prefectures:");
console.log(PREFECTURES);

// Check if sorted correctly
let isSorted = true;
let lastIndex = -1;
for (const pref of PREFECTURES) {
    const currentIndex = PREFECTURE_ORDER.indexOf(pref);
    if (currentIndex < lastIndex) {
        isSorted = false;
        console.error(`Order violation: ${pref} came after something with higher index`);
    }
    lastIndex = currentIndex;
}

if (isSorted) {
    console.log("\nVERIFICATION PASSED: Prefectures are in correct North-to-South order.");
} else {
    console.error("\nVERIFICATION FAILED: Prefectures are NOT in correct order.");
}
