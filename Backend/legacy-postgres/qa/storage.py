"""Browser-local recovery and handoff tests. Use a fresh temporary browser profile."""
import os,json
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[3]
url=(root/'Frontend'/'offline'/'SellerProfit_Dashboard.html').as_uri()
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROMIUM'],args=['--no-sandbox'])
 ctx=b.new_context()
 ctx.set_default_timeout(5000)
 errors=[]
 def new():
  p=ctx.new_page()
  p.on('pageerror',lambda error:errors.append(str(error)))
  p.goto(url)
  p.locator('#sale').wait_for()
  return p
 def click(p,name):
  p.get_by_role('button',name=name,exact=True).first.click()
 a=new()
 btab=new()
 a.fill('#buy','13')
 a.fill('#sale','119.20')
 a.fill('#fixed','1000')
 a.locator('summary').last.click()
 a.fill('#ret','0')
 a.fill('#rto','0')
 click(a,'Profit')
 assert a.locator('.numbers .between').last.locator('b').inner_text()=='100'
 assert a.locator('.money').inner_text()=='₹0.00'
 print('PASS exact zero and 100-order boundary visible')
 click(a,'Save product')
 btab.get_by_role('alert').wait_for()
 btab.fill('#sale','23')
 a.reload()
 assert a.locator('#sale').input_value()=='119.20'
 assert a.evaluate("JSON.parse(localStorage.getItem('sellerprofit-v6')).list.length")==1
 print('PASS stale browser tab cannot overwrite newer estimates in sequential edits')
 btab.close()
 click(a,'Export')
 with a.expect_download() as dl:click(a,'Back up saved products (1)')
 a.get_by_label('Close',exact=True).click()
 saved=dl.value.path()
 a.evaluate("localStorage.setItem('sellerprofit-v6','{oops')")
 a.reload()
 a.get_by_role('alert').wait_for()
 assert a.evaluate("localStorage.getItem('sellerprofit-v6')")=='{oops'
 print('PASS unreadable storage preserved with warning')
 a.evaluate("localStorage.removeItem('sellerprofit-v6')")
 a.reload()
 click(a,'Export')
 a.locator('input[type=file]').set_input_files(saved)
 a.wait_for_selector('dialog',state='detached')
 a.reload()
 click(a,'Saved products 1')
 assert a.locator('tbody tr').count()==1
 assert '₹119.20' in a.locator('tbody tr').inner_text()
 print('PASS restored backup after browser storage reset')
 click(a,'Import')
 a.locator('input[type=file]').set_input_files(str(root/'SellerProfit_Import.csv'))
 click(a,'Import and compare (2)')
 a.wait_for_function("document.querySelectorAll('tbody tr').length===2")
 assert '₹91.36' in a.locator('tbody').inner_text()
 print('PASS supplied CSV imported, expected first product profit')
 assert not errors, errors
 b.close()
