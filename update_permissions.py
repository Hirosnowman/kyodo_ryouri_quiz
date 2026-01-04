import os
import urllib.request
import urllib.error
import urllib.parse
from html.parser import HTMLParser
import json
import time
import re
import concurrent.futures

# Configuration
OUTPUT_DIR = r"c:\Users\geten\Documents\Antigravity\kyodo_ryouri_quiz"
DATA_FILE = os.path.join(OUTPUT_DIR, "food_data.js")

# Headers to mimic a browser
HEADERS = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
}

# Simple HTML Parser to extract text
class TextExtractor(HTMLParser):
    def __init__(self):
        super().__init__()
        self.output = []
    
    def handle_data(self, data):
        self.output.append(data)
    
    def get_text(self):
        return "".join(self.output)

def load_data():
    print("Loading data...")
    if not os.path.exists(DATA_FILE):
        print("Data file not found.")
        return []
    
    with open(DATA_FILE, 'r', encoding='utf-8') as f:
        content = f.read()
        print(f"File content length: {len(content)}")
        # Extract JSON part
        match = re.search(r'const FOOD_DATA = (\[.*\]);', content, re.DOTALL)
        if match:
            print("Regex match found.")
            try:
                data = json.loads(match.group(1))
                print(f"JSON parsed successfully. Items: {len(data)}")
                return data
            except json.JSONDecodeError as e:
                print(f"JSON Decode Error: {e}")
                return []
        else:
            print("Regex duplicate match failed.")
            print(f"Snippet: {content[:100]} ... {content[-100:]}")
    return []

def save_data(data):
    js_content = f"const FOOD_DATA = {json.dumps(data, ensure_ascii=False, indent=4)};"
    with open(DATA_FILE, 'w', encoding='utf-8') as f:
        f.write(js_content)

def check_permission(item):
    url = item.get('link')
    if not url:
        return item

    try:
        # random sleep to be polite
        time.sleep(0.5) 
        
        req = urllib.request.Request(url, headers=HEADERS)
        with urllib.request.urlopen(req, timeout=10) as response:
            content = response.read().decode('utf-8', errors='ignore')
            
        parser = TextExtractor()
        parser.feed(content)
        text_content = parser.get_text()
        
        is_allowed = False
        allowed_phrases = [
            "ZIPファイル の解凍にはソフトウェア・アプリが別途必要になる場合があります。",
            "ダウンロードできる画像は許可なく",
            "ダウンロード可能な画像を使用する場合は"
        ]
        
        for phrase in allowed_phrases:
            if phrase in text_content:
                is_allowed = True
                break
        
        item['image_download_allowed'] = is_allowed
        
        # Clean up old key if exists
        if 'image_locked' in item:
            del item['image_locked']
        
        status_str = "OK" if is_allowed else "LOCKED"
        print(f"[{status_str}] {item['name']}")
        
        return item
        
    except Exception as e:
        print(f"Exception checking {url}: {e}")
        return item

def main():
    data = load_data()
    print(f"Loaded {len(data)} items.")
    
    updated_data = []
    
    # We can process in parallel
    with concurrent.futures.ThreadPoolExecutor(max_workers=5) as executor:
        # Submit all tasks
        future_to_item = {executor.submit(check_permission, item): item for item in data}
        
        count = 0
        for future in concurrent.futures.as_completed(future_to_item):
            res = future.result()
            updated_data.append(res)
            count += 1
            if count % 20 == 0:
                print(f"Processed {count}/{len(data)}")
    
    save_data(updated_data)
    print("Done scanning permissions.")

if __name__ == "__main__":
    main()
