import os
import requests
from bs4 import BeautifulSoup
import urllib.parse
import zipfile
import io
from PIL import Image
import json
import time
import re

# Configuration
BASE_URL = "https://www.maff.go.jp/j/keikaku/syokubunka/k_ryouri/search_menu/area/index.html"
ROOT_URL = "https://www.maff.go.jp"
OUTPUT_DIR = r"c:\Users\geten\Documents\Antigravity\kyodo_ryouri_quiz"
IMAGES_DIR = os.path.join(OUTPUT_DIR, "images")
DATA_FILE = os.path.join(OUTPUT_DIR, "food_data.js")

# Headers to mimic a browser
HEADERS = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
}

def setup():
    if not os.path.exists(IMAGES_DIR):
        os.makedirs(IMAGES_DIR)
    print(f"Images folder: {IMAGES_DIR}")

def get_soup(url):
    try:
        time.sleep(1) # Polite delay
        resp = requests.get(url, headers=HEADERS, timeout=10)
        resp.raise_for_status()
        resp.encoding = resp.apparent_encoding
        return BeautifulSoup(resp.text, 'html.parser')
    except Exception as e:
        print(f"Error fetching {url}: {e}")
        return None

def resize_image(image_bytes, save_path, max_size=(800, 800)):
    try:
        img = Image.open(io.BytesIO(image_bytes))
        img.thumbnail(max_size, Image.Resampling.LANCZOS)
        
        # Convert to RGB if necessary (e.g. for PNGs with alpha channel being saved as JPG)
        if img.mode in ("RGBA", "P"):
            img = img.convert("RGB")
            
        img.save(save_path, "JPEG", quality=85)
        return True
    except Exception as e:
        print(f"Error resizing image: {e}")
        return False

def scrape():
    setup()
    
    # 1. Get Prefecture Links
    soup = get_soup(BASE_URL)
    if not soup:
        return

    # Looking for links to area/xxxx.html
    # The selector might need adjustment based on valid page structure.
    # Based on index page analysis, links are in a map or list.
    # Let's find all links containing 'search_menu/area/' and not 'index.html'
    
    pref_links = []
    seen = set()
    for a in soup.find_all('a', href=True):
        href = a['href']
        full_url = urllib.parse.urljoin(BASE_URL, href)
        if '/search_menu/area/' in full_url and 'index.html' not in full_url:
            if full_url not in seen:
                pref_links.append((a.text.strip(), full_url))
                seen.add(full_url)
    
    print(f"Found {len(pref_links)} prefectures.")
    
    food_data = []

    # 2. Iterate Prefectures
    import concurrent.futures

    # Collect all cuisine URLs first to parallelize efficiently
    all_cuisine_urls = []
    
    def process_prefecture(pref_info):
        pref_name, pref_url = pref_info
        print(f"Scanning {pref_name}...")
        p_soup = get_soup(pref_url)
        if not p_soup:
            return []
        
        c_links = []
        c_seen = set()
        for a in p_soup.find_all('a', href=True):
            href = a['href']
            full_url = urllib.parse.urljoin(pref_url, href)
            if '/search_menu/menu/' in full_url and 'index.html' not in full_url:
                if full_url not in c_seen:
                    c_links.append((pref_name, full_url))
                    c_seen.add(full_url)
        return c_links

    with concurrent.futures.ThreadPoolExecutor(max_workers=5) as executor:
        results = executor.map(process_prefecture, pref_links)
        for res in results:
            all_cuisine_urls.extend(res)
            
    print(f"Found total {len(all_cuisine_urls)} cuisines. Starting details fetch...")
    
    # 4. Process Cuisines in Parallel
    food_data = []
    
    def process_cuisine(info):
        pref_name, c_url = info
        try:
            c_soup = get_soup(c_url)
            if not c_soup:
                return None
            
            # Extract Name
            # Try specific span class first (common in some pages like Iwate)
            name_tag = c_soup.find('span', class_='name')
            if name_tag:
                full_name = name_tag.text.strip()
            else:
                # Fallback to h2, but be careful of prefecture name headers
                h2s = c_soup.find_all('h2')
                full_name = ""
                for h2 in h2s:
                    text = h2.text.strip()
                    # Skip if it matches prefecture name exact or contains "県" and is short (heuristic)
                    if text == pref_name:
                        continue
                    full_name = text
                    break
                
                if not full_name and h2s:
                    full_name = h2s[0].text.strip()

            if not full_name:
                return None

            name_match = re.match(r'([^（\(]+)', full_name)
            clean_name = name_match.group(1).strip() if name_match else full_name
            
            # Extract History
            explanation = ""
            hist_header = c_soup.find('h3', string=re.compile(r'歴史・由来'))
            if hist_header:
                content_node = hist_header.find_next_sibling()
                while content_node and content_node.name != 'h3':
                    if content_node.name == 'p':
                        explanation += content_node.text.strip()
                    elif content_node.name is None:
                        explanation += content_node.strip()
                    content_node = content_node.next_sibling
            
            description = explanation[:60] + "..." if len(explanation) > 60 else explanation
            
            # Extract Image
            img_filename = ""
            
            # 1. Try ZIP download first (High Res)
            zip_links = c_soup.find_all('a', href=re.compile(r'\.zip$'))
            if zip_links:
                zip_href = zip_links[0]['href']
                zip_url = urllib.parse.urljoin(c_url, zip_href)
                try:
                    # Short timeout for image DL
                    z_resp = requests.get(zip_url, headers=HEADERS, timeout=10)
                    z_resp.raise_for_status()
                    with zipfile.ZipFile(io.BytesIO(z_resp.content)) as z:
                        img_files = [f for f in z.namelist() if f.lower().endswith(('.jpg', '.jpeg', '.png'))]
                        if img_files:
                            with z.open(img_files[0]) as img_file:
                                img_data = img_file.read()
                                base_fname = f"{clean_name}_{pref_name}.jpg".replace(" ", "_").replace("/", "_")
                                save_path = os.path.join(IMAGES_DIR, base_fname)
                                if resize_image(img_data, save_path):
                                    img_filename = f"images/{base_fname}"
                except Exception:
                    pass
            
            # 2. Fallback to extraction from img tag if no zip image found
            if not img_filename:
                # Look for images in h2 or with specific class
                target_imgs = []
                # Strategy A: images inside h2
                for h2 in c_soup.find_all('h2'):
                    img = h2.find('img')
                    if img: target_imgs.append(img)
                
                # Strategy B: images with main class
                if not target_imgs:
                    target_imgs = c_soup.find_all('img', class_='resp_img')
                
                for img in target_imgs:
                    src = img.get('src')
                    if not src: continue
                    # Filter out logos/icons
                    if 'icon' in src or 'btn' in src or 'logo' in src:
                        continue
                        
                    img_url = urllib.parse.urljoin(c_url, src)
                    try:
                        i_resp = requests.get(img_url, headers=HEADERS, timeout=10)
                        i_resp.raise_for_status()
                        img_data = i_resp.content
                        base_fname = f"{clean_name}_{pref_name}.jpg".replace(" ", "_").replace("/", "_")
                        save_path = os.path.join(IMAGES_DIR, base_fname)
                        if resize_image(img_data, save_path):
                            img_filename = f"images/{base_fname}"
                            break # Success matches
                    except Exception as e:
                        print(f"Failed to download fallback image {img_url}: {e}")

            # Check for download permission (Whitelist approach)
            image_download_allowed = False
            text_content = c_soup.get_text()
            allowed_phrases = [
                "ZIPファイル の解凍にはソフトウェア・アプリが別途必要になる場合があります。",
                "ダウンロードできる画像は許可なく"
            ]
            for phrase in allowed_phrases:
                if phrase in text_content:
                    image_download_allowed = True
                    break
            
            if not image_download_allowed:
                print(f"  [LOCKED] Image download prohibited for {clean_name}")
            
            return {
                "name": clean_name,
                "prefecture": pref_name,
                "img": img_filename,
                "description": description,
                "explanation": explanation,
                "link": c_url,
                "search_word": clean_name,
                "image_download_allowed": image_download_allowed
            }
        except Exception as e:
            print(f"Error processing {c_url}: {e}")
            return None

    # Use as_completed for incremental updates
    completed_count = 0
    with concurrent.futures.ThreadPoolExecutor(max_workers=10) as executor:
        # Submit all tasks
        future_to_url = {executor.submit(process_cuisine, info): info for info in all_cuisine_urls}
        
        for future in concurrent.futures.as_completed(future_to_url):
            res = future.result()
            if res:
                food_data.append(res)
                completed_count += 1
                
                # Incremental Save every 10 items
                if completed_count % 10 == 0:
                    js_content = f"const FOOD_DATA = {json.dumps(food_data, ensure_ascii=False, indent=4)};"
                    with open(DATA_FILE, 'w', encoding='utf-8') as f:
                        f.write(js_content)
                    print(f"  [Auto-Save] Saved {len(food_data)} items.")

    # Final Write
    js_content = f"const FOOD_DATA = {json.dumps(food_data, ensure_ascii=False, indent=4)};"
    with open(DATA_FILE, 'w', encoding='utf-8') as f:
        f.write(js_content)
    
    print(f"Done! Saved {len(food_data)} items to {DATA_FILE}")

if __name__ == "__main__":
    scrape()
