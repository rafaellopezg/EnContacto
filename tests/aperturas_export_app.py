"""Verifica en P-64 el orden por encabezado y la exportación CSV del registro de aperturas.

Ejecutar después de lovable auth-session --json --self. Solo lee datos.
"""
import asyncio
from pathlib import Path
from playwright.async_api import async_playwright, expect
from lovable_playwright_defaults import signed_in_context

ORIGIN = 'http://localhost:8080'
SS = Path('/tmp/browser/aperturas-csv/screenshots')


async def columna(page, idx):
    return await page.locator(f'tbody tr td:nth-child({idx})').all_inner_texts()


async def ordenar_por(page, label, esperado, idx):
    antes = await columna(page, idx)
    await page.locator('thead th').filter(has_text=label).get_by_role('button').click()
    th = page.locator('thead th').filter(has_text=label)
    await expect(th).to_have_attribute('aria-sort', esperado)
    # Espera a que la tabla muestre el nuevo orden traído del servidor.
    await page.wait_for_function("""([idx, antes]) => {
        const v = [...document.querySelectorAll(`tbody tr td:nth-child(${idx})`)].map(td => td.innerText);
        return JSON.stringify(v) !== JSON.stringify(antes) || new Set(antes).size <= 1;
    }""", arg=[idx, antes])
    return await columna(page, idx)


async def main():
    SS.mkdir(parents=True, exist_ok=True)
    async with async_playwright() as playwright:
        browser = await playwright.chromium.launch(headless=True)
        context = await signed_in_context(browser)
        page = await context.new_page()
        errores = []
        page.on('pageerror', lambda e: errores.append(str(e)))
        page.on('console', lambda m: errores.append(f'console:{m.text}') if m.type == 'error' else None)

        await page.goto(f'{ORIGIN}/aperturas')
        await page.get_by_role('heading', name='Registro de aperturas', exact=True).wait_for()
        await expect(page.locator('.profile-link')).to_contain_text('Administrador')
        total = int((await page.locator('.user-count').inner_text()).split()[0])
        visibles = min(total, 50)

        asc = await ordenar_por(page, 'Fecha y hora', 'ascending', 1)
        desc = await ordenar_por(page, 'Fecha y hora', 'descending', 1)
        if total <= 50:
            assert asc == list(reversed(desc)), 'el orden por fecha no se invierte'
        assert asc[0] != desc[0]
        await page.screenshot(path=str(SS / 'orden-fecha-desc.png'))
        print('Orden por fecha: ascendente', asc[0], '/ descendente', desc[0])

        t_asc = await ordenar_por(page, 'Ficha', 'ascending', 3)
        assert t_asc == sorted(t_asc), t_asc
        print('Orden por tipo de ficha:', t_asc[0], '->', t_asc[-1])
        n_asc = await ordenar_por(page, 'Nombre', 'ascending', 4)
        print('Orden por nombre:', n_asc[0], '->', n_asc[-1])

        asc = await ordenar_por(page, 'Fecha y hora', 'ascending', 1)
        async with page.expect_download() as info:
            await page.get_by_role('button', name='Exportar CSV').click()
        dl = await info.value
        ruta = SS / dl.suggested_filename
        await dl.save_as(ruta)
        lineas = [l for l in ruta.read_bytes().decode('utf-8-sig').split('\r\n') if l]
        assert lineas[0] == '"Fecha y hora","Usuario","Tipo de ficha","Nombre de la ficha"', lineas[0]
        assert len(lineas) - 1 == min(total, 5000), (len(lineas) - 1, total)
        assert lineas[1].startswith(f'"{asc[0]}"'), (lineas[1], asc[0])
        print(f'CSV {ruta.name}: {ruta.stat().st_size} bytes, {len(lineas) - 1} filas de {total} ({visibles} visibles en pantalla), respeta el orden activo.')
        assert not errores, errores
        print('Sin errores de ejecución.')
        await browser.close()

asyncio.run(main())
