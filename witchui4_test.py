"""WitchUI 4 visual and functional regression, using original local test books."""
from pathlib import Path
exec(Path('smoke.py').read_text().split('t.screenshot(path=base')[0].replace('8815','8898'))
t.set_default_timeout(10000)
errors=[]
t.on('pageerror',lambda e:errors.append(str(e)))
out=Path('ui-evidence');out.mkdir(exist_ok=True)
def shot(name):
    t.screenshot(path=str(out/(name+'.png')),animations='disabled')
def css(selector,prop):
    return t.locator(selector).evaluate('(e,p)=>getComputedStyle(e).getPropertyValue(p).trim()',prop)
def press(name):
    t.get_by_role('button',name=name,exact=True).click()
def theme(name):
    t.click('#appearance');press(name);press('Listo')
    expect(t.locator('#modal')).to_be_hidden()
def fits(w,h):
    t.set_viewport_size({'width':w,'height':h})
    assert t.evaluate('document.documentElement.scrollWidth<=innerWidth'),w
    nav=t.locator('#tabs').bounding_box()
    assert nav['x']>=-1 and nav['x']+nav['width']<=w+1 and nav['y']+nav['height']<=h+1,nav
    if w>=1000: assert nav['width']==208 and abs(nav['y'])<=1,nav
    else: assert nav['width']>=w-1 and nav['y']>h/2,nav
    for button in t.locator('#tabs button').all():
        r=button.bounding_box()
        assert r['height']>=44 and r['x']>=0 and r['x']+r['width']<=w+1,r
expect(t.locator('footer')).to_contain_text('Powered By The Covenant · WitchUI 4')
assert css('html','--bg')=='#101217'
assert css('html','--accent')=='#ac2346'
assert 'Lora' in css('#sectionTitle','font-family')
shot('01-empty-mobile')
choose([base+'sample.pdf',base+'sample.epub'])
expect(t.locator('.card')).to_have_count(2)
for w in (320,360,390,768,1050,1440):
    fits(w,800)
t.fill('#query','luna')
expect(t.locator('.card')).to_have_count(1)
t.fill('#query','')
expect(t.locator('.card')).to_have_count(2)
shot('02-desktop-library-night')
t.click('[data-tab=profile]')
expect(t.locator('.metrics strong')).to_have_count(4)
shot('03-desktop-profile')
t.click('[data-tab=all]')
theme('Claro')
assert css('html','--bg')=='#f1f3f7'
shot('04-desktop-library-day')
fits(360,800)
theme('Sepia')
assert css('html','--bg')=='#efe6d6'
shot('05-mobile-warm')
theme('AMOLED')
assert css('html','--bg')=='#000'
shot('06-mobile-amoled')
theme('Nocturno')
t.click('#appearance')
press('Perfiles, copias y WitchLink')
press('Amatista')
assert css('html','--accent')=='#7546b1' and css('html','--signal')=='#d6b9ff'
press('Carmesí')
assert css('html','--accent')=='#ac2346'
press('Volver a ajustes')
assert t.evaluate("document.querySelector('#modal').getAnimations().length>0") or css('#modal','transition-duration')!='0s'
press('Listo')
# OS reduced motion takes precedence; no animation or transition delays.
t.emulate_media(reduced_motion='reduce')
t.click('#appearance')
assert css('#modal','transition-duration')=='0s'
assert css('#modal','animation-name')=='none'
t.keyboard.press('Escape')
expect(t.locator('#modal')).to_be_hidden()
t.locator('.card').filter(has_text='El jardín').click()
expect(t.locator('#viewport canvas')).to_be_visible()
t.click('#next')
expect(t.locator('#pos')).to_have_value('2')
t.click('#back')
t.reload()
expect(t.locator('.card').filter(has_text='El jardín')).to_contain_text('%')
t.locator('.card').filter(has_text='El jardín').click()
expect(t.locator('#pos')).to_have_value('2')
t.click('#back')
assert not errors,errors
print('PASS · WitchUI 4 branding, 6 widths, fixed navigation, 4 themes, accents, motion, search, page navigation and persistence')
b.close();p.stop()
