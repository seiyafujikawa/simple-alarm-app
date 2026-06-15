"""
SUUMO スクレイピングスクリプト
必要なインストール:
    pip install playwright openpyxl
    playwright install chromium
"""

import asyncio
import csv
import re
from playwright.async_api import async_playwright

URL = "https://suumo.jp/jj/chintai/ichiran/FR301FC001/?ar=010&bs=040&ta=01&sc=01222&cb=0.0&ct=9999999&et=9999999&cn=9999999&mb=0&mt=9999999&shkr1=03&shkr2=03&shkr3=03&shkr4=03&fw2=&srch_navi=1"
TARGET_COUNT = 100
OUTPUT_FILE = "suumo_results.csv"


async def scrape():
    results = []

    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True)
        page = await browser.new_page()

        page_num = 1

        while len(results) < TARGET_COUNT:
            if page_num == 1:
                target_url = URL
            else:
                target_url = URL + f"&pn={page_num}"

            print(f"ページ {page_num} を取得中... (現在 {len(results)} 件)")
            await page.goto(target_url, wait_until="domcontentloaded", timeout=30000)
            await page.wait_for_timeout(2000)

            items = await page.query_selector_all(".cassetteitem")

            if not items:
                print("物件が見つかりませんでした。終了します。")
                break

            for item in items:
                if len(results) >= TARGET_COUNT:
                    break

                # アパート名
                name_el = await item.query_selector(".cassetteitem_content-title")
                name = (await name_el.inner_text()).strip() if name_el else ""

                # 築年数
                age_el = await item.query_selector(".cassetteitem_content-label")
                age = (await age_el.inner_text()).strip() if age_el else ""
                age = re.sub(r"\s+", " ", age)

                # 賃料（複数部屋ある場合は最初の部屋の賃料）
                rent_el = await item.query_selector(".cassetteitem_price--rent")
                rent = (await rent_el.inner_text()).strip() if rent_el else ""

                if name:
                    results.append({
                        "アパート名": name,
                        "築年数": age,
                        "賃料": rent,
                    })

            # 次ページがあるか確認
            next_btn = await page.query_selector(".pagination-parts a[rel='next'], .pagination li.is-current + li a")
            if not next_btn:
                print("次ページなし。終了します。")
                break

            page_num += 1

        await browser.close()

    # CSV出力
    with open(OUTPUT_FILE, "w", newline="", encoding="utf-8-sig") as f:
        writer = csv.DictWriter(f, fieldnames=["アパート名", "築年数", "賃料"])
        writer.writeheader()
        writer.writerows(results)

    print(f"\n完了！ {len(results)} 件を {OUTPUT_FILE} に保存しました。")
    for r in results[:5]:
        print(r)


if __name__ == "__main__":
    asyncio.run(scrape())
