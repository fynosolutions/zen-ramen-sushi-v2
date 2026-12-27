'use client';
import { useEffect } from 'react';

type Gtag = (...args:unknown[]) => void;
// 全站 CTA 点击 → GA4 事件 + ChatGPT 广告像素自定义事件(哪个没装就跳过哪个)。给链接加 data-cta="位置-动作" 即被统计。
export default function CtaTracker(){
  useEffect(()=>{
    let leadSent = false;
    const onClick = (e:MouseEvent) => {
      const el = (e.target as Element | null)?.closest?.('a[data-cta], a[href^="tel:"]') as HTMLAnchorElement | null;
      if(!el) return;
      const w = window as unknown as {gtag?:Gtag; oaiq?:Gtag};
      const gtag:Gtag = (...a) => { if(typeof w.gtag === 'function') w.gtag(...a); };
      // ChatGPT 广告:只传动作名,不传个人信息。custom 看明细;官方规定 custom 不能当优化目标,所以另发标准事件 lead_created
      // (点餐/订位/导航/电话任一种都算,每次打开网站最多 1 次)。第三参必带,否则事件被丢弃
      const oai = (name:string) => {
        if(typeof w.oaiq !== 'function') return;
        w.oaiq('measure','custom',{type:'custom'},{custom_event_name:name});
        if(!leadSent){ leadSent = true; w.oaiq('measure','lead_created',{type:'customer_action'}); }
      };
      const href = el.getAttribute('href') ?? '';
      const raw = el.dataset.cta || 'phone';
      const base = {cta_id: raw.replace(/-/g,'_'), cta_location: el.dataset.cta ? raw.split('-')[0] : 'site', link_url: href};
      gtag('event','cta_click',base);
      if(href.startsWith('tel:')) { gtag('event','click_to_call',base); oai('click_to_call'); }
      else if(/google\.com\/maps\/dir/.test(href)) { gtag('event','get_directions',base); oai('get_directions'); }
      else if(/google\.com\/maps/.test(href)) gtag('event','reviews_click',base);
      else if(/toasttab|ubereats|doordash|grubhub/.test(href)) { gtag('event','order_click',{...base, platform:(href.match(/toasttab|ubereats|doordash|grubhub/)||[''])[0]}); oai('order_click'); }
      else if(/resy\.com/.test(href)) { gtag('event','reserve_click',base); oai('reserve_click'); }
    };
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  },[]);
  return null;
}
