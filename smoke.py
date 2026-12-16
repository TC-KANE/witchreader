import http.server,threading,functools
srv=http.server.ThreadingHTTPServer(("127.0.0.1",8815),functools.partial(http.server.SimpleHTTPRequestHandler,directory="dist"));threading.Thread(target=srv.serve_forever,daemon=True).start()
from playwright.sync_api import sync_playwright, expect
import os
p=sync_playwright().start()
b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM'),args=['--no-sandbox','--disable-gpu'])
t=b.new_page(has_touch=True,viewport={'width':390,'height':844})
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
 t.click('#next');t.wait_for_timeout(400)
 print(t.locator('#reader').inner_text()[:130])
 t.locator('.textLayer span,article p').first.evaluate('(e)=>{const r=document.createRange();r.selectNodeContents(e);getSelection().removeAllRanges();getSelection().addRange(r)}')
 t.click('#cite');t.click('.palette button:nth-child(3)');t.click('#details .primary');t.click('#notes');t.fill('textarea','Mi nota');t.click('#details .primary')
 t.reload();t.locator('.card').filter(has_text=title).click();t.wait_for_timeout(500)
 assert t.input_value('#pos')=='2'
 t.click('#notes');assert t.locator('aside').count()==2
 t.click('#close');t.click('#back')
print('PASS')
t.click('#help')
with t.expect_download() as d:t.get_by_text('Exportar anotaciones',exact=False).click()
d.value.save_as(base+'backup.json')
t.evaluate('localStorage.clear()');t.reload();t.set_input_files('#files',[base+'sample.pdf',base+'sample.epub'])
t.wait_for_timeout(1000);t.click('#help');t.set_input_files('#restore',base+'backup.json');t.click('#details .primary')
assert t.locator('.card em').all_text_contents()[0].endswith('%')
print('RESTORE PASS')
for title in ['El jardín','La luna']:
 t.locator('.card').filter(has_text=title).click()
 expect(t.locator('#pos')).to_have_value('2');t.wait_for_selector('#viewport > *')
 t.click('#theme');t.get_by_text('Claro',exact=True).click();t.get_by_text('Listo',exact=True).click()
 assert t.evaluate("getComputedStyle(document.querySelector('#viewport')).backgroundColor")=='rgb(252, 252, 251)'
 t.click('#theme');t.get_by_text('Nocturno',exact=True).click();t.get_by_text('Listo',exact=True).click()
 if title=='El jardín':assert 'invert' in t.locator('#viewport canvas').evaluate('(c)=>getComputedStyle(c).filter')
 t.click('#find');t.fill('form input','prueba');t.click('form button');t.locator('.result').first.click()
 expect(t.locator('#pos')).to_have_value('1')
 t.click('#bookmark');t.tap('#viewport');expect(t.locator('#back')).to_be_hidden();assert t.is_visible('#meter');t.tap('#viewport');expect(t.locator('#back')).to_be_visible()
 t.reload();t.locator('.card').filter(has_text=title).click()
 t.wait_for_selector('#bookmark[aria-pressed="true"]')
 t.click('#notes');t.fill('#details input','marcador');assert t.locator('aside:visible').count()==1
 t.click('#close');t.click('#back')
print('READING PASS')

card=t.locator('.card').filter(has_text='El jardín')
card.click(delay=660)
t.get_by_text('Agregar a Estudio',exact=True).click()
t.click('[data-tab=study]');assert t.locator('.card').count()==1
t.click('[data-tab=current]');assert t.locator('.card').count()==0
t.click('[data-tab=all]')
for width in [320,390,1050]:
 t.set_viewport_size({'width':width,'height':780})
 assert t.evaluate('document.documentElement.scrollWidth<=innerWidth')
 assert t.locator('#filter').bounding_box()['width']>=104
t.set_viewport_size({'width':390,'height':844})
t.screenshot(path=base+'library.png');t.wait_for_timeout(300)
cdp=t.context.new_cdp_session(t)
def swipe(x1,x2):
 for i in range(7):
  cdp.send('Input.dispatchTouchEvent',{'type':'touchStart' if i==0 else 'touchMove','touchPoints':[{'x':x1+(x2-x1)*i/6,'y':400}]})
 cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
 t.wait_for_timeout(400)
for title in ['El jardín','La luna']:
 t.locator('.card').filter(has_text=title).tap()
 t.wait_for_selector('#viewport > *')
 swipe(310,60);expect(t.locator('#pos')).to_have_value('2')
 t.click('#notes');assert t.locator('aside').filter(has_text='Alta').count()==1
 t.get_by_text('Color',exact=True).click();t.locator('input.pick').evaluate("(e)=>{e.value='#9944aa';e.dispatchEvent(new Event('input'))}");t.click('#details .primary')
 assert t.locator('aside').filter(has_text='Personalizada').count()==1
 t.click('#close');swipe(60,310);expect(t.locator('#pos')).to_have_value('1')
 t.click('#theme');t.click('#plus');t.wait_for_timeout(350);assert '115%' in t.locator('#details').inner_text()
 t.click('#minus');t.click('#close');t.click('#back')
print('GESTURES AND STUDY PASS')

t.click('[data-tab=done]');assert t.locator('.card').count()==1
t.locator('.card').first.click(delay=620);t.get_by_text('Volver a En lectura',exact=True).click()
t.click('[data-tab=current]');assert t.locator('.card').count()==1
t.click('[data-tab=all]')
c=Canvas(base+'manual.pdf');c.setTitle('Apuntes de anatomía');c.drawString(60,500,'Facultad de medicina');c.showPage();c.save()
t.set_input_files('#files',base+'manual.pdf');expect(t.locator('.card')).to_have_count(3)
t.click('[data-tab=study]');expect(t.locator('.card')).to_have_count(2)
t.locator('.card').filter(has_text='anatomía').click(delay=640)
t.get_by_text('Mover a Libros',exact=True).click()
t.reload();t.click('[data-tab=study]');expect(t.locator('.card')).to_have_count(1)
print('CLASSIFICATION PASS')

# A partly turned page must track the finger without committing a new location.
def touch(kind,x=0,y=380):
 cdp.send('Input.dispatchTouchEvent',{'type':'touch'+kind,'touchPoints':[] if kind in ('End','Cancel') else [{'x':x,'y':y}]})
def pause_turn():
 touch('Start',330)
 touch('Move',288)
 touch('Move',168)
 t.wait_for_selector('.sheet')
 assert -184<t.locator('#viewport').bounding_box()['x']<-135
def still():
 return t.locator('#viewport').evaluate('(v)=>[v.scrollTop,v.firstElementChild.getBoundingClientRect().y,v.clientHeight]')
t.click('[data-tab=all]')
for title in ['El jardín','La luna']:
 t.locator('.card').filter(has_text=title).tap()
 t.wait_for_selector('#viewport > *')
 t.wait_for_timeout(310)
 pause_turn()
 if title=='La luna':
  assert t.locator('#viewport article').evaluate('(e)=>getComputedStyle(e).lineHeight')==t.locator('.sheet article').evaluate('(e)=>getComputedStyle(e).lineHeight')
 touch('Move',321);touch('End')
 t.wait_for_timeout(400)
 expect(t.locator('#pos')).to_have_value('1')
 assert not t.locator('.sheet').count()
 pause_turn();touch('Cancel');t.wait_for_timeout(400)
 assert not t.locator('.leaf,.under,.sheet').count()
 assert t.input_value('#pos')=='1'
 t.set_viewport_size({'width':390,'height':450});t.wait_for_timeout(400)
 t.locator('#viewport').evaluate('(e)=>e.scrollTop=110')
 t.wait_for_timeout(100)
 before=still()
 t.tap('#viewport');t.wait_for_timeout(70)
 assert still()==before
 expect(t.locator('#back')).to_be_hidden()
 assert still()==before and t.is_visible('#pct')
 t.tap('#viewport');t.wait_for_timeout(250)
 assert still()==before
 t.tap('#viewport');t.tap('#viewport');t.wait_for_timeout(250)
 assert still()==before and t.is_visible('#back')
 t.emulate_media(reduced_motion='reduce')
 t.tap('#viewport');assert not t.is_visible('#back')
 t.tap('#viewport');t.click('#next')
 expect(t.locator('#pos')).to_have_value('2')
 assert not t.locator('.sheet').count()
 t.emulate_media(reduced_motion='no-preference')
 t.click('#prev');expect(t.locator('#pos')).to_have_value('1')
 t.click('#back');t.set_viewport_size({'width':390,'height':844})
print('MOTION PASS')
