"""Verifica consulta administrativa completa y rechazo sin sesión.

Ejecutar después de lovable auth-session --json --self.
No cambia datos, permisos ni perfiles.
"""
import asyncio
from pathlib import Path
from playwright.async_api import async_playwright, expect
from lovable_playwright_defaults import signed_in_context


async def main():
    screenshots = Path('/tmp/browser/catalogos-security')
    screenshots.mkdir(parents=True, exist_ok=True)
    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True)
        context = await signed_in_context(browser)
        page = await context.new_page()
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        await page.goto('http://localhost:8080/catalogos')
        await page.get_by_role('heading', name='Catálogos', exact=True).wait_for()
        await expect(page.locator('.profile-link')).to_contain_text('Administrador')
        result = await page.evaluate("""async () => {
            const {supabase: sb} = await import('/src/integrations/supabase/client.ts');
            const me = await sb.auth.getUser();
            if (!me.data.user) throw new Error('Falta sesión');
            const profile = await sb.from('profiles').select('organizacion_id').eq('id',me.data.user.id).single();
            if (profile.error) throw new Error(profile.error.message);
            const org = profile.data.organizacion_id;
            const r = await sb.rpc('listar_catalogos_admin');
            if (r.error) throw new Error(r.error.message);
            const tables = ['industrias','giros','grupos','zonas','estados_mx','lineas_producto','razones','preguntas'];
            let total = 0;
            for (const table of tables) {
                let q = sb.from(table).select('*').eq('organizacion_id',org);
                if (table === 'preguntas') q = q.eq('origen','plantilla');
                const expected = await q;
                if (expected.error) throw new Error(expected.error.message);
                const actual = r.data.filter(row => row.catalogo === table);
                if (actual.length !== expected.data.length) throw new Error('Conteo distinto: '+table);
                for (const row of expected.data) {
                    const found = actual.find(x => x.id === row.id);
                    if (!found || found.nombre !== (table === 'preguntas' ? row.texto : row.nombre)
                        || found.archivado !== row.archivado
                        || found.industria_id !== (table === 'giros' ? row.industria_id : null)
                        || found.aplica_a !== (table === 'razones' ? row.aplica_a : null)
                        || found.orden !== (table === 'preguntas' ? row.orden : null)) {
                        throw new Error('Registro distinto: '+table);
                    }
                }
                total += actual.length;
            }
            return {total, tables:tables.length};
        }""")
        assert result['tables'] == 8 and result['total'] > 0, result
        await page.get_by_label('Estado del catálogo', exact=True).select_option('todos')
        await expect(page.get_by_label('Estado del catálogo', exact=True)).to_have_value('todos')
        await page.screenshot(path=str(screenshots / 'admin-catalogos.png'))
        print(f"Administrador: ocho catálogos y {result['total']} registros coinciden exactamente con su organización.")
        anonymous = await browser.new_context()
        public_page = await anonymous.new_page()
        await public_page.goto('http://localhost:8080/auth')
        await public_page.locator('input[type="email"]').wait_for()
        denied = await public_page.evaluate("""async () => {
            const {supabase: sb} = await import('/src/integrations/supabase/client.ts');
            const r = await sb.rpc('listar_catalogos_admin');
            return {denied:!!r.error, noData:r.data === null};
        }""")
        assert denied == {'denied': True, 'noData': True}, denied
        assert not errors, errors
        print('Consulta anónima bloqueada sin devolver registros; pantalla administrativa sin errores.')
        await browser.close()


asyncio.run(main())