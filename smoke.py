import http.server,threading,functools
srv=http.server.ThreadingHTTPServer(("127.0.0.1",8815),functools.partial(http.server.SimpleHTTPRequestHandler,directory="dist"));threading.Thread(target=srv.serve_forever,daemon=True).start()
from playwright.sync_api import sync_playwright, expect
import os
p=sync_playwright().start()
b=p.chromium.launch(args=['--no-sandbox','--disable-gpu'])
t=b.new_page(viewport={'width':390,'height':844})
t.on('pageerror',lambda e:print('ERR',e))
t.on('console',lambda e:print(e.text[:160]))
t.goto('http://127.0.0.1:8815/WitchReader.html')
print(t.evaluate('async()=> (await navigator.storage.getDirectory()).kind'))
from reportlab.pdfgen.canvas import Canvas
import tempfile
tmp=tempfile.TemporaryDirectory()
base=tmp.name+'/'
from zipfile import ZipFile
c=Canvas(base+'sample.pdf');c.setTitle('El jardín de ceniza');c.setAuthor('Gabriel')
for i in range(3):
 c.drawString(90,700,'Una historia de prueba '+str(i+1));c.showPage()
c.save()
with ZipFile(base+'sample.epub','w') as z:
 z.writestr('META-INF/container.xml','<container><rootfile full-path="OPS/main.opf"/></container>')
 z.writestr('OPS/main.opf','<package><metadata><title>La luna</title><creator>Mona</creator></metadata><manifest><item id="a" href="a.xhtml"/><item id="b" href="b.xhtml"/></manifest><spine><itemref idref="a"/><itemref idref="b"/></spine></package>')
 for n in 'ab':z.writestr('OPS/'+n+'.xhtml','<html><body><h1>Capítulo '+n+'</h1><p>Una prueba de lectura y anotación.</p></body></html>')
t.set_default_timeout(3500)
t.screenshot(path=base+'start.png')
t.set_input_files('#files',[base+'sample.pdf',base+'sample.epub'])
t.wait_for_timeout(950);print(t.locator('body').inner_text()[:400])
for title in ['El jardín','La luna']:
 t.locator('.card').filter(has_text=title).click()
 t.click('#details .primary');t.click('#next');t.wait_for_timeout(400)
 print(t.locator('#reader').inner_text()[:130])
 t.locator('.textLayer span,article p').first.evaluate('(e)=>{const r=document.createRange();r.selectNodeContents(e);getSelection().removeAllRanges();getSelection().addRange(r)}')
 t.click('#cite');t.click('#notes');t.fill('textarea','Mi nota');t.click('#details .primary')
 t.reload();t.locator('.card').filter(has_text=title).click();t.click('#details .primary');t.wait_for_timeout(500)
 assert t.input_value('#pos')=='2'
 t.click('#notes');assert t.locator('aside').count()==2
 t.click('#close');t.click('#back')
print('PASS')
t.click('#help')
with t.expect_download() as d:t.get_by_text('Exportar anotaciones',exact=False).click()
d.value.save_as(base+'backup.json')
t.evaluate('localStorage.clear()');t.reload();t.set_input_files('#files',[base+'sample.pdf',base+'sample.epub'])
t.wait_for_timeout(1000);t.click('#help');t.set_input_files('#restore',base+'backup.json');t.click('#details .primary')
assert t.locator('.card em').all_text_contents()[0].startswith('Pág. 2')
print('RESTORE PASS')
for title in ['El jardín','La luna']:
 t.locator('.card').filter(has_text=title).click();t.click('#details .primary')
 expect(t.locator('#pos')).to_have_value('2');t.wait_for_selector('#viewport > *')
 t.click('#theme');t.get_by_text('Claro',exact=True).click();t.get_by_text('Listo',exact=True).click()
 assert t.evaluate("getComputedStyle(document.querySelector('#viewport')).backgroundColor")=='rgb(252, 252, 251)'
 t.click('#theme');t.get_by_text('Nocturno',exact=True).click();t.get_by_text('Listo',exact=True).click()
 if title=='El jardín':assert 'invert' in t.locator('#viewport canvas').evaluate('(c)=>getComputedStyle(c).filter')
 t.click('#find');t.fill('form input','prueba');t.click('form button');t.locator('.result').first.click()
 expect(t.locator('#pos')).to_have_value('1')
 t.click('#bookmark');t.click('#focusMode');t.click('#exitFocus')
 t.reload();t.locator('.card').filter(has_text=title).click();t.click('#details .primary')
 t.wait_for_selector('#bookmark[aria-pressed="true"]')
 t.click('#notes');t.fill('#details input','marcador');assert t.locator('aside:visible').count()==1
 t.click('#close');t.click('#back')
print('READING PASS')
