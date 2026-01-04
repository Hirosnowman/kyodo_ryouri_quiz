const fs = require('fs');
const path = require('path');

const moves = [
    { src: "C:/Users/geten/.gemini/antigravity/brain/99e75457-f2e4-4524-b0c3-568a495cf0ad/kakinoha_sushi_tottori_1767506116003.png", dest: "images/柿の葉寿司_鳥取県_AI.png" },
    { src: "C:/Users/geten/.gemini/antigravity/brain/99e75457-f2e4-4524-b0c3-568a495cf0ad/kayaki_miso_aomori_1767506137004.png", dest: "images/貝焼き味噌_青森県_AI.png" },
    { src: "C:/Users/geten/.gemini/antigravity/brain/99e75457-f2e4-4524-b0c3-568a495cf0ad/bouri_wakayama_1767506158066.png", dest: "images/ぼうり_和歌山県_AI.png" },
    { src: "C:/Users/geten/.gemini/antigravity/brain/99e75457-f2e4-4524-b0c3-568a495cf0ad/amago_no_kanroni_nara_1767506176698.png", dest: "images/あごの甘露煮_奈良県_AI.png" }
    // Note: "Amago no Kanroni" -> "あまごの甘露煮" (Correcting filename to match likely JP name in data, but let's check exact name from check script output)
    // Script output says "あまごの甘露煮", but generated file was for "amago_no_kanroni_nara". 
    // Be careful with the filename match.
];

// Let's verify exact target filename needed.
// From previous log: "あまごの甘露煮|奈良県"
// So destination should be "images/あまごの甘露煮_奈良県_AI.png"

moves[3].dest = "images/あまごの甘露煮_奈良県_AI.png";

moves.forEach(m => {
    try {
        const destDir = path.dirname(m.dest);
        if (!fs.existsSync(destDir)) fs.mkdirSync(destDir, { recursive: true });

        if (fs.existsSync(m.src)) {
            if (fs.existsSync(m.dest)) {
                fs.unlinkSync(m.dest);
            }
            fs.copyFileSync(m.src, m.dest);
            console.log(`Moved ${m.src} to ${m.dest}`);
        } else {
            console.warn(`Source not found: ${m.src}`);
        }
    } catch (e) {
        console.error(`Error moving ${m.src}:`, e);
    }
});
