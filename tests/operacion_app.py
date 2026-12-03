"""Signed-in integration checks; run after lovable auth-session --json --self."""
import asyncio
from uuid import uuid4
from playwright.async_api import async_playwright
from lovable_playwright_defaults import signed_in_context

async def main():
 async with async_playwright() as p:
  browser = await p.chromium.launch(headless=True)
  context = await signed_in_context(browser)
  page = await context.new_page()
  await page.goto('http://localhost:8080/cuentas/nueva')
  await page.get_by_role('heading', name='Alta de cuenta').wait_for()
  nombre_cuenta = 'Cuenta prueba salud ' + str(uuid4())[:8]
  await page.get_by_label('Nombre *', exact=True).fill(nombre_cuenta)
  await page.get_by_label('Industria *', exact=True).select_option(label='Manufactura')
  await page.get_by_label('Titular *', exact=True).select_option(label='Rafael López')
  await page.get_by_role('button', name='Guardar cuenta', exact=True).click()
  await page.get_by_role('heading', name=nombre_cuenta, exact=True).wait_for()
  await page.get_by_text('Cuenta nueva · primeros 30 días', exact=True).wait_for()
  await page.locator('.health-dot.amarillo').wait_for()
  await page.screenshot(path='/tmp/browser/operacion/salud.png')
  cuenta_id = page.url.rsplit('/', 1)[-1]
  # Archive only the account created by this test, via the caller's RLS client.
  result = await page.evaluate("""async (id) => {
   const {supabase: sb} = await import('/src/integrations/supabase/client.ts');
   const r = await sb.from('cuentas').update({archivado:true}).eq('id',id).select('id');
   return {ok:!r.error, count:r.data?.length};
  }""", cuenta_id)
  assert result == {'ok': True, 'count': 1}, result
  print('Cuenta nueva amarilla sin respaldo; cuenta de prueba archivada.')
  await page.goto('http://localhost:8080/notas')
  await page.locator('tbody button').first.wait_for()
  nombre = await page.locator('tbody button').first.inner_text()
  await page.locator('tbody button').first.click()
  await page.get_by_role('dialog').wait_for()
  await page.wait_for_timeout(600)
  await page.goto('http://localhost:8080/aperturas')
  await page.get_by_label('Buscar ficha', exact=True).fill(nombre)
  await page.get_by_role('cell', name=nombre, exact=True).first.wait_for()
  print('Apertura de nota consultada en registro administrativo.')
  denied = await page.evaluate("""async () => {
   const {supabase: sb} = await import('/src/integrations/supabase/client.ts');
   const other=await sb.rpc('registrar_apertura',{_evento:crypto.randomUUID(),_tipo:'cuentas',_id:'30000000-0000-0000-0000-000000000009'});
   const invalid=await sb.rpc('guardar_catalogo_admin',{_catalogo:'usuario_roles',_id:null,_nombre:'No permitido',_archivado:false});
   const rows=await sb.from('aperturas_ficha').select('id').limit(1);
   const row=rows.data?.[0];
   if (!row) return {missing:true,other:false};
   const edit=await sb.from('aperturas_ficha').update({nombre_ficha:'No permitido'}).eq('id',row.id).select('id');
   const del=await sb.from('aperturas_ficha').delete().eq('id',row.id).select('id');
   const after=await sb.from('aperturas_ficha').select('id,nombre_ficha').eq('id',row.id).single();
   return {other:!!other.error, invalid:!!invalid.error, edit:!!edit.error || edit.data?.length===0, delete:!!del.error || del.data?.length===0, preserved:!!after.data && after.data.nombre_ficha!=='No permitido'};
  }""")
  assert all(denied.values()), denied
  print('Apertura de otra organización, catálogo inválido y edición/borrado del registro bloqueados.')
  for width, height in [(1223,855),(390,844)]:
   await page.set_viewport_size({'width':width,'height':height})
   await page.wait_for_timeout(400)
   await page.screenshot(path=f'/tmp/browser/operacion/registro-{width}.png')
   assert await page.evaluate('document.documentElement.scrollWidth <= window.innerWidth'), 'Overflow'
  await browser.close()

asyncio.run(main())