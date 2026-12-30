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
def toolbar(tab_name, expected, w):
    t.click('[data-tab='+tab_name+']')
    state=t.evaluate('''() => {
        const box=e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,right:r.right,bottom:r.bottom}}
        const by=id=>document.getElementById(id)
        const visible=e=>!e.hidden&&e.getClientRects().length>0
        return {main:box(document.querySelector('#home main')),bar:box(document.querySelector('#home .bar')),
          heading:box(by('sectionTitle')),titleOverflow:by('sectionTitle').scrollWidth>by('sectionTitle').clientWidth+1,
          brand:box(document.querySelector('#home .bar strong')),top:['appearance','help'].map(k=>box(by(k))),
          group:['organize','more'].filter(k=>visible(by(k))).map(k=>({id:k,...box(by(k))})),
          toolbar:visible(by('shelf'))?box(document.querySelector('#shelf .tools')):null,
          filters:visible(by('shelf'))?['query','filter','fav'].map(k=>box(by(k))):[]}
    }''')
    main,bar,top=state['main'],state['bar'],state['top']
    assert abs(main['right']-bar['right'])<=1 and abs(top[-1]['right']-bar['right'])<=1,(w,tab_name,state)
    assert all(x['h']>=44 and x['w']>=44 for x in top),state
    assert abs(top[0]['h']-top[1]['h'])<=1 and abs(top[0]['y']-top[1]['y'])<=1,state
    assert 5<=top[1]['x']-top[0]['right']<=9,state
    if w<=600:
        assert abs(top[0]['w']-top[1]['w'])<=1,state
        assert state['brand']['right']<=top[0]['x']-4,state
    group=state['group']
    assert [x['id'] for x in group]==expected,(tab_name,w,state)
    assert not state['titleOverflow'],(tab_name,w,state)
    if group:
        assert abs(group[-1]['right']-main['right'])<=1,(tab_name,w,state)
        assert state['heading']['right']<=group[0]['x']-4,state
        assert all(x['w']>=44 and x['h']==46 for x in group),state
        if len(group)==2:
            assert abs(group[0]['y']-group[1]['y'])<1 and 5<=group[1]['x']-group[0]['right']<=9,state
            if w<=600: assert group[0]['w']==group[1]['w'],state
    if state['toolbar']:
        assert abs(state['toolbar']['x']-main['x'])<=1 and abs(state['toolbar']['right']-main['right'])<=1,state
        assert abs(state['filters'][-1]['right']-main['right'])<=1,state
        assert all(x['w']>0 and x['h']>=44 for x in state['filters']),state

expect(t.locator('footer')).to_contain_text('Powered By The Covenant · WitchUI 4')
assert css('html','--bg')=='#101217'
assert css('html','--accent')=='#ac2346'
assert 'Lora' in css('#sectionTitle','font-family')
shot('01-empty-mobile')
t.emulate_media(reduced_motion='reduce')
for w in (320, 360, 390, 412, 768, 1050, 1440):
    fits(w,800)
    toolbar('all',[],w)
fits(390,800)
t.emulate_media(reduced_motion='no-preference')
choose([base+'sample.pdf',base+'sample.epub'])
expect(t.locator('.card')).to_have_count(2)
t.emulate_media(reduced_motion='reduce')
for w in (320,360,390,412,768,1050,1440):
    fits(w,800)
    for name,buttons in [('all',['organize','more']),('current',['organize']),('done',['organize']),('study',['organize','more']),('profile',[])]:
        toolbar(name,buttons,w)
    toolbar('all',['organize','more'],w)
    if w==390:
        shot('07-mobile-library-toolbar')
        toolbar('current',['organize'],w)
        shot('08-mobile-one-action')
        toolbar('all',['organize','more'],w)
t.emulate_media(reduced_motion='no-preference')
t.fill('#query','luna')
expect(t.locator('.card')).to_have_count(1)
t.fill('#query','')
expect(t.locator('.card')).to_have_count(2)
shot('02-desktop-library-night')
t.click('[data-tab=profile]')
expect(t.locator('.metrics strong')).to_have_count(4)
expect(t.locator('.profileStatus')).to_have_text('Perfil local · Actividad privada')
shot('03-desktop-profile')
for width in (320,360,412,1050,1440):
    t.set_viewport_size({'width':width,'height':900})
    assert t.evaluate('document.documentElement.scrollWidth<=innerWidth'),width
    avatar=t.locator('.profileHero .portrait').bounding_box()
    identity=t.locator('.profileIdentity').bounding_box()
    assert avatar['x']+avatar['width']<identity['x'],(width,avatar,identity)
    assert avatar['y']<identity['y']+identity['height'] and identity['y']<avatar['y']+avatar['height'],width
