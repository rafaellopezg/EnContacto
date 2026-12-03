"""Comprueba aperturas reales y su consulta administrativa con la sesión autorizada.

Ejecutar después de lovable auth-session --json --self.
No modifica fichas: las únicas escrituras son sus aperturas normales e inmutables.
"""
import asyncio
from pathlib import Path
from playwright.async_api import async_playwright, expect
from lovable_playwright_defaults import signed_in_context

ORIGIN = 'http://localhost:8080'
SCREENSHOTS = Path('/tmp/browser/aperturas/screenshots')


async def registros(page, tipo, entidad_id):
    return await page.evaluate("""async ({tipo, id}) => {
        const {supabase: sb} = await import('/src/integrations/supabase/client.ts');
        const {data: {user}, error: authError} = await sb.auth.getUser();
        if (authError || !user) throw new Error('Falta sesión autorizada');
        const result = await sb.from('aperturas_ficha')
            .select('id,fecha,nombre_ficha,perfil_id')
            .eq('perfil_id', user.id).eq('entidad_tipo', tipo)
            .eq('entidad_id', id).order('fecha', {ascending: false});
        if (result.error) throw new Error(result.error.message);
        return result.data;
    }""", {'tipo': tipo, 'id': entidad_id})


async def comprobar_ficha(page, tipo, singular):
    await page.goto(f'{ORIGIN}/{tipo}')
    await page.get_by_role('heading', name=tipo.capitalize(), exact=True).wait_for()
    ficha = page.locator(f'tbody a[href^="/{tipo}/"]').first
    await ficha.wait_for()
    nombre = await ficha.inner_text()
    href = await ficha.get_attribute('href')
    assert href, 'La ficha no tiene enlace'
    entidad_id = href.rsplit('/', 1)[-1]
    anteriores = await registros(page, tipo, entidad_id)
    await ficha.click()
    await page.get_by_role('heading', name=nombre, exact=True).wait_for()

    for apertura in (1, 2):
        if apertura == 2:
            await page.goto(f'{ORIGIN}/{tipo}')
            await page.get_by_role('heading', name=tipo.capitalize(), exact=True).wait_for()
            await page.locator(f'tbody a[href="{href}"]').click()
            await page.get_by_role('heading', name=nombre, exact=True).wait_for()
        esperados = len(anteriores) + apertura
        for _ in range(40):
            actuales = await registros(page, tipo, entidad_id)
            if len(actuales) >= esperados:
                break
            await page.wait_for_timeout(250)
        assert len(actuales) == esperados, (tipo, esperados, len(actuales))
        assert actuales[0]['id'] not in {r['id'] for r in anteriores}
        assert actuales[0]['nombre_ficha'] == nombre
        await page.screenshot(path=str(SCREENSHOTS / f'{tipo}-apertura-{apertura}.png'))

        await page.get_by_role('link', name='Registro de aperturas', exact=True).click()
        await page.get_by_role('heading', name='Registro de aperturas', exact=True).wait_for()
        await page.get_by_label('Buscar ficha', exact=True).fill(nombre)
        await expect(page.get_by_label('Buscar ficha', exact=True)).to_have_value(nombre)
        await page.get_by_label('Tipo de ficha', exact=True).select_option(tipo)
        await expect(page.get_by_label('Tipo de ficha', exact=True)).to_have_value(tipo)
        usuario_id = actuales[0]['perfil_id']
        await page.get_by_label('Usuario', exact=True).select_option(usuario_id)
        await expect(page.get_by_label('Usuario', exact=True)).to_have_value(usuario_id)
        usuario = await page.get_by_label('Usuario', exact=True).locator('option:checked').inner_text()
        fila = page.locator('tbody tr').filter(has=page.get_by_role('cell', name=nombre, exact=True)).first
        await expect(fila.get_by_role('cell', name=singular, exact=True)).to_be_visible()
        await expect(fila.get_by_role('cell', name=usuario, exact=True)).to_be_visible()
        fecha = await fila.locator('td').first.inner_text()
        assert '·' in fecha, 'Falta la fecha y hora de apertura'
        await page.screenshot(path=str(SCREENSHOTS / f'log-{tipo}-{apertura}.png'))
    print(f'{singular}: {nombre}; dos aperturas independientes registradas y visibles con usuario, tipo y fecha en P-64.')


async def main():
    SCREENSHOTS.mkdir(parents=True, exist_ok=True)
    async with async_playwright() as playwright:
        browser = await playwright.chromium.launch(headless=True)
        context = await signed_in_context(browser)
        page = await context.new_page()
        errores = []
        page.on('pageerror', lambda error: errores.append(str(error)))
        await page.goto(f'{ORIGIN}/administracion')
        await page.get_by_role('heading', name='Administración', exact=True).wait_for()
        await expect(page.locator('.profile-link')).to_contain_text('Administrador')
        print('Sesión con perfil de administrador confirmada en la app.')
        await comprobar_ficha(page, 'cuentas', 'Cuenta')
        await comprobar_ficha(page, 'personas', 'Persona')
        assert not errores, errores
        print('Comprobación completa sin errores de ejecución.')
        await browser.close()


asyncio.run(main())