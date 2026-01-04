import requests
from bs4 import BeautifulSoup

url = "https://www.maff.go.jp/j/keikaku/syokubunka/k_ryouri/search_menu/menu/ha_gesshou_mochi_nara.html"
headers = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
}

resp = requests.get(url, headers=headers)
# resp.encoding = resp.apparent_encoding # Let's see what it defaults to or detects
print(f"Apparent encoding: {resp.apparent_encoding}")
print(f"ISO encoding: {resp.encoding}")

soup = BeautifulSoup(resp.content, 'html.parser')
print(f"Soup encoding: {soup.original_encoding}")

text = soup.get_text()

if "この画像は、ダウンロードできません" in html:
    print("Found exact phrase: 'この画像は、ダウンロードできません'")
else:
    print("Exact phrase NOT found.")

if "ダウンロードできません" in html:
    print("Found partial phrase: 'ダウンロードできません'")
else:
    print("Partial phrase 'ダウンロードできません' NOT found.")

if "画像提供元" in html:
    print("Found '画像提供元'")

# Print context around "画像"
soup = BeautifulSoup(html, 'html.parser')
# Find all elements containing "ダウンロード"
for element in soup.find_all(string=lambda text: "ダウンロード" in text if text else False):
    print(f"Found match: '{element.strip()}' in tag {element.parent.name}")
    print(f"Parent Class: {element.parent.get('class')}")
