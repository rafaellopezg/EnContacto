"""P-80 monthly usage and P-65 configuration round-trip with an authorized session."""
import asyncio
from pathlib import Path
from playwright.async_api import async_playwright, expect
from lovable_playwright_defaults import signed_in_context

expect.set_options(timeout=30000)
OUTPUT = Path('/tmp/browser/ia-tenant-settings')

async def main():
 OUTPUT.mkdir(parents=True, exist_ok=True)
 async with async_playwright() as p:
  browser = await p.chromium.launch(headless=True)
  ctx = await signed_in_context(browser, viewport={'width': 1223, 'height': 855})
  page = await ctx.new_page()
  await page.goto('http://localhost:8080/control-ia', wait_until='domcontentloaded')
  await expect(page.get_by_role('heading', name='Control de IA', exact=True)).to_be_visible()
  initial = await page.evaluate("""async()=>{const {supabase}=await import('/src/integrations/supabase/client.ts');const r=await supabase.rpc('consultar_control_ia');if(r.error)throw Error(r.error.message);return r.data.configuraciones;}""")
  config = initial[0]
  try:
   await page.get_by_role('button', name=f"Configurar IA de {config['nombre']}", exact=True).click()
   await page.get_by_label('Cuota mensual (solicitudes)', exact=True).fill('51')
   if not config['activa']:
    await page.get_by_role('switch', name='IA activada', exact=True).click()
   await page.get_by_role('button', name='Guardar controles', exact=True).click()
   await expect(page.get_by_role('dialog')).not_to_be_visible()
   await page.reload(wait_until='domcontentloaded')
   row = page.get_by_role('row').filter(has_text=config['nombre']).first
   await expect(row).to_contain_text('Activada')
   assert await row.locator('td').nth(3).inner_text() == '51'
   await row.screenshot(path=str(OUTPUT / 'saved-settings.png'))
   await page.goto('http://localhost:8080/tenants', wait_until='domcontentloaded')
   await expect(page.get_by_role('heading', name='Tenants', exact=True)).to_be_visible()
   for c in initial:
    row = page.get_by_role('row').filter(has_text=c['nombre']).first
    cells = await row.locator('td').all_text_contents()
    quota = 51 if c['organizacion_id'] == config['organizacion_id'] else c['cuota_mensual']
    assert cells[7] == str(quota)
    assert cells[8].startswith(str(c['consumidas']))
    assert cells[9] == str(max(0, quota - c['consumidas']))
   await page.locator('.table-wrap').evaluate('(el)=>el.scrollLeft=el.scrollWidth')
   await page.locator('.table-wrap').screenshot(path=str(OUTPUT / 'tenant-usage.png'))
   print('P-65: activación y cuota 51 guardadas y leídas tras recargar; P-80: cuota, consumo y disponible coinciden.')
  finally:
   await page.evaluate("""async(c)=>{const {supabase}=await import('/src/integrations/supabase/client.ts');const r=await supabase.rpc('configurar_ia',{_org:c.organizacion_id,_activa:c.activa,_visita:c.preparar_visita,_voz:c.transcribir_voz,_cuota:c.cuota_mensual});if(r.error)throw Error(r.error.message);} """, config)
   await page.goto('http://localhost:8080/control-ia', wait_until='domcontentloaded')
   await expect(page.get_by_role('heading', name='Control de IA', exact=True)).to_be_visible()
   row = page.get_by_role('row').filter(has_text=config['nombre']).first
   await expect(row).to_contain_text('Activada' if config['activa'] else 'Desactivada')
   assert await row.locator('td').nth(3).inner_text() == str(config['cuota_mensual'])
   print('Configuración original restaurada, sin ejecutar solicitudes de IA.')
   await ctx.close()
   await browser.close()

asyncio.run(main())