from playwright.sync_api import sync_playwright
from pathlib import Path
import json,os
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ.get("CHROMIUM","/usr/bin/chromium"),args=['--no-sandbox'])
 for width in [1280,360]:
  p=b.new_page(viewport={'width':width,'height':850})
  errors=[]
  p.on("pageerror",lambda error:errors.append(str(error)))
  quick_check = Path(__file__).resolve().parents[3] / "Frontend" / "offline" / "SellerProfit_Quick_Check.html"
  p.goto(quick_check.as_uri())
  assert not errors,errors
  assert '25.33' in p.inner_text('#profit'),p.inner_text('body')
  assert '457.39' in p.inner_text('#prices')
  assert p.evaluate("document.documentElement.scrollWidth<=window.innerWidth")
  p.click('text=All kept')
  assert '429.25' in p.inner_text('#prices')
  p.uncheck('#pc')
  assert '50.19' in p.inner_text('#profit')
  p.click('text=Stress case')
  p.check('#pc')
  assert '482.62' in p.inner_text('#prices')
  p.fill('#returns','90')
  assert p.is_visible('#error') and not p.is_visible('#panel')
  p.click('#reset')
  p.fill('#sale','499')
  assert 'Meets target' in p.inner_text('#decision')
  with p.expect_download() as download:p.click('#download')
  data=json.load(open(download.value.path()))
  assert data['inputs']['sale']=='499'
  assert not errors,errors
  print('PASS Chromium',width,'px, example, margin, ITC, stress, invalid outcomes, reset, new price and JSON download')
 b.close()
