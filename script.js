document.addEventListener('DOMContentLoaded', async () => {
    // --- Data State ---
    let PREFECTURES = [];

    // --- Constants ---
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

    // Ensure FOOD_DATA is accessible
    let data = [];
    try {
        if (typeof FOOD_DATA !== 'undefined') {
            data = FOOD_DATA;
        } else if (window.FOOD_DATA) {
            data = window.FOOD_DATA;
        }
    } catch (e) {
        console.warn("Error accessing FOOD_DATA:", e);
    }

    // Validate data availability
    if (!data || !Array.isArray(data)) {
        console.error("FOOD_DATA not found or invalid.");
        alert("【エラー】データが読み込めませんでした。\nfood_data.js の読み込みに失敗している可能性があります。");
    } else {
        // Initialize PREFECTURES immediately
        try {
            PREFECTURES = [...new Set(data.map(item => item.prefecture))].filter(p => p); // filter guards against undefined/null

            // Sort by North-to-South order
            PREFECTURES.sort((a, b) => {
                const indexA = PREFECTURE_ORDER.indexOf(a);
                const indexB = PREFECTURE_ORDER.indexOf(b);
                // If not in list, put at end
                const valA = indexA === -1 ? 999 : indexA;
                const valB = indexB === -1 ? 999 : indexB;
                return valA - valB;
            });
            console.log(`Loaded ${data.length} items and ${PREFECTURES.length} prefectures.`);

            if (data.length > 0 && PREFECTURES.length === 0) {
                alert(`【警告】データ(${data.length}件)はありますが、都道府県データが抽出できませんでした。\n考えられる原因:\n・文字化け (UTF-8で保存してください)\n・オブジェクト構造の違い (prefectureプロパティ)\n\n1件目のデータ: ${JSON.stringify(data[0])}`);
            } else if (PREFECTURES.length > 0 && PREFECTURES.length < 47) {
                // Just warn if it seems low but maybe not an error
                console.log(`Loaded ${PREFECTURES.length} prefectures.`);
            }

        } catch (e) {
            console.error("Error processing data:", e);
            alert("データの処理中にエラーが発生しました: " + e.message);
        }
    }

    // --- State ---
    const state = {
        quizQueue: [],
        currentIndex: 0,
        score: 0,
        isAnswering: false,
        totalQuestions: 10
    };

    // --- DOM Elements ---
    const screens = {
        start: document.getElementById('start-screen'),
        quiz: document.getElementById('quiz-screen'),
        result: document.getElementById('result-screen'),
        archive: document.getElementById('archive-screen')
    };

    const elements = {
        startBtn: document.getElementById('start-btn'),
        testModeBtn: document.getElementById('test-mode-btn'),
        restartBtn: document.getElementById('restart-btn'),
        backToMenuBtn: document.getElementById('back-to-menu-btn'),
        closeArchiveBtn: document.getElementById('close-archive-btn'),
        scoreVal: document.getElementById('score-value'),
        currentQ: document.getElementById('current-question'),
        totalQ: document.getElementById('total-questions'),
        foodImg: document.getElementById('food-image'),
        foodName: document.getElementById('food-name'),
        optionsContainer: document.getElementById('options-container'),
        finalScore: document.getElementById('final-score'),
        resultMsg: document.getElementById('result-message'),
        archiveTabs: document.getElementById('archive-tabs'),
        archiveGrid: document.getElementById('archive-grid'),
        hintBtn: document.getElementById('hint-btn'),
        foodLoader: document.getElementById('food-loader'), // Assuming this element exists in HTML
        foodContainer: document.querySelector('.food-container') // Assuming this element exists in HTML
    };

    // --- Audio Controller ---
    const sounds = {
        correct: new Audio('Quiz-Ding_Dong03-2(Mid).mp3'),
        wrong: new Audio('Quiz-Buzzer02-5(Multi).mp3')
    };

    // Preload sounds
    sounds.correct.load();
    sounds.wrong.load();

    const playCorrectSound = () => {
        sounds.correct.currentTime = 0;
        sounds.correct.play().catch(e => console.log('Audio play blocked:', e));
    };

    const playWrongSound = () => {
        sounds.wrong.currentTime = 0;
        sounds.wrong.play().catch(e => console.log('Audio play blocked:', e));
    };

    // --- Logic ---

    const initGame = () => {
        if (!data || data.length === 0) {
            alert("データがないため開始できません。");
            return;
        }

        // Just in case PREFECTURES wasn't built correctly initially
        if (PREFECTURES.length === 0) {
            PREFECTURES = [...new Set(data.map(item => item.prefecture))].filter(p => p);
            PREFECTURES.sort((a, b) => {
                const indexA = PREFECTURE_ORDER.indexOf(a);
                const indexB = PREFECTURE_ORDER.indexOf(b);
                const valA = indexA === -1 ? 999 : indexA;
                const valB = indexB === -1 ? 999 : indexB;
                return valA - valB;
            });
        }

        state.score = 0;
        state.currentIndex = 0;
        state.isAnswering = false;

        const shuffled = [...data].sort(() => 0.5 - Math.random());
        state.quizQueue = shuffled.slice(0, state.totalQuestions);

        elements.totalQ.textContent = state.totalQuestions;
        elements.scoreVal.textContent = 0;

        switchScreen('quiz');
        showQuestion();
    };

    const showQuestion = async () => {
        state.isAnswering = false;
        const currentData = state.quizQueue[state.currentIndex];

        // Capture current index to prevent race conditions
        const activeIndex = state.currentIndex;

        elements.currentQ.textContent = state.currentIndex + 1;
        elements.foodName.textContent = currentData.name;

        // Reset image visibility before loading
        elements.foodImg.classList.add('hidden');
        elements.foodImg.src = ""; // Clear previous

        // Generate Options IMMEDIATELY
        const wrongOptions = getWrongOptions(currentData.prefecture, 3);
        const options = shuffleArray([currentData.prefecture, ...wrongOptions]);
        renderOptions(options, currentData.prefecture);

        // --- Image Loading Strategy ---
        if (currentData.image_download_allowed === false) {
            elements.foodImg.src = "images/no_image.png";
        } else {
            try {
                // First, try local image
                const localExists = await checkImageExists(currentData.img);

                // Race Condition Check: If user moved to next question, stop here
                if (activeIndex !== state.currentIndex) return;

                if (localExists) {
                    elements.foodImg.src = currentData.img;
                } else {
                    // If local fails, try Wikipedia (Search Fallback)
                    console.log('Local image not found, fetching from Wikipedia:', currentData.name);
                    // Use search_word if available, otherwise name
                    const query = currentData.search_word || currentData.name;
                    const wikiThumb = await fetchWikipediaImage(query);

                    // Race Condition Check: If user moved to next question, stop here
                    if (activeIndex !== state.currentIndex) return;

                    if (wikiThumb) {
                        elements.foodImg.src = wikiThumb;
                    } else {
                        // Placeholder if both fail
                        const text = encodeURIComponent(currentData.name);
                        elements.foodImg.src = `https://placehold.jp/24/orange/white/400x300.png?text=${text}`;
                    }
                }
            } catch (e) {
                // Race Condition Check
                if (activeIndex !== state.currentIndex) return;

                const text = encodeURIComponent(currentData.name);
                elements.foodImg.src = `https://placehold.jp/24/orange/white/400x300.png?text=${text}`;
            }
        }

        // Only show image if we are still on the same question
        if (activeIndex === state.currentIndex) {
            // AI Badge Logic
            const container = document.querySelector('.food-container');
            const existingBadge = container.querySelector('.ai-badge');
            if (existingBadge) existingBadge.remove();

            if (currentData.is_ai_generated) {
                const badge = document.createElement('div');
                badge.className = 'ai-badge';
                badge.textContent = 'AI IMAGE';
                container.appendChild(badge);
            }

            elements.foodImg.classList.remove('hidden');
        }

        // --- Hint Logic ---
        elements.hintBtn.onclick = (e) => {
            e.stopPropagation();

            // Mask Logic
            const desc = currentData.description || "説明はまだありません。";
            let maskedDesc = desc;

            // 伏せ字対象: 都道府県名 (例: "福岡県")
            const pref = currentData.prefecture;

            // "██県" などに置換。県だけでなく、都・道・府も含む全文字をマスクする方針か、
            // 「県名が出るとモザイク」という指示に基づき、プリフィクス付きでマスクする。
            // 指示: 「県名がでるとモザイクにする」「県だけでなく都道府県」
            // 対策: 都道府県名そのもの（例：東京都）を "████" (文字数分) に置換。
            // さらに、"東京" や "福岡" など、末尾の「都/道/府/県」を除いた呼び方もマスクする。

            const suffixes = ['都', '道', '府', '県'];
            let shortName = pref;
            suffixes.forEach(s => {
                if (shortName.endsWith(s)) {
                    shortName = shortName.slice(0, -1);
                }
            });

            // 1. Full match (e.g. "福岡県")
            const maskChar = "█";
            const fullMask = maskChar.repeat(pref.length);
            maskedDesc = maskedDesc.replaceAll(pref, fullMask);

            // 2. Short match (e.g. "福岡") (Except Hokkaido usually kept as is, but let's mask "北海" if it exists?)
            // Hokkaido ("北海道") shortName -> "北海" (This is rarely used alone for the region, usually "道内" or "北海道")
            // But let's be safe.
            if (shortName.length >= 2) {
                const shortMask = maskChar.repeat(shortName.length);
                maskedDesc = maskedDesc.replaceAll(shortName, shortMask);
            }

            openModal({
                name: "💡 HINT",
                description: maskedDesc
            }, elements.foodImg.src);
        };
    };

    // Helper to check if local file exists
    const checkImageExists = (url) => {
        if (!url) return Promise.resolve(false);
        return new Promise((resolve) => {
            const img = new Image();
            img.onload = () => resolve(true);
            img.onerror = () => resolve(false);
            img.src = url;
        });
    };

    // Fetch Thumbnail from Wikipedia API (Strict Title Match Mode)
    const fetchWikipediaImage = async (query) => {
        try {
            // Remove hash for title search (e.g. "から揚げ#ザンギ" -> "から揚げ")
            const title = query.split('#')[0];

            // Use props=pageimages with titles=... (and redirects=1 to follow redirects)
            const url = `https://ja.wikipedia.org/w/api.php?action=query&format=json&formatversion=2&prop=pageimages&titles=${encodeURIComponent(title)}&pithumbsize=500&redirects=1&origin=*`;

            const response = await fetch(url);
            const resData = await response.json();

            if (resData.query && resData.query.pages && resData.query.pages.length > 0) {
                const page = resData.query.pages[0];
                // Check if page is missing or has no thumbnail
                if (!page.missing && page.thumbnail) {
                    return page.thumbnail.source;
                }
            }
        } catch (e) {
            console.warn('Wikipedia fetch failed', e);
        }
        return null;
    };

    const getWrongOptions = (correctPref, count) => {
        const wrong = [];
        // Safety: ensure we have enough prefectures
        if (PREFECTURES.length <= 1) return Array(count).fill("不明");

        while (wrong.length < count) {
            const rand = PREFECTURES[Math.floor(Math.random() * PREFECTURES.length)];
            if (rand !== correctPref && !wrong.includes(rand)) {
                wrong.push(rand);
            }
        }
        return wrong;
    };

    const renderOptions = (options, correctPref) => {
        elements.optionsContainer.innerHTML = '';
        options.forEach(pref => {
            const btn = document.createElement('button');
            btn.className = 'option-btn';
            btn.textContent = pref;
            btn.onclick = () => handleAnswer(pref, correctPref, btn);
            elements.optionsContainer.appendChild(btn);
        });
    };

    // --- Answer Detail Modal Logic ---
    const answerModal = {
        self: document.getElementById('answer-modal'),
        title: document.getElementById('answer-title'),
        foodName: document.getElementById('answer-food-name'),
        prefecture: document.getElementById('answer-prefecture'),
        img: document.getElementById('answer-img'),
        desc: document.getElementById('answer-desc'),
        nextBtn: document.getElementById('next-question-btn')
    };

    const fetchWikipediaExtract = async (query) => {
        try {
            const title = query.split('#')[0];
            // prop=extracts, exintro (intro only), explaintext (plain text)
            const url = `https://ja.wikipedia.org/w/api.php?action=query&format=json&formatversion=2&prop=extracts&exintro&explaintext&titles=${encodeURIComponent(title)}&redirects=1&origin=*`;

            const response = await fetch(url);
            const resData = await response.json();

            if (resData.query && resData.query.pages && resData.query.pages.length > 0) {
                const page = resData.query.pages[0];
                if (!page.missing && page.extract) {
                    return page.extract;
                }
            }
        } catch (e) {
            console.warn('Wikipedia extract fetch failed', e);
        }
        return null;
    };

    const showAnswerModal = async (isCorrect, currentData) => {
        // remove previous listeners to avoid duplicates if reused
        const newBtn = answerModal.nextBtn.cloneNode(true);
        answerModal.nextBtn.parentNode.replaceChild(newBtn, answerModal.nextBtn);
        answerModal.nextBtn = newBtn;

        // Set Content
        answerModal.title.textContent = isCorrect ? "正解！🎉" : "残念...😢";
        answerModal.title.className = isCorrect ? "answer-title correct" : "answer-title incorrect";

        answerModal.foodName.textContent = currentData.name;
        answerModal.prefecture.textContent = `正解: ${currentData.prefecture}`;
        answerModal.img.src = elements.foodImg.src; // Reuse currently shown image

        // Initial Loading Text
        answerModal.desc.textContent = "詳細を読み込み中...";

        // Show Modal
        answerModal.self.classList.remove('hidden');

        // Fetch Detail (Now strictly from data)
        const wikiNote = document.getElementById('answer-wiki-link');

        // Update Description
        if (currentData.explanation) {
            // Use MAFF explanation
            answerModal.desc.textContent = currentData.explanation;
            // Hide or Change Wiki Note
            if (wikiNote) wikiNote.style.display = 'none';
        } else {
            // Fallback
            answerModal.desc.textContent = currentData.description || "説明が見つかりませんでした。";
            if (wikiNote) wikiNote.style.display = 'none';
        }

        // Setup Next Button
        answerModal.nextBtn.onclick = () => {
            answerModal.self.classList.add('hidden');
            nextQuestion();
        };
    };

    const handleAnswer = (selectedPref, correctPref, btnElement) => {
        if (state.isAnswering) return;
        state.isAnswering = true;

        const isCorrect = selectedPref === correctPref;
        const currentData = state.quizQueue[state.currentIndex];

        if (isCorrect) {
            btnElement.classList.add('correct');
            state.score++;
            elements.scoreVal.textContent = state.score;
            playCorrectSound();
        } else {
            btnElement.classList.add('incorrect');
            const buttons = elements.optionsContainer.querySelectorAll('button');
            buttons.forEach(b => {
                if (b.textContent === correctPref) b.classList.add('correct');
            });
            playWrongSound();
        }

        // Show Answer Modal instead of auto-advance
        // Small delay to let user see the result on buttons
        setTimeout(() => {
            showAnswerModal(isCorrect, currentData);
        }, 800);
    };

    const nextQuestion = () => {
        state.currentIndex++;
        if (state.currentIndex < state.totalQuestions) {
            showQuestion();
        } else {
            endGame();
        }
    };

    const endGame = () => {
        elements.finalScore.textContent = state.score;
        let msg = "また挑戦してね！";
        if (state.score === state.totalQuestions) msg = "完食！お見事です！🎉";
        else if (state.score >= state.totalQuestions * 0.8) msg = "満腹！さすが詳しいですね！😋";
        elements.resultMsg.textContent = msg;
        switchScreen('result');
    };

    const switchScreen = (id) => {
        Object.values(screens).forEach(s => {
            if (!s) return;
            s.classList.remove('active');
            s.classList.add('hidden');
        });
        if (screens[id]) {
            screens[id].classList.remove('hidden');
            setTimeout(() => screens[id].classList.add('active'), 10);
        }
    };

    const shuffleArray = (arr) => {
        for (let i = arr.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [arr[i], arr[j]] = [arr[j], arr[i]];
        }
        return arr;
    };

    // --- Archive / Test Mode Logic ---

    const openArchive = () => {
        initArchiveTabs();
        // Default to first available prefecture or Hokkaido
        const firstPref = PREFECTURES.length > 0 ? PREFECTURES[0] : '北海道';
        renderArchive(firstPref);
        switchScreen('archive');
    };

    const initArchiveTabs = () => {
        elements.archiveTabs.innerHTML = '';
        const targetPrefs = PREFECTURES.length > 0 ? PREFECTURES : ["北海道"];

        targetPrefs.forEach(pref => {
            const tab = document.createElement('button');
            tab.className = 'archive-tab';
            // Simple logic: just mark the first one active initially? 
            // Or let renderArchive handle it? 
            // For now, let's just create them.
            tab.textContent = pref;
            tab.onclick = () => {
                document.querySelectorAll('.archive-tab').forEach(t => t.classList.remove('active'));
                tab.classList.add('active');
                renderArchive(pref);
            };
            elements.archiveTabs.appendChild(tab);
        });

        // Activate first one
        if (elements.archiveTabs.firstChild) {
            elements.archiveTabs.firstChild.classList.add('active');
        }
    };

    const renderArchive = (prefecture) => {
        elements.archiveGrid.innerHTML = '';

        // Filter from current data
        const items = data ? data.filter(f => f.prefecture === prefecture) : [];

        items.forEach(async item => {
            // Card container (Div, click for Source)
            const card = document.createElement('div');
            const sourceUrl = item.link || '#';

            card.className = 'archive-item';

            // Image Wrapper
            const imgWrapper = document.createElement('div');
            imgWrapper.className = 'img-wrapper';

            // Click on image opens Source (MAFF)
            imgWrapper.onclick = () => window.open(sourceUrl, '_blank');
            imgWrapper.style.cursor = 'pointer';

            const img = document.createElement('img');
            img.alt = item.name;

            // Image loading
            if (item.image_download_allowed === false) {
                img.src = "images/no_image.png";
            } else {
                const localExists = await checkImageExists(item.img);
                if (localExists) {
                    img.src = item.img;
                } else {
                    // Return placeholder if local missing
                    const text = encodeURIComponent(item.name);
                    img.src = `https://placehold.jp/24/orange/white/200x200.png?text=${text}`;
                }
            }

            // Google Search Button
            const googleBtn = document.createElement('button');
            googleBtn.className = 'archive-google-btn';
            googleBtn.textContent = 'G';
            googleBtn.title = 'Google検索';
            googleBtn.onclick = (e) => {
                e.stopPropagation();
                const googleQuery = `${item.prefecture} ${item.name}`;
                window.open(`https://www.google.com/search?q=${encodeURIComponent(googleQuery)}&tbm=isch`, '_blank');
            };

            // Description Chat Button
            const chatBtn = document.createElement('button');
            chatBtn.className = 'archive-chat-btn';
            chatBtn.textContent = '💬';
            chatBtn.title = '郷土料理の説明';
            chatBtn.onclick = (e) => {
                e.stopPropagation();
                openModal(item, img.src);
            };

            imgWrapper.appendChild(img);
            imgWrapper.appendChild(googleBtn);
            imgWrapper.appendChild(chatBtn);

            if (item.is_ai_generated) {
                const badge = document.createElement('div');
                badge.className = 'ai-badge';
                badge.textContent = 'AI IMAGE';
                // Adjust position small for archive
                badge.style.fontSize = '0.6rem';
                badge.style.padding = '1px 4px';
                imgWrapper.appendChild(badge);
            }

            const name = document.createElement('p');
            name.textContent = item.name;
            name.onclick = () => window.open(sourceUrl, '_blank'); // Name also links to source

            card.appendChild(imgWrapper);
            card.appendChild(name);
            elements.archiveGrid.appendChild(card);
        });
    };

    // --- Modal Logic ---
    const modal = document.getElementById('desc-modal');
    const closeModalBtn = document.getElementById('close-modal-btn');
    const modalTitle = document.getElementById('modal-title');
    const modalImg = document.getElementById('modal-img');
    const modalDesc = document.getElementById('modal-desc');

    const openModal = (item, imgSrc) => {
        modalTitle.textContent = item.name;
        modalImg.src = imgSrc;
        modalDesc.textContent = item.explanation || item.description || "説明はまだありません。";
        modal.classList.remove('hidden');
    };

    if (closeModalBtn) {
        closeModalBtn.onclick = () => {
            modal.classList.add('hidden');
        };
    }

    // Close modal when clicking outside
    window.onclick = (event) => {
        if (event.target == modal) {
            modal.classList.add('hidden');
        }
    };

    // --- Init ---
    elements.startBtn.disabled = false;
    elements.testModeBtn.disabled = false;

    elements.startBtn.addEventListener('click', initGame);
    elements.restartBtn.addEventListener('click', initGame);
    elements.testModeBtn.addEventListener('click', openArchive);
    elements.closeArchiveBtn.addEventListener('click', () => switchScreen('start'));
    elements.backToMenuBtn.addEventListener('click', () => switchScreen('start'));
});
