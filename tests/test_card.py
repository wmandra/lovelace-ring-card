"""Browser tests for ring-card (stubbed hass, headless Chromium).

Run: python3 tests/test_card.py   (needs `pip install playwright` and
`playwright install chromium`). Prints "ALL PASS" or "FAILURES".
"""
import asyncio
import sys
from pathlib import Path

from playwright.async_api import async_playwright

JS = (Path(__file__).resolve().parent.parent / "lovelace-ring-card.js").read_text()

EVALUATE = """async()=>{
  const S=(s,a={})=>({state:String(s),attributes:a});
  const states={
    'sensor.p':S('9.36',{friendly_name:'Water pressure',unit_of_measurement:'psi',icon:'mdi:gauge'}),
    'sensor.f':S('2.4',{friendly_name:'Water flow',unit_of_measurement:'gpm'}),
    'sensor.t':S('52.0',{friendly_name:'Water temperature',unit_of_measurement:'\\u00b0F'}),
    'sensor.big':S('150',{friendly_name:'Big',unit_of_measurement:'%'}),
    'sensor.low':S('-5',{friendly_name:'Low',unit_of_measurement:'%'}),
    'sensor.gone':S('unavailable',{friendly_name:'Gone',unit_of_measurement:'%'}),
    'sensor.txt':S('Idle',{friendly_name:'Text'}),
    'sensor.wind':S('225',{friendly_name:'Wind',unit_of_measurement:'\\u00b0'}),
  };
  const hass={states,locale:{language:'en-US'},entities:{'sensor.t':{display_precision:0}}};
  const q=(e,s)=>[...e.shadowRoot.querySelectorAll(s)];
  const wrap=document.createElement('div');wrap.style.cssText='width:420px;position:relative';document.body.appendChild(wrap);
  const mk=(cfg,h=hass)=>{const x=document.createElement('ring-card');wrap.appendChild(x);x.setConfig(cfg);x.hass=h;return x};
  const err=(cfg)=>{try{document.createElement('ring-card').setConfig(cfg);return 'no error'}catch(e){return e.message}};
  const rect=(el)=>el.getBoundingClientRect();
  const out={};

  // defaults: layout B, vertical rings, unit inside
  let c=mk({rings:['sensor.p',{entity:'sensor.f',name:'Flow',max:20},{entity:'sensor.t',icon:'mdi:thermometer'}]});
  const it=q(c,'.item');
  out.count=it.length;
  out.labels=q(c,'.lab').map(x=>x.textContent);
  out.values=q(c,'.val').map(x=>x.textContent);
  out.inside=q(c,'.inside').map(x=>x.textContent.trim());
  out.dash=q(c,'.fill').map(x=>x.style.strokeDasharray);
  out.dir=getComputedStyle(q(c,'.rings')[0]).flexDirection;
  out.size=[rect(q(c,'.ringwrap')[0]).width,rect(q(c,'.ringwrap')[0]).height];
  out.text_left=rect(q(c,'.text')[0]).right<=rect(q(c,'.ringwrap')[0]).left+1;
  out.text_is_label_then_value=[...q(c,'.text')[0].children].map(x=>x.className);
  out.t_decimals=q(c,'.val')[2].textContent;
  out.upper=getComputedStyle(q(c,'.lab')[0]).textTransform;
  out.vals_light=getComputedStyle(q(c,'.val')[0]).fontWeight;
  out.default_term=[q(c,'.fill')[0].getAttribute('stroke-linecap'),q(c,'.term')[0].innerHTML.trim()];
  out.default_term_rot=q(c,'.term')[0].style.transform;
  out.single_entity=mk({entity:'sensor.p'}).shadowRoot.querySelectorAll('.item').length;

  // icon placement
  const ic=(cfg)=>{const x=mk({rings:[{entity:'sensor.p',icon:'mdi:water'}],...cfg});return {label:q(x,'.head .ic').length,above:q(x,'.ic.above').length,inside:q(x,'.inside ha-icon').length,inside_attr:(q(x,'.inside ha-icon')[0]||{getAttribute:()=>null}).getAttribute('icon')}};
  out.icon_default=ic({});
  out.icon_above=ic({icon_position:'above'});
  out.icon_inside=ic({icon_position:'inside'});
  out.icon_none=ic({icon_position:'none'});
  out.icon_none_ring=(()=>{const x=mk({rings:['sensor.t']});return q(x,'.ic').length})();

  // value and inside
  const vc=mk({value:'center',rings:['sensor.p']});
  out.center=[q(vc,'.val').length,q(vc,'.inside .big')[0].textContent,q(vc,'.inside .u')[0].textContent];
  out.value_none=(()=>{const x=mk({value:'none',rings:['sensor.p']});return [q(x,'.val').length,q(x,'.inside')[0].textContent.trim()]})();
  out.inside_icon=(()=>{const x=mk({inside:'icon',rings:['sensor.p']});return q(x,'.inside ha-icon')[0].getAttribute('icon')})();
  out.inside_none=(()=>{const x=mk({inside:'none',rings:['sensor.p']});return [q(x,'.inside')[0].textContent.trim(),q(x,'.val')[0].innerHTML]})();

  // layout and text position
  const hz=mk({layout:'horizontal',rings:['sensor.p','sensor.f','sensor.t']});
  out.horizontal=[getComputedStyle(q(hz,'.rings')[0]).flexDirection,new Set(q(hz,'.item').map(x=>Math.round(rect(x).top))).size,new Set(q(hz,'.item').map(x=>Math.round(rect(x).left))).size];
  const tp=(p)=>{const x=mk({text_position:p,rings:['sensor.p']});const t=rect(q(x,'.text')[0]),r=rect(q(x,'.ringwrap')[0]);return {tl:t.right<=r.left+1,tr:t.left>=r.right-1,tt:t.bottom<=r.top+1,tb:t.top>=r.bottom-1}};
  out.pos_right=tp('right');out.pos_top=tp('top');out.pos_bottom=tp('bottom');

  // sweep, zero, terminators
  const op=mk({sweep:270,rings:[{entity:'sensor.p',min:0,max:18.72}]});
  out.open=[q(op,'.term')[0].style.transform,q(op,'.fill')[0].style.strokeDasharray];
  out.zero=mk({zero:90,rings:[{entity:'sensor.p',max:37.44}]}).shadowRoot.querySelector('.term').style.transform;
  out.ring_overrides=(()=>{const x=mk({sweep:270,rings:[{entity:'sensor.p',sweep:180,zero:270,max:18.72}]});return q(x,'.term')[0].style.transform})();
  const tm=(t)=>{const x=mk({terminator:t,rings:['sensor.p']});return [q(x,'.fill')[0].getAttribute('stroke-linecap'),q(x,'.term')[0].innerHTML.includes('<circle')?'circle':q(x,'.term')[0].innerHTML.includes('<line')?'line':q(x,'.term')[0].innerHTML.includes('<path')?'path':'',q(x,'.term')[0].style.opacity]};
  out.term_none=tm('none');out.term_round=tm('round');out.term_dot=tm('dot');out.term_line=tm('line');out.term_arrow=tm('arrow');
  out.term_ring=(()=>{const x=mk({terminator:'round',rings:[{entity:'sensor.p',terminator:'dot'}]});return q(x,'.term')[0].innerHTML.includes('<circle')})();
  out.term_unavailable=q(mk({rings:['sensor.gone']}),'.term')[0].style.opacity;

  // values, bounds, unavailable, decimals
  const b=mk({rings:['sensor.big','sensor.low','sensor.gone','sensor.txt']});
  out.bounds=q(b,'.fill').map(x=>[x.style.strokeDasharray,x.style.opacity]);
  out.bound_vals=q(b,'.val').map(x=>x.textContent);
  out.off_class=q(b,'.item').map(x=>x.classList.contains('off'));
  out.decimals=['sensor.p'].map(()=>{const x=mk({rings:[{entity:'sensor.p',decimals:0},{entity:'sensor.p',decimals:3}]});return q(x,'.val').map(v=>v.textContent)})[0];
  out.minmax=(()=>{const x=mk({rings:[{entity:'sensor.f',min:2,max:3}]});return q(x,'.fill')[0].style.strokeDasharray})();
  out.compass=(()=>{const x=mk({sweep:360,rings:[{entity:'sensor.wind',min:0,max:360}]});return [q(x,'.fill')[0].style.strokeDasharray,q(x,'.term')[0].style.transform]})();
  out.unit_override=(()=>{const x=mk({rings:[{entity:'sensor.p',unit:'PSIG'}]});return q(x,'.inside')[0].textContent.trim()})();
  out.unit_with_value_center=(()=>{const x=mk({value:'center',rings:[{entity:'sensor.p',unit:''}]});return q(x,'.inside .u').length})();
  out.unit_after_value=(()=>{const x=mk({inside:'none',rings:['sensor.p']});return q(x,'.val small')[0].textContent})();

  // colors and chrome
  const col=mk({color:'red',rings:['sensor.p',{entity:'sensor.f',color:'blue'}]});
  out.colors=q(col,'.item').map(x=>x.getAttribute('style'));
  out.default_color=q(mk({rings:['sensor.p']}),'.item')[0].getAttribute('style').includes('--ring-card-ring-color');
  out.track=q(mk({rings:['sensor.p']}),'.track')[0].getAttribute('stroke');
  out.track_color=(()=>{const x=mk({rings:['sensor.p']});const it=q(x,'.item')[0];it.style.setProperty('--ring-card-track-color','rgb(1, 2, 3)');return getComputedStyle(q(x,'.track')[0]).stroke})();
  out.track_default=getComputedStyle(q(mk({rings:['sensor.p']}),'.track')[0]).stroke!=='none';
  const tr=mk({rings:['sensor.p']});const nt=mk({transparent:false,rings:['sensor.p']});
  out.transparent=[q(tr,'ha-card')[0].getAttribute('style')||'',tr.shadowRoot.innerHTML.includes('background:transparent')];
  out.transparent_css=['background:transparent','box-shadow:none','border:none','backdrop-filter:none','-webkit-backdrop-filter:none'].map(x=>tr.shadowRoot.innerHTML.includes(x));
  out.opaque_css=['box-shadow:none','backdrop-filter:none'].map(x=>nt.shadowRoot.innerHTML.includes(x));
  out.opaque=[nt.shadowRoot.innerHTML.includes('background:transparent'),nt.shadowRoot.innerHTML.includes('--ring-card-background')];
  const wh=mk({width:'70%',height:120,rings:['sensor.p','sensor.f','sensor.t']});
  out.wh=[getComputedStyle(wh).width,Math.round(rect(wh).width),Math.round(rect(wh).height),getComputedStyle(q(wh,'ha-card')[0]).overflow];
  out.wh_num=Math.round(rect(mk({width:200,rings:['sensor.p']})).width);
  out.wh_cap=Math.round(rect(mk({width:900,rings:['sensor.p']})).width);
  out.height_auto=Math.round(rect(mk({rings:['sensor.p','sensor.f']})).height)>100;
  out.size_opt=(()=>{const x=mk({size:80,ring_width:8,rings:['sensor.p']});return [rect(q(x,'.ringwrap')[0]).width,q(x,'.track')[0].getAttribute('stroke-width')]})();

  // taps
  const tc=mk({rings:['sensor.p',{entity:'sensor.f',tap_action:{action:'none'}},{entity:'sensor.t',tap_action:{action:'navigate',navigation_path:'/x'}}]});
  const ev=[];tc.addEventListener('hass-action',e=>ev.push([e.detail.config.entity,e.detail.config.tap_action.action,e.detail.action]));
  q(tc,'.item').forEach(x=>x.click());
  out.taps=ev;out.tap_none_class=q(tc,'.item').map(x=>x.classList.contains('none'));
  const cc=mk({tap_action:{action:'toggle'},rings:['sensor.p']});const ev2=[];cc.addEventListener('hass-action',e=>ev2.push(e.detail.config.tap_action.action));q(cc,'.item')[0].click();out.tap_card=ev2;

  // updates
  const up=mk({rings:['sensor.p','sensor.f']});
  const fill0=q(up,'.fill')[0],fill1=q(up,'.fill')[1];
  const h2={...hass,states:{...states,'sensor.p':S('50',{friendly_name:'Water pressure',unit_of_measurement:'psi'})}};up.hass=h2;
  out.update=[q(up,'.fill')[0]===fill0,q(up,'.fill')[0].style.strokeDasharray,q(up,'.val')[0].textContent,q(up,'.fill')[1]===fill1];
  const h3={...h2,states:{...h2.states,'sensor.other':S(1)}};up.hass=h3;
  out.unrelated=q(up,'.val')[0].textContent;
  out.label_escape=(()=>{const x=mk({rings:[{entity:'sensor.p',name:'<b>x</b>'}]});return [q(x,'.lab')[0].textContent,q(x,'b').length]})();
  out.name_empty=(()=>{const x=mk({rings:[{entity:'sensor.p',name:''}]});return getComputedStyle(q(x,'.lab')[0]).display})();
  out.missing_entity=(()=>{const x=mk({rings:['sensor.nope']});return [q(x,'.lab')[0].textContent,q(x,'.val')[0].textContent]})();
  out.sizes=(()=>{const x=mk({rings:['sensor.p','sensor.f','sensor.t']});return [x.getCardSize(),x.getGridOptions(),mk({layout:'horizontal',rings:['sensor.p','sensor.f']}).getCardSize()]})();
  out.stub=[customElements.get('ring-card').getStubConfig(hass),customElements.get('ring-card').getStubConfig({states:{}})];
  out.registered=window.customCards.some(x=>x.type==='ring-card');

  // errors
  out.errors=[null,{},{rings:[]},{rings:'x'},{rings:[{}]},{rings:[{entity:'nope'}]},{rings:[5]},{entity:'sensor.p',layout:'diagonal'},{entity:'sensor.p',terminator:'x'},{entity:'sensor.p',text_position:'x'},{entity:'sensor.p',icon_position:'x'},{entity:'sensor.p',value:'x'},{entity:'sensor.p',inside:'x'},{entity:'sensor.p',size:'big'},{entity:'sensor.p',size:4},{entity:'sensor.p',ring_width:0},{entity:'sensor.p',ring_width:40},{entity:'sensor.p',sweep:0},{entity:'sensor.p',sweep:400},{entity:'sensor.p',zero:'x'},{rings:[{entity:'sensor.p',min:5,max:5}]},{rings:[{entity:'sensor.p',min:'a'}]},{rings:[{entity:'sensor.p',decimals:1.5}]},{rings:[{entity:'sensor.p',decimals:9}]},{rings:[{entity:'sensor.p',sweep:500}]},{rings:[{entity:'sensor.p',terminator:'x'}]},{entity:'sensor.p',width:0},{entity:'sensor.p',width:'abc'},{entity:'sensor.p',height:-3},{entity:'sensor.p',height:{}}].map(x=>err(x).startsWith('ring-card: ')?'error':err(x));
  out.valid=[{entity:'sensor.p'},{rings:['sensor.p']},{entity:'sensor.p',width:'calc(100% - 20px)',height:'auto'},{entity:'sensor.p',width:'50',height:'12rem'},{entity:'sensor.p',zero:-90,sweep:270},{rings:[{entity:'sensor.p',decimals:0,unit:''}]}].map(x=>err(x));
  out.error_text=err({entity:'sensor.p',width:'abc'});

  // editor
  const mkEd=(cfg)=>{const ed=document.createElement('ring-card-editor');document.body.appendChild(ed);const got=[];ed.addEventListener('config-changed',v=>got.push(v.detail.config));ed.hass={};ed.setConfig(cfg);
    const m={ed,got,card:ed.querySelector('ha-form.card'),ring:ed.querySelector('ha-form.ring'),tabs:()=>[...ed.querySelectorAll('.tab:not(.add)')].map(b=>b.textContent),active:()=>ed.querySelector('.tab.active')&&ed.querySelector('.tab.active').textContent,
      fire:(f,v)=>f.dispatchEvent(new CustomEvent('value-changed',{detail:{value:v}})),last:()=>got[got.length-1],click:(sel)=>ed.querySelector(sel).click()};return m};
  const names=(sch)=>sch.flatMap(i=>i.schema?names(i.schema):[i.name]);
  const groups=(sch)=>sch.filter(i=>i.type==='expandable').map(i=>[i.name,i.title,i.flatten===true,names(i.schema)]);
  out.ed_registered=!!customElements.get('ring-card-editor');
  out.ed_via_card=!!document.createElement('ring-card').constructor.getConfigElement().setConfig;
  {const m=mkEd({layout:'horizontal',rings:['sensor.p',{entity:'sensor.f',name:'Flow'}]});
   out.ed_card_groups=groups(m.card.schema);out.ed_ring_groups=groups(m.ring.schema);out.ed_ring_top=m.ring.schema.filter(i=>i.type!=='expandable').map(i=>i.name);
   out.ed_card_data=m.card.data;out.ed_tabs=m.tabs();out.ed_ring_data=m.ring.data;
   out.ed_labels=['entity','ring_width','zero','transparent','ring_group'].map(n=>m.card.computeLabel({name:n}));
   out.ed_help=[m.card.computeHelper({name:'size'})!==undefined,m.ring.computeHelper({name:'max'})!==undefined,m.card.computeHelper({name:'entity'})===undefined,m.ring.computeHelper({name:'sweep'})!==m.card.computeHelper({name:'sweep'})];
   m.click('.tabs .tab:nth-child(2)');out.ed_second=[m.active(),m.ring.data];}
  out.ed_entity_shortcut=(()=>{const m=mkEd({entity:'sensor.p'});return [m.tabs(),m.ring.data]})();
  out.ed_card_change=(()=>{const m=mkEd({rings:[{entity:'sensor.p'}],layout:'vertical'});m.fire(m.card,{layout:'horizontal',size:70,width:'',zero:undefined});return m.last()})();
  out.ed_card_keeps_entity=(()=>{const m=mkEd({entity:'sensor.p'});m.fire(m.card,{transparent:false});return m.last()})();
  out.ed_card_keeps_unknown=(()=>{const m=mkEd({rings:[{entity:'sensor.p'}],color:'red',size:60});m.fire(m.card,{...m.card.data,size:70});return m.last()})();
  out.ed_ring_change=(()=>{const m=mkEd({layout:'horizontal',rings:[{entity:'sensor.p'},{entity:'sensor.f'}]});m.click('.tabs .tab:nth-child(2)');m.fire(m.ring,{entity:'sensor.f',name:'Flow',min:'',max:20,icon:null});return m.last()})();
  out.ed_ring_from_entity=(()=>{const m=mkEd({entity:'sensor.p',layout:'horizontal'});m.fire(m.ring,{entity:'sensor.p',name:'P'});return m.last()})();
  out.ed_add=(()=>{const m=mkEd({rings:[{entity:'sensor.p'}]});m.click('.tab.add');return [m.last(),m.tabs(),m.active(),m.ring.data]})();
  out.ed_add_from_entity=(()=>{const m=mkEd({entity:'sensor.p',layout:'horizontal'});m.click('.tab.add');return [m.last(),m.tabs()]})();
  out.ed_add_empty=(()=>{const m=mkEd({});const before=[m.ring.hidden,m.ed.querySelector('.empty').hidden];m.click('.tab.add');return [before,m.last(),m.tabs(),m.ring.hidden]})();
  out.ed_delete=(()=>{const m=mkEd({rings:[{entity:'sensor.p'},{entity:'sensor.f'},{entity:'sensor.g'}]});m.click('.tabs .tab:nth-child(2)');m.click('.toolbar .delete');return [m.last(),m.tabs(),m.active(),m.ring.data]})();
  out.ed_delete_last=(()=>{const m=mkEd({rings:[{entity:'sensor.p'}]});m.click('.toolbar .delete');return [m.last(),m.tabs(),m.ring.hidden]})();
  out.ed_move=(()=>{const m=mkEd({rings:[{entity:'sensor.p'},{entity:'sensor.f'},{entity:'sensor.g'}]});m.click('.tabs .tab:nth-child(2)');m.click('.toolbar .prev');const a=[m.last().rings.map(r=>r.entity),m.active()];m.click('.toolbar .next');m.click('.toolbar .next');return [a,m.last().rings.map(r=>r.entity),m.active()]})();
  out.ed_move_ends=(()=>{const m=mkEd({rings:[{entity:'sensor.p'},{entity:'sensor.f'}]});const first=[m.ed.querySelector('.prev').disabled,m.ed.querySelector('.next').disabled];m.click('.tabs .tab:nth-child(2)');return [first,[m.ed.querySelector('.prev').disabled,m.ed.querySelector('.next').disabled]]})();
  out.ed_copy=(()=>{const m=mkEd({rings:[{entity:'sensor.p',name:'A'},{entity:'sensor.f'}]});m.click('.toolbar .copy');return [m.last().rings,m.active()]})();
  out.ed_hass=(()=>{const m=mkEd({rings:[{entity:'sensor.p'}]});m.ed.hass={x:1};return [m.ring.hass,m.card.hass]})();
  out.ed_keeps_form=(()=>{const m=mkEd({rings:[{entity:'sensor.p'}]});const f=m.ring;m.ed.setConfig({rings:[{entity:'sensor.p',name:'x'}]});return [m.ed.querySelector('ha-form.ring')===f,f.data]})();
  out.ed_stub=(()=>{const m=mkEd(undefined);return [m.tabs(),m.ring.hidden]})();
  out.ed_clamp=(()=>{const m=mkEd({rings:[{entity:'a.b'},{entity:'c.d'}]});m.click('.tabs .tab:nth-child(2)');m.ed.setConfig({rings:[{entity:'a.b'}]});return [m.active(),m.ring.data]})();
  out.preview=(window.customCards.find(c=>c.type==='ring-card')||{}).preview;
  {const G=customElements.get('ring-card').getStubConfig;const S=(state,u)=>({state:String(state),attributes:u?{unit_of_measurement:u}:{}});
   out.stubs={pct:G({states:{'sensor.a':S(5,'W'),'sensor.b':S(40,'%'),'sensor.c':S(50,'%')}}),num:G({states:{'sensor.t':S('on'),'sensor.a':S(5,'W')}}),none:G({states:{'sensor.t':S('on')}}),nohass:G()};}
  return out;
}"""


