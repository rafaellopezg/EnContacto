import asyncio,uuid
from playwright.async_api import async_playwright,expect
from lovable_playwright_defaults import signed_in_context
async def main():
 async with async_playwright() as p:
  browser=await p.chromium.launch(headless=True)
  ctx=await signed_in_context(browser,viewport={'width':390,'height':844})
  page=await ctx.new_page()
  await page.goto('http://localhost:8080/control-ia',wait_until='domcontentloaded')
  try:
   await expect(page.get_by_role('heading',name='Control de IA',exact=True)).to_be_visible()
   initial=await page.evaluate('''async()=>{const {supabase}=await import('/src/integrations/supabase/client.ts');const r=await supabase.rpc('estado_ia');if(r.error)throw Error(r.error.message);return r.data;}''')
   assert initial['cuota_mensual']==50 and not initial['activa'],initial
   setup=await page.evaluate('''async()=>{const {supabase}=await import('/src/integrations/supabase/client.ts');const s=await supabase.rpc('estado_ia');if(s.error)throw Error(s.error.message);const n=s.data.consumidas;const r=await supabase.rpc('configurar_ia',{_org:'10000000-0000-0000-0000-000000000001',_activa:true,_visita:true,_voz:true,_cuota:n});if(r.error)throw Error(r.error.message);return n;}''')
   await page.reload(wait_until='domcontentloaded')
   await expect(page.get_by_role('heading',name='Control de IA',exact=True)).to_be_visible(timeout=30000)
   await expect(page.get_by_role('row').filter(has_text='Grupo Albor').first).to_contain_text('Cuota agotada')
   attempt=await page.evaluate('''async(id)=>{const {supabase}=await import('/src/integrations/supabase/client.ts');const r=await supabase.rpc('reservar_ia',{_id:id,_cuenta:'30000000-0000-0000-0000-000000000003',_funcion:'preparar_visita'});return {blocked:!!r.error,message:r.error?.message};}''',str(uuid.uuid4()))
   assert attempt['blocked'] and 'agotada' in attempt['message'],attempt
   print('Quota blocked at current usage:',setup)
   await page.goto('http://localhost:8080/cuentas/30000000-0000-0000-0000-000000000003',wait_until='domcontentloaded')
   await expect(page.get_by_role('button',name='Preparar visita',exact=True)).to_be_disabled()
   await page.screenshot(path='/tmp/browser/ia/mobile-final.png')
   print('Mobile width:',await page.evaluate('document.documentElement.scrollWidth'))
   width=await page.evaluate('document.documentElement.scrollWidth');assert width<=390
   cross=await page.evaluate('''async(id)=>{const {supabase}=await import('/src/integrations/supabase/client.ts');const r=await supabase.rpc('reservar_ia',{_id:id,_cuenta:'30000000-0000-0000-0000-000000000006',_funcion:'preparar_visita'});return {blocked:!!r.error};}''',str(uuid.uuid4()))
   assert cross['blocked'];print('Cross-tenant reservation denied')
  finally:
   await page.evaluate('''async()=>{const {supabase}=await import('/src/integrations/supabase/client.ts');const r=await supabase.rpc('configurar_ia',{_org:'10000000-0000-0000-0000-000000000001',_activa:false,_visita:false,_voz:false,_cuota:50});if(r.error)throw Error(r.error.message);}''')
   await page.goto('http://localhost:8080/control-ia',wait_until='domcontentloaded')
   await expect(page.get_by_role('row').filter(has_text='Grupo Albor').first).to_contain_text('Desactivada')
   print('Restored disabled, quota 50')
   await browser.close()
asyncio.run(main())
