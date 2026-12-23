import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/integrations/supabase/types'
import { sendTemplateEmail } from '@/lib/email-templates/send-email'

const DESTINATARIO = 'encontacto@strata.mx'
const LIMITE_NOMBRES = 30

interface CuentaAgregada {
  id: string
  nombre: string
}

interface AvisoCuentas {
  cuentas: CuentaAgregada[]
  organizacionId: string
  creadoPor: string
  origen: 'manual' | 'importacion'
  claveEvento: string
}

export async function avisarCuentasAgregadas(
  sb: SupabaseClient<Database>,
  aviso: AvisoCuentas,
): Promise<boolean> {
  if (!aviso.cuentas.length) return false
  try {
    const [empresa, autor] = await Promise.all([
      sb.from('organizaciones').select('nombre').eq('id', aviso.organizacionId).single(),
      sb.from('profiles').select('nombre').eq('id', aviso.creadoPor).single(),
    ])
    if (empresa.error || autor.error) throw new Error('No fue posible preparar los datos del aviso.')
    const nombres = aviso.cuentas.slice(0, LIMITE_NOMBRES).map(cuenta => cuenta.nombre)
    const resultado = await sendTemplateEmail('cuentas-agregadas', DESTINATARIO, {
      templateData: {
        total: aviso.cuentas.length,
        empresa: empresa.data.nombre,
        registradoPor: autor.data.nombre,
        fecha: new Intl.DateTimeFormat('es-MX', {
          dateStyle: 'long',
          timeZone: 'America/Mexico_City',
        }).format(new Date()),
        nombres,
        restantes: aviso.cuentas.length - nombres.length,
        origen: aviso.origen,
      },
      idempotencyKey: `cuentas-agregadas-${aviso.origen}-${aviso.claveEvento}`,
    })
    return resultado.sent
  } catch (error) {
    console.error('No se pudo enviar el aviso de cuentas agregadas.', {
      codigo: error != null && typeof error === 'object' && 'code' in error ? error.code : 'desconocido',
      mensaje: error instanceof Error ? error.message : 'Error desconocido',
    })
    return false
  }
}