t.set_viewport_size({'width':360,'height':800})
press('Editar perfil')
expect(t.locator('#modalTitle')).to_have_text('Editar perfil')
t.get_by_label('Nombre visible').fill('Kane · Biblioteca personal')
t.get_by_label('Meta diaria (min)').fill('35')
press('Guardar perfil')
expect(t.locator('#modal')).to_be_hidden()
expect(t.locator('.profileName')).to_have_text('Kane · Biblioteca personal')
assert t.evaluate("JSON.parse(localStorage.getItem('wr-person')).Diaria")==35
press('Editar perfil')
t.get_by_label('Nombre visible').fill('No guardar')
t.keyboard.press('Escape')
expect(t.locator('#modal')).to_be_hidden()
expect(t.locator('.profileName')).to_have_text('Kane · Biblioteca personal')
press('Editar perfil')
expect(t.get_by_label('Nombre visible')).to_have_value('Kane · Biblioteca personal')
t.keyboard.press('Escape')
expect(t.locator('#modal')).to_be_hidden()
shot('15-profile-mobile')
t.locator('.profileAnnual summary').click()
expect(t.locator('.profileAnnual .yearCard')).to_be_visible()
expect(t.locator('.profileAnnual .yearCard')).to_have_attribute('aria-label',__import__('re').compile(r'https://github\.com/TC-KANE/witchreader/releases/latest/download/WitchReader\.apk'))
shot('16-profile-year')
t.locator('.profileAnnual summary').click()
t.get_by_text('Calendario de lectura',exact=True).click()
expect(t.locator('.month button[aria-current=date]')).to_be_visible()
t.locator('.month button[aria-current=date]').focus()
t.keyboard.press('Enter')
expect(t.locator('.month').locator('..').get_by_role('status')).to_contain_text('de lectura')
t.get_by_role('button',name='Mes anterior').click()
expect(t.get_by_role('button',name='Mes siguiente')).to_be_enabled()
t.get_by_role('button',name='Mes siguiente').click()
expect(t.get_by_role('button',name='Mes siguiente')).to_be_disabled()
t.reload();t.click('[data-tab=profile]')
expect(t.locator('.profileName')).to_have_text('Kane · Biblioteca personal')
assert t.evaluate("JSON.parse(localStorage.getItem('wr-person')).Diaria")==35
t.set_viewport_size({'width':1440,'height':900})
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
# Menu shell: no clipped controls, a fixed header while scrolling, meaningful
# mobile page / desktop dialog geometry and explicit parent navigation.
t.emulate_media(reduced_motion='reduce')
for w,h in [(320,640),(360,800),(412,915),(768,600),(1440,900)]:
    t.set_viewport_size({'width':w,'height':h})
    t.click('#appearance')
    expect(t.locator('#modalTitle')).to_have_text('Apariencia')
    expect(t.locator('#menuBack')).to_be_hidden()
    state=t.evaluate('''() => {
      const modal=document.querySelector('#modal'), body=document.querySelector('#details')
      const header=document.querySelector('.menuHeader'), close=document.querySelector('#close')
      const r=modal.getBoundingClientRect(),c=close.getBoundingClientRect()
      const before=header.getBoundingClientRect().top
      body.scrollTop=body.scrollHeight
      return {w:r.width,h:r.height,x:r.x,y:r.y,right:r.right,bottom:r.bottom,close:[c.width,c.height],
        overflow:body.scrollWidth>body.clientWidth+1,stable:Math.abs(header.getBoundingClientRect().top-before)<1}
    }''')
    assert state['x']>=-1 and state['y']>=-1 and state['right']<=w+1 and state['bottom']<=h+1,state
    assert state['close']==[44,44] and not state['overflow'] and state['stable'],state
    if w<=600: assert abs(state['w']-w)<1 and abs(state['h']-h)<1,state
    t.locator('#details').evaluate('(e)=>e.scrollTop=0')
    if w in [360,1440]:shot('09-settings-'+str(w))
    press('Perfiles, copias y WitchLink')
    expect(t.locator('#modalTitle')).to_have_text('Mi dispositivo')
    expect(t.locator('#menuBack')).to_be_visible()
    if w==360:shot('10-device')
    press('Bloqueo del perfil')
    expect(t.locator('#modalTitle')).to_have_text('Bloqueo del perfil')
    t.locator('input[placeholder="Nuevo PIN de 4 a 12 números"]').fill('5871')
    t.click('#menuBack')
    expect(t.locator('#modalTitle')).to_have_text('Mi dispositivo')
    press('Bloqueo del perfil')
    expect(t.locator('input[placeholder="Nuevo PIN de 4 a 12 números"]')).to_have_value('')
    t.keyboard.press('Escape')
    expect(t.locator('#modalTitle')).to_have_text('Mi dispositivo')
    assert t.evaluate('window.readerBack()')
    expect(t.locator('#modalTitle')).to_have_text('Apariencia')
    t.click('#close')
    expect(t.locator('#modal')).to_be_hidden()
t.set_viewport_size({'width':360,'height':800})
t.click('#organize')
expect(t.locator('#modalTitle')).to_have_text('Organizar biblioteca')
shot('11-organize')
press('Aplicar')
t.click('#more')
expect(t.locator('#scanner')).to_be_visible()
shot('12-import')
t.click('#scanClose')
expect(t.locator('#scanner')).to_be_hidden()
t.emulate_media(reduced_motion='no-preference')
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
t.click('#theme')
expect(t.locator('#modalTitle')).to_have_text('Ajustes de lectura')
press('Pantalla y gestos')
expect(t.locator('#modalTitle')).to_have_text('Pantalla y gestos')
t.click('#menuBack')
expect(t.locator('#modalTitle')).to_have_text('Ajustes de lectura')
shot('13-reader-settings')
t.click('#close')
expect(t.locator('#pos')).to_have_value('2')
t.click('#notes')
expect(t.locator('#modalTitle')).to_have_text('Cuaderno')
shot('14-notebook')
t.click('#close')
t.click('#back')
t.reload()
expect(t.locator('.card').filter(has_text='El jardín')).to_contain_text('%')
t.locator('.card').filter(has_text='El jardín').click()
expect(t.locator('#pos')).to_have_value('2')
t.click('#back')
assert not errors,errors
print('PASS · WitchUI 4 branding, 7 widths, every shelf toolbar, fixed navigation, 4 themes, accents, motion, search, page navigation and persistence')
b.close();p.stop()