def check(name, got, want):
    ok = got == want
    print(("PASS  " if ok else "FAIL  ") + name)
    if not ok:
        print("   got ", repr(got))
        print("   want", repr(want))
    return ok


async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        page = await b.new_page(viewport={"width": 520, "height": 800})
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        await page.route("http://card.test/**", lambda r: r.fulfill(content_type="text/html", body="<html><body style='margin:0'><style>:root{--primary-text-color:#eee;--secondary-text-color:#aaa}ha-card{display:block}</style></body></html>"))
        await page.goto("http://card.test/")
        await page.add_script_tag(content=JS)
        o = await page.evaluate(EVALUATE)
        await b.close()

    results = []
    t = lambda *a: results.append(check(*a))
    t("three rings", o["count"], 3)
    t("labels: friendly name unless given", o["labels"], ["Water pressure", "Flow", "Water temperature"])
    t("values: state with the state's own decimals, then display_precision", o["values"], ["9.36", "2.4", "52"])
    t("unit sits inside the ring", o["inside"], ["psi", "gpm", "\u00b0F"])
    t("fill follows min and max", o["dash"], ["9.36, 100", "12, 100", "52, 100"])
    t("rings stack vertically by default", o["dir"], "column")
    t("ring size defaults to 56", o["size"], [56, 56])
    t("text sits left of the ring (layout B)", o["text_left"], True)
    t("text is the label, then the value", o["text_is_label_then_value"], ["head", "val"])
    t("label is spaced capitals, value is light", [o["upper"], o["vals_light"]], ["uppercase", "300"])
    t("round terminator by default: round caps, no shape", o["default_term"], ["round", ""])
    t("terminator turns to the end of the arc", o["default_term_rot"], "rotate(33.7deg)")
    t("a single entity makes one ring", o["single_entity"], 1)
    t("icon sits beside the label by default", o["icon_default"], {"label": 1, "above": 0, "inside": 0, "inside_attr": None})
    t("icon above", o["icon_above"], {"label": 0, "above": 1, "inside": 0, "inside_attr": None})
    t("icon inside the ring", o["icon_inside"], {"label": 0, "above": 0, "inside": 1, "inside_attr": "mdi:water"})
    t("icon none", o["icon_none"], {"label": 0, "above": 0, "inside": 0, "inside_attr": None})
    t("no icon set, none drawn", o["icon_none_ring"], 0)
    t("value: center puts value and unit in the ring", o["center"], [0, "9.36", "psi"])
    t("value: none hides the value", o["value_none"], [0, "psi"])
    t("inside: icon", o["inside_icon"], "mdi:gauge")
    t("inside: none leaves the ring empty and puts the unit after the value", o["inside_none"], ["", "9.36<small>psi</small>"])
    t("horizontal: a row, side by side", o["horizontal"], ["row", 1, 3])
    t("text on the right", o["pos_right"], {"tl": False, "tr": True, "tt": False, "tb": False})
    t("text on top", o["pos_top"], {"tl": False, "tr": False, "tt": True, "tb": False})
    t("text on the bottom", o["pos_bottom"], {"tl": False, "tr": False, "tt": False, "tb": True})
    t("open ring: gap at the bottom, terminator at the end of the arc", o["open"], ["rotate(360deg)", "50, 100"])
    t("zero point", o["zero"], "rotate(180deg)")
    t("a ring's own sweep and zero win", o["ring_overrides"], "rotate(360deg)")
    t("terminator none: butt caps, hidden", o["term_none"], ["butt", "", "0"])
    t("terminator round: round caps", o["term_round"], ["round", "", "1"])
    t("terminator dot", o["term_dot"], ["butt", "circle", "1"])
    t("terminator line", o["term_line"], ["butt", "line", "1"])
    t("terminator arrow", o["term_arrow"], ["butt", "path", "1"])
    t("a ring's terminator wins", o["term_ring"], True)
    t("no terminator when unavailable", o["term_unavailable"], "0")
    t("fill is clamped; empty ring has no cap dot", o["bounds"], [["100, 100", "1"], ["0, 100", "0"], ["0, 100", "0"], ["0, 100", "0"]])
    t("values: out of range kept, unavailable and text show dashes", o["bound_vals"], ["150", "-5", "--", "--"])
    t("a ring without a value is marked off", o["off_class"], [False, False, True, True])
    t("decimals option", o["decimals"], ["9", "9.360"])
    t("min and max", o["minmax"], "40, 100")
    t("compass-like ring: 225 of 360", o["compass"], ["62.5, 100", "rotate(225deg)"])
    t("unit override", o["unit_override"], "PSIG")
    t("no unit, no unit text", o["unit_with_value_center"], 0)
    t("unit after the value when it is not inside", o["unit_after_value"], "psi")
    t("colors: ring wins over card", [o["colors"][0].replace(" ", ""), o["colors"][1].replace(" ", "")], ["--rc-color:red", "--rc-color:blue"])
    t("default color is the theme chain", o["default_color"], True)
    t("track color", o["track"], "var(--rc-track)")
    t("track follows the theme variable and has a default", [o["track_color"], o["track_default"]], ["rgb(1, 2, 3)", True])
    t("transparent by default", o["transparent"][1], True)
    t("transparent: true removes background, shadow, border and backdrop filter", o["transparent_css"], [True] * 5)
    t("transparent: false leaves the shadow and backdrop filter alone", o["opaque_css"], [False, False])
    t("transparent: false is the normal card", o["opaque"], [False, True])
    t("width and height", o["wh"], ["294px", 294, 120, "hidden"])
    t("width as a number", o["wh_num"], 200)
    t("width never exceeds the container", o["wh_cap"], 420)
    t("no height: the card grows", o["height_auto"], True)
    t("size and ring width", o["size_opt"], [80, "10.000"])
    t("taps: more-info, none, custom", o["taps"], [["sensor.p", "more-info", "tap"], ["sensor.t", "navigate", "tap"]])
    t("tap none is not clickable", o["tap_none_class"], [False, True, False])
    t("card-level tap_action", o["tap_card"], ["toggle"])
    t("update patches in place", o["update"], [True, "50, 100", "50", True])
    t("unrelated entity changes do nothing", o["unrelated"], "50")
    t("names are escaped", o["label_escape"], ["<b>x</b>", 0])
    t("an empty name hides the label", o["name_empty"], "none")
    t("a missing entity shows its id and dashes", o["missing_entity"], ["sensor.nope", "--"])
    t("card and grid sizes", o["sizes"], [3, {"columns": 6, "min_columns": 2, "rows": "auto"}, 1])
    t("stub config prefers a sensor in %", o["stub"], [{"rings": [{"entity": "sensor.big"}]}, {"rings": [{"entity": "sensor.example"}]}])
    t("registered", o["registered"], True)
    t("config errors", o["errors"], ["error"] * 30)
    t("valid configs", o["valid"], ["no error"] * 6)
    t("size error message", o["error_text"], "ring-card: 'width' must be a number of pixels or a CSS length such as 120, \"50%\" or \"calc(100% - 20px)\".")
    t("editor registered", o["ed_registered"], True)
    t("editor element comes from the card", o["ed_via_card"], True)
    t("card options sit in collapsible groups above the tabs", o["ed_card_groups"], [
        ["layout_group", "Layout", True, ["layout", "transparent", "width", "height"]],
        ["rings_group", "Rings", True, ["size", "ring_width", "sweep", "zero", "terminator", "color"]],
        ["text_group", "Text", True, ["text_position", "icon_position", "value", "inside"]],
        ["interactions_group", "Interactions", True, ["tap_action"]],
    ])
    t("a ring has its entity, name and icon, then groups", [o["ed_ring_top"], o["ed_ring_groups"]], [["entity", "name", "icon"], [
        ["scale_group", "Scale", True, ["min", "max", "unit", "decimals"]],
        ["appearance_group", "Appearance", True, ["color", "sweep", "zero", "terminator"]],
        ["interactions_group", "Interactions", True, ["tap_action"]],
    ]])
    t("card data leaves the rings out", o["ed_card_data"], {"layout": "horizontal"})
    t("one numbered tab per ring, the first shown", [o["ed_tabs"], o["ed_ring_data"]], [["1", "2"], {"entity": "sensor.p"}])
    t("selecting a tab shows that ring", o["ed_second"], ["2", {"entity": "sensor.f", "name": "Flow"}])
    t("editor labels", o["ed_labels"], ["Entity", "Ring width", "Zero point (degrees from the top)", "No card background", "Ring group"])
    t("editor help text, different for card and ring overrides", o["ed_help"], [True, True, True, True])
    t("a top-level entity is shown as one ring", o["ed_entity_shortcut"], [["1"], {"entity": "sensor.p"}])
    t("card change keeps the rings, drops empties", o["ed_card_change"], {"layout": "horizontal", "size": 70, "rings": [{"entity": "sensor.p"}]})
    t("card change keeps a top-level entity", o["ed_card_keeps_entity"], {"transparent": False, "entity": "sensor.p"})
    t("card change keeps options the form does not show", o["ed_card_keeps_unknown"], {"color": "red", "size": 70, "rings": [{"entity": "sensor.p"}]})
    t("ring change on the selected tab, empties dropped", o["ed_ring_change"], {"layout": "horizontal", "rings": [{"entity": "sensor.p"}, {"entity": "sensor.f", "name": "Flow", "max": 20}]})
    t("editing the entity shortcut turns it into rings", o["ed_ring_from_entity"], {"layout": "horizontal", "rings": [{"entity": "sensor.p", "name": "P"}]})
    t("the plus tab adds a ring and selects it", o["ed_add"], [{"rings": [{"entity": "sensor.p"}, {"entity": ""}]}, ["1", "2"], "2", {"entity": ""}])
    t("add from the entity shortcut", o["ed_add_from_entity"], [{"layout": "horizontal", "rings": [{"entity": "sensor.p"}, {"entity": ""}]}, ["1", "2"]])
    t("add to an empty card", o["ed_add_empty"], [[True, False], {"rings": [{"entity": ""}]}, ["1"], False])
    t("delete the selected ring and select the one before", o["ed_delete"], [{"rings": [{"entity": "sensor.p"}, {"entity": "sensor.g"}]}, ["1", "2"], "1", {"entity": "sensor.p"}])
    t("deleting the last ring leaves the empty state", o["ed_delete_last"], [{"rings": []}, [], True])
    t("move before and after keeps the ring selected", o["ed_move"], [[["sensor.f", "sensor.p", "sensor.g"], "1"], ["sensor.p", "sensor.g", "sensor.f"], "3"])
    t("move buttons are disabled at the ends", o["ed_move_ends"], [[True, False], [False, True]])
    t("duplicate puts a copy after and selects it", o["ed_copy"], [[{"entity": "sensor.p", "name": "A"}, {"entity": "sensor.p", "name": "A"}, {"entity": "sensor.f"}], "2"])
    t("hass reaches both forms", o["ed_hass"], [{"x": 1}, {"x": 1}])
    t("an update keeps the form and refreshes its data", o["ed_keeps_form"], [True, {"entity": "sensor.p", "name": "x"}])
    t("no config: no tabs, no ring form", o["ed_stub"], [[], True])
    t("the selected tab is clamped when rings go away", o["ed_clamp"], ["1", {"entity": "a.b"}])
    t("preview enabled", o["preview"], True)
    t("preview uses one numeric sensor, preferring %", [o["stubs"]["pct"], o["stubs"]["num"], o["stubs"]["none"], o["stubs"]["nohass"]], [
        {"rings": [{"entity": "sensor.b"}]}, {"rings": [{"entity": "sensor.a"}]}, {"rings": [{"entity": "sensor.example"}]}, {"rings": [{"entity": "sensor.example"}]}])
    t("no page errors", errors, [])
    print("ALL PASS" if all(results) else "FAILURES")
    return 0 if all(results) else 1


sys.exit(asyncio.run(main()))
