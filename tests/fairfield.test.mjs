import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const source = readFileSync(new URL('../js/fairfield.v3.js', import.meta.url), 'utf8');
function setup() {
  const nodes = new Map();
  let clipboard = '';
  function node(id) {
    if (nodes.has(id)) return nodes.get(id);
    const classes = new Set(), handlers = {}, attrs = {};
    const el = {id, handlers, attrs, hidden:true, disabled:true, textContent:'', dataset:{}, value:'', open:false,
      classList:{add:k=>classes.add(k),contains:k=>classes.has(k),toggle:(k,on)=>on?classes.add(k):classes.delete(k)},
      addEventListener:(k,fn)=>{handlers[k]=fn;}, setAttribute:(k,v)=>{attrs[k]=v;},
      querySelector:k=>node(k), focus(){this.focused=true;},scrollIntoView(){},reportValidity:()=>true,
      showModal(){this.open=true;},close(){this.open=false;handlers.close?.();},reset(){this.values={};handlers.reset?.();}
    }; nodes.set(id,el);return el;
  }
  const document = {getElementById:node,querySelector:node,querySelectorAll:k=>[node(k)],documentElement:node('html'),addEventListener(){}};
  const context = {document,matchMedia:()=>node('media'),navigator:{clipboard:{writeText:async value=>{clipboard=value;}}},FormData:class {constructor(form){this.values=form.values;} get(k){return this.values[k];}}};
  runInNewContext(source,context);
  return {node,context,clipboard:()=>clipboard};
}
const valid = {name:'Test Customer',phone:'9035551234',vehicle:'Ford F150',service:'Interior',notes:'Pet hair'};
const event = {preventDefault(){this.prevented=true;}};

test('HTML is fail-closed and CSP prevents network and form submissions',()=>{
  assert.match(html,/default-src 'none'/);assert.match(html,/connect-src 'none'/);assert.match(html,/form-action 'none'/);
  assert.match(html,/method="post"/);assert.match(html,/id="bookingFields" disabled/);assert.doesNotMatch(html,/<script(?![^>]*\bsrc=)[^>]*>/i);
  assert.doesNotMatch(source,/\b(?:fetch|XMLHttpRequest|localStorage|sessionStorage|innerHTML)\b/);
});
test('validation rejects invalid input, oversized content and unknown packages',()=>{
  const {context}=setup();const validate=values=>context.validate({get:k=>values[k]});
  assert.equal(validate(valid).service,'Interior');assert.equal(validate({...valid,phone:'+1 (903) 555-1234'}).phone,'+1 (903) 555-1234');
  for(const [field,value] of [['name',' '],['phone','123'],['phone','9035551234abc'],['vehicle','x'.repeat(121)],['notes','a'.repeat(501)],['service','free']]) assert.equal(validate({...valid,[field]:value}).field,field);
  assert.match(validate({...valid,notes:'x\u202ey'}).error,/control characters/);
});
test('valid preview is plain text, copy is explicit, edits and reset remove it',async()=>{
  const {node,clipboard}=setup();const form=node('bookingForm');assert.equal(node('bookingFields').disabled,false);
  form.values={...valid,notes:'<img src=x onerror=alert(1)>'};form.handlers.submit(event);
  assert.equal(event.prevented,true);assert.equal(node('bookingResult').hidden,false);assert.match(node('requestText').textContent,/Interior \(from \$70\)/);assert.match(node('requestText').textContent,/<img src=x onerror=alert\(1\)>/);
  assert.equal(clipboard(),'');await node('copyRequest').handlers.click();assert.match(clipboard(),/Test Customer/);
  form.handlers.input();assert.equal(node('requestText').textContent,'');assert.equal(node('bookingResult').hidden,true);
  form.handlers.submit(event);node('clearRequest').handlers.click();assert.deepEqual(form.values,{});assert.equal(node('bookingResult').hidden,true);
});
test('invalid submission cannot create a preview',()=>{
  const {node}=setup();const form=node('bookingForm');form.values={...valid,phone:'123'};form.handlers.submit(event);
  assert.equal(node('bookingResult').hidden,true);assert.equal(node('requestText').textContent,'');assert.match(node('bookingStatus').textContent,/valid US phone/);assert.equal(node('phone').focused,true);
});
test('navigation closes on link click and dialog restores trigger focus',()=>{
  const {node}=setup();const menu=node('.menu-toggle');menu.handlers.click();assert.equal(menu.attrs['aria-expanded'],'true');
  node('navlinks').handlers.click({target:{closest:()=>true}});assert.equal(menu.attrs['aria-expanded'],'false');
  const trigger=node('.receptionist');trigger.handlers.click();assert.equal(node('receptionModal').open,true);node('receptionModal').close();assert.equal(trigger.focused,true);
});
