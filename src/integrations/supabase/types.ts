export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      adjuntos: {
        Row: {
          actualizado_en: string
          archivado: boolean
          creado_en: string
          creado_por: string | null
          enlace: string | null
          entidad_id: string
          entidad_tipo: string
          fuente: string | null
          id: string
          nombre: string
          organizacion_id: string
          ruta_storage: string | null
          tamano_bytes: number | null
          tipo: string
        }
        ComputedFields: never
        Insert: {
          actualizado_en?: string
          archivado?: boolean
          creado_en?: string
          creado_por?: string | null
          enlace?: string | null
          entidad_id: string
          entidad_tipo: string
          fuente?: string | null
          id?: string
          nombre: string
          organizacion_id: string
          ruta_storage?: string | null
          tamano_bytes?: number | null
          tipo: string
        }
        Update: {
          actualizado_en?: string
          archivado?: boolean
          creado_en?: string
          creado_por?: string | null
          enlace?: string | null
          entidad_id?: string
          entidad_tipo?: string
          fuente?: string | null
          id?: string
          nombre?: string
          organizacion_id?: string
          ruta_storage?: string | null
          tamano_bytes?: number | null
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "adjuntos_organizacion_id_fkey"
            columns: ["organizacion_id"]
            isOneToOne: false
            referencedRelation: "organizaciones"
            referencedColumns: ["id"]
          },
        ]
      }
      aperturas_ficha: {
        Row: {
          entidad_id: string
          entidad_tipo: string
          fecha: string
          id: string
          nombre_ficha: string
          organizacion_id: string
          perfil_id: string
        }
        ComputedFields: never
        Insert: {
          entidad_id: string
          entidad_tipo: string
          fecha?: string
          id: string
          nombre_ficha: string
          organizacion_id: string
          perfil_id: string
        }
        Update: {
          entidad_id?: string
          entidad_tipo?: string
          fecha?: string
          id?: string
          nombre_ficha?: string
          organizacion_id?: string
          perfil_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "aperturas_ficha_organizacion_id_fkey"
            columns: ["organizacion_id"]
            isOneToOne: false
            referencedRelation: "organizaciones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "aperturas_ficha_perfil_id_fkey"
            columns: ["perfil_id"]
            isOneToOne: false
            referencedRelation: "perfiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "aperturas_ficha_perfil_id_fkey"
            columns: ["perfil_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      coberturas: {
        Row: {
          actualizado_en: string
          archivado: boolean
          ausente_id: string
          creado_en: string
          creado_por: string | null
          cubre_id: string
          fecha_fin: string
          fecha_inicio: string
          id: string
          motivo: string | null
          organizacion_id: string
        }
        ComputedFields: never
        Insert: {
          actualizado_en?: string
          archivado?: boolean
          ausente_id: string
          creado_en?: string
          creado_por?: string | null
          cubre_id: string
          fecha_fin: string
          fecha_inicio: string
          id?: string
          motivo?: string | null
          organizacion_id: string
        }
        Update: {
          actualizado_en?: string
          archivado?: boolean
          ausente_id?: string
          creado_en?: string
          creado_por?: string | null
          cubre_id?: string
          fecha_fin?: string
          fecha_inicio?: string
          id?: string
          motivo?: string | null
          organizacion_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "coberturas_ausente_id_fkey"
            columns: ["ausente_id"]
            isOneToOne: false
            referencedRelation: "perfiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "coberturas_ausente_id_fkey"
            columns: ["ausente_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "coberturas_cubre_id_fkey"
            columns: ["cubre_id"]
            isOneToOne: false
            referencedRelation: "perfiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "coberturas_cubre_id_fkey"
            columns: ["cubre_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "coberturas_organizacion_id_fkey"
            columns: ["organizacion_id"]
            isOneToOne: false
            referencedRelation: "organizaciones"
            referencedColumns: ["id"]
          },
        ]
      }
      compromisos: {
        Row: {
          actualizado_en: string
          archivado: boolean
          creado_en: string
          creado_por: string | null
          cuenta_id: string
          cumplido_en: string | null
          cumplido_por: string | null
          descripcion: string
          estado: string
          evidencia_cumplimiento: string | null
          fecha_limite: string
          folio: number
          id: string
          interaccion_id: string | null
          organizacion_id: string
          persona_id: string | null
          responsable_id: string
        }
        ComputedFields: never
        Insert: {
          actualizado_en?: string
          archivado?: boolean
          creado_en?: string
          creado_por?: string | null
          cuenta_id: string
          cumplido_en?: string | null
          cumplido_por?: string | null
          descripcion: string
          estado?: string
          evidencia_cumplimiento?: string | null
          fecha_limite: string
          folio?: number
          id?: string
          interaccion_id?: string | null
          organizacion_id: string
          persona_id?: string | null
          responsable_id: string
        }
        Update: {
          actualizado_en?: string
          archivado?: boolean
          creado_en?: string
          creado_por?: string | null
          cuenta_id?: string
          cumplido_en?: string | null
          cumplido_por?: string | null
          descripcion?: string
          estado?: string
          evidencia_cumplimiento?: string | null
          fecha_limite?: string
          folio?: number
          id?: string
          interaccion_id?: string | null
          organizacion_id?: string
          persona_id?: string | null
          responsable_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "compromisos_cuenta_id_fkey"
            columns: ["cuenta_id"]
            isOneToOne: false
            referencedRelation: "cuentas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "compromisos_cumplido_por_fkey"
            columns: ["cumplido_por"]
            isOneToOne: false
            referencedRelation: "perfiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "compromisos_cumplido_por_fkey"
            columns: ["cumplido_por"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "compromisos_interaccion_id_fkey"
            columns: ["interaccion_id"]
            isOneToOne: false
            referencedRelation: "interacciones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "compromisos_organizacion_id_fkey"
            columns: ["organizacion_id"]
            isOneToOne: false
            referencedRelation: "organizaciones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "compromisos_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "compromisos_responsable_id_fkey"
            columns: ["responsable_id"]
            isOneToOne: false
            referencedRelation: "perfiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "compromisos_responsable_id_fkey"
            columns: ["responsable_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      cuentas: {
        Row: {
          actualizado_en: string
          archivado: boolean
          calle_numero: string | null
          codigo_postal: string | null
          colonia: string | null
          creado_en: string
          creado_por: string | null
          dias_sin_contacto: number
          estado: string | null
          estado_salud: string
          etapa_relacion: string | null
          etapa_relacion_id: string | null
          fecha_ultimo_contacto: string | null
          giro: string | null
          giro_id: string | null
          grupo_id: string | null
          id: string
          id_erp: string | null
          industria_id: string | null
          motivo_salud: string | null
          municipio: string | null
          nombre: string
          organizacion_id: string
          pais: string | null
          potencial: string | null
          potencial_rango: string | null
          relacion_id: string | null
          respaldo_id: string | null
          rfc: string | null
          sitio_web: string | null
          titular_id: string
          valor_estimado_anual: number | null
          zona_id: string | null
        }
        ComputedFields: never
        Insert: {
          actualizado_en?: string
          archivado?: boolean
          calle_numero?: string | null
          codigo_postal?: string | null
          colonia?: string | null
          creado_en?: string
          creado_por?: string | null
          dias_sin_contacto?: number
          estado?: string | null
          estado_salud?: string
          etapa_relacion?: string | null
          etapa_relacion_id?: string | null
          fecha_ultimo_contacto?: string | null
          giro?: string | null
          giro_id?: string | null
          grupo_id?: string | null
          id?: string
          id_erp?: string | null
          industria_id?: string | null
          motivo_salud?: string | null
          municipio?: string | null
          nombre: string
          organizacion_id: string
          pais?: string | null
          potencial?: string | null
          potencial_rango?: string | null
          relacion_id?: string | null
          respaldo_id?: string | null
          rfc?: string | null
          sitio_web?: string | null
          titular_id: string
          valor_estimado_anual?: number | null
          zona_id?: string | null
        }
        Update: {
          actualizado_en?: string
          archivado?: boolean
          calle_numero?: string | null
          codigo_postal?: string | null
          colonia?: string | null
          creado_en?: string
          creado_por?: string | null
          dias_sin_contacto?: number
          estado?: string | null
          estado_salud?: string
          etapa_relacion?: string | null
          etapa_relacion_id?: string | null
          fecha_ultimo_contacto?: string | null
          giro?: string | null
          giro_id?: string | null
          grupo_id?: string | null
          id?: string
          id_erp?: string | null
          industria_id?: string | null
          motivo_salud?: string | null
          municipio?: string | null
          nombre?: string
          organizacion_id?: string
          pais?: string | null
          potencial?: string | null
          potencial_rango?: string | null
          relacion_id?: string | null
          respaldo_id?: string | null
          rfc?: string | null
          sitio_web?: string | null
          titular_id?: string
          valor_estimado_anual?: number | null
          zona_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "cuentas_etapa_relacion_id_fkey"
            columns: ["etapa_relacion_id"]
            isOneToOne: false
            referencedRelation: "etapas_relacion"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cuentas_giro_id_fkey"
            columns: ["giro_id"]
            isOneToOne: false
            referencedRelation: "giros"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cuentas_grupo_id_fkey"
            columns: ["grupo_id"]
            isOneToOne: false
            referencedRelation: "grupos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cuentas_industria_id_fkey"
            columns: ["industria_id"]
            isOneToOne: false
            referencedRelation: "industrias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cuentas_organizacion_id_fkey"
            columns: ["organizacion_id"]
            isOneToOne: false
            referencedRelation: "organizaciones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cuentas_relacion_id_fkey"
            columns: ["relacion_id"]
            isOneToOne: false
            referencedRelation: "relaciones_cuenta"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cuentas_respaldo_id_fkey"
            columns: ["respaldo_id"]
            isOneToOne: false
            referencedRelation: "perfiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cuentas_respaldo_id_fkey"
            columns: ["respaldo_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cuentas_titular_id_fkey"
            columns: ["titular_id"]
            isOneToOne: false
            referencedRelation: "perfiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cuentas_titular_id_fkey"
            columns: ["titular_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cuentas_zona_id_fkey"
            columns: ["zona_id"]
            isOneToOne: false
            referencedRelation: "zonas"
            referencedColumns: ["id"]
          },
        ]
      }
      envios_resumen: {
        Row: {
          claves: string[]
          fecha: string
          id: string
          organizacion_id: string
          perfil_id: string
          razones: number
        }
        ComputedFields: never
        Insert: {
          claves?: string[]
          fecha?: string
          id?: string
          organizacion_id: string
          perfil_id: string
          razones: number
        }
        Update: {
          claves?: string[]
          fecha?: string
          id?: string
          organizacion_id?: string
          perfil_id?: string
          razones?: number
        }
        Relationships: [
          {
            foreignKeyName: "envios_resumen_organizacion_id_fkey"
            columns: ["organizacion_id"]
            isOneToOne: false
            referencedRelation: "organizaciones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "envios_resumen_perfil_id_fkey"
            columns: ["perfil_id"]
            isOneToOne: false
            referencedRelation: "perfiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "envios_resumen_perfil_id_fkey"
            columns: ["perfil_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      estados_mx: {
        Row: {
          actualizado_en: string
          archivado: boolean
          creado_en: string
          creado_por: string | null
          id: string
          nombre: string
          organizacion_id: string
        }
        ComputedFields: never
        Insert: {
          actualizado_en?: string
          archivado?: boolean
          creado_en?: string
          creado_por?: string | null
          id?: string
          nombre: string
          organizacion_id: string
        }
        Update: {
          actualizado_en?: string
          archivado?: boolean
          creado_en?: string
          creado_por?: string | null
          id?: string
          nombre?: string
          organizacion_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "estados_mx_organizacion_id_fkey"
            columns: ["organizacion_id"]
            isOneToOne: false
            referencedRelation: "organizaciones"
            referencedColumns: ["id"]
          },
        ]
      }
      etapas_relacion: {
        Row: {
          actualizado_en: string
          archivado: boolean
          clave: string | null
          creado_en: string
          creado_por: string | null
          id: string
          nombre: string
          organizacion_id: string
        }
        ComputedFields: never
        Insert: {
          actualizado_en?: string
          archivado?: boolean
          clave?: string | null
          creado_en?: string
          creado_por?: string | null
          id?: string
          nombre: string
          organizacion_id: string
        }
        Update: {
          actualizado_en?: string
          archivado?: boolean
          clave?: string | null
          creado_en?: string
          creado_por?: string | null
          id?: string
          nombre?: string
          organizacion_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "etapas_relacion_organizacion_id_fkey"
            columns: ["organizacion_id"]
            isOneToOne: false
            referencedRelation: "organizaciones"
            referencedColumns: ["id"]
          },
        ]
      }
      giros: {
        Row: {
          actualizado_en: string
          archivado: boolean
          creado_en: string
          creado_por: string | null
          id: string
          industria_id: string
          nombre: string
          organizacion_id: string
        }
        ComputedFields: never
        Insert: {
          actualizado_en?: string
          archivado?: boolean
          creado_en?: string
          creado_por?: string | null
          id?: string
          industria_id: string
          nombre: string
          organizacion_id: string
        }
        Update: {
          actualizado_en?: string
          archivado?: boolean
          creado_en?: string
          creado_por?: string | null
          id?: string
          industria_id?: string
          nombre?: string
          organizacion_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "giros_industria_id_fkey"
            columns: ["industria_id"]
            isOneToOne: false
            referencedRelation: "industrias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "giros_organizacion_id_fkey"
            columns: ["organizacion_id"]
            isOneToOne: false
            referencedRelation: "organizaciones"
            referencedColumns: ["id"]
          },
        ]
      }
      grupos: {
        Row: {
          actualizado_en: string
          archivado: boolean
          creado_en: string
          creado_por: string | null
          id: string
          nombre: string
          organizacion_id: string
        }
        ComputedFields: never
        Insert: {
          actualizado_en?: string
          archivado?: boolean
          creado_en?: string
          creado_por?: string | null
          id?: string
          nombre: string
          organizacion_id: string
        }
        Update: {
          actualizado_en?: string
          archivado?: boolean
          creado_en?: string
          creado_por?: string | null
          id?: string
          nombre?: string
          organizacion_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "grupos_organizacion_id_fkey"
            columns: ["organizacion_id"]
            isOneToOne: false
            referencedRelation: "organizaciones"
            referencedColumns: ["id"]
          },
        ]
      }
      ia_config_cambios: {
        Row: {
          configuracion: NonNullable<Json>
          fecha: string
          id: string
          organizacion_id: string
          perfil_id: string
        }
        ComputedFields: never
        Insert: {
          configuracion: NonNullable<Json>
          fecha?: string
          id?: string
          organizacion_id: string
          perfil_id: string
        }
        Update: {
          configuracion?: NonNullable<Json>
          fecha?: string
          id?: string
          organizacion_id?: string
          perfil_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ia_config_cambios_organizacion_id_fkey"
            columns: ["organizacion_id"]
            isOneToOne: false
            referencedRelation: "organizaciones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ia_config_cambios_perfil_id_fkey"
            columns: ["perfil_id"]
            isOneToOne: false
            referencedRelation: "perfiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ia_config_cambios_perfil_id_fkey"
            columns: ["perfil_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      ia_configuracion: {
        Row: {
          activa: boolean
          actualizado_en: string
          cuota_mensual: number
          organizacion_id: string
          pausa: string | null
          preparar_visita: boolean
          transcribir_voz: boolean
        }
        ComputedFields: never
        Insert: {
          activa?: boolean
          actualizado_en?: string
          cuota_mensual?: number
          organizacion_id: string
          pausa?: string | null
          preparar_visita?: boolean
          transcribir_voz?: boolean
        }
        Update: {
          activa?: boolean
          actualizado_en?: string
          cuota_mensual?: number
          organizacion_id?: string
          pausa?: string | null
          preparar_visita?: boolean
          transcribir_voz?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "ia_configuracion_organizacion_id_fkey"
            columns: ["organizacion_id"]
            isOneToOne: true
            referencedRelation: "organizaciones"
            referencedColumns: ["id"]
          },
        ]
      }
      ia_consumo_conservado: {
        Row: {
          actualizado_en: string
          mes: string
          organizacion_id: string
          solicitudes: number
        }
        ComputedFields: never
        Insert: {
          actualizado_en?: string
          mes: string
          organizacion_id: string
          solicitudes: number
        }
        Update: {
          actualizado_en?: string
          mes?: string
          organizacion_id?: string
          solicitudes?: number
        }
        Relationships: [
          {
            foreignKeyName: "ia_consumo_conservado_organizacion_id_fkey"
            columns: ["organizacion_id"]
            isOneToOne: false
            referencedRelation: "organizaciones"
            referencedColumns: ["id"]
          },
        ]
      }
      ia_solicitudes: {
        Row: {
          costo_creditos: number | null
          costo_estimado: number | null
          cuenta_id: string
          duracion_ms: number | null
          error_codigo: string | null
          estado: string
          evaluacion: string | null
          evaluado_en: string | null
          fecha: string
          funcion: string
          gateway_id: string | null
          id: string
          modelo: string
          organizacion_id: string
          perfil_id: string
          segundos_audio: number | null
          tokens_entrada: number | null
          tokens_salida: number | null
        }
        ComputedFields: never
        Insert: {
          costo_creditos?: number | null
          costo_estimado?: number | null
          cuenta_id: string
          duracion_ms?: number | null
          error_codigo?: string | null
          estado?: string
          evaluacion?: string | null
          evaluado_en?: string | null
          fecha?: string
          funcion: string
          gateway_id?: string | null
          id: string
          modelo: string
          organizacion_id: string
          perfil_id: string
          segundos_audio?: number | null
          tokens_entrada?: number | null
          tokens_salida?: number | null
        }
        Update: {
          costo_creditos?: number | null
          costo_estimado?: number | null
          cuenta_id?: string
          duracion_ms?: number | null
          error_codigo?: string | null
          estado?: string
          evaluacion?: string | null
          evaluado_en?: string | null
          fecha?: string
          funcion?: string
          gateway_id?: string | null
          id?: string
          modelo?: string
          organizacion_id?: string
          perfil_id?: string
          segundos_audio?: number | null
          tokens_entrada?: number | null
          tokens_salida?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "ia_solicitudes_cuenta_id_fkey"
            columns: ["cuenta_id"]
            isOneToOne: false
            referencedRelation: "cuentas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ia_solicitudes_organizacion_id_fkey"
            columns: ["organizacion_id"]
            isOneToOne: false
            referencedRelation: "organizaciones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ia_solicitudes_perfil_id_fkey"
            columns: ["perfil_id"]
            isOneToOne: false
            referencedRelation: "perfiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ia_solicitudes_perfil_id_fkey"
            columns: ["perfil_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      industrias: {
        Row: {
          actualizado_en: string
          archivado: boolean
          creado_en: string
          creado_por: string | null
          id: string
          nombre: string
          organizacion_id: string
        }
        ComputedFields: never
        Insert: {
          actualizado_en?: string
          archivado?: boolean
          creado_en?: string
          creado_por?: string | null
          id?: string
          nombre: string
          organizacion_id: string
        }
        Update: {
          actualizado_en?: string
          archivado?: boolean
          creado_en?: string
          creado_por?: string | null
          id?: string
          nombre?: string
          organizacion_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "industrias_organizacion_id_fkey"
            columns: ["organizacion_id"]
            isOneToOne: false
            referencedRelation: "organizaciones"
            referencedColumns: ["id"]
          },
        ]
      }
      interaccion_personas: {
        Row: {
          actualizado_en: string
          archivado: boolean
          creado_en: string
          creado_por: string | null
          id: string
          interaccion_id: string
          organizacion_id: string
          persona_id: string
        }
        ComputedFields: never
        Insert: {
          actualizado_en?: string
          archivado?: boolean
          creado_en?: string
          creado_por?: string | null
          id?: string
          interaccion_id: string
          organizacion_id: string
          persona_id: string
        }
        Update: {
          actualizado_en?: string
          archivado?: boolean
          creado_en?: string
          creado_por?: string | null
          id?: string
          interaccion_id?: string
          organizacion_id?: string
          persona_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "interaccion_personas_interaccion_id_fkey"
            columns: ["interaccion_id"]
            isOneToOne: false
            referencedRelation: "interacciones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "interaccion_personas_organizacion_id_fkey"
            columns: ["organizacion_id"]
            isOneToOne: false
            referencedRelation: "organizaciones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "interaccion_personas_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
        ]
      }
      interacciones: {
        Row: {
          actualizado_en: string
          archivado: boolean
          creado_en: string
          creado_por: string | null
          cuenta_id: string
          fecha: string
          folio: number
          id: string
          nota_origen_id: string | null
          nota_voz_url: string | null
          organizacion_id: string
          que_paso: string | null
          tipo: string
        }
        ComputedFields: never
        Insert: {
          actualizado_en?: string
          archivado?: boolean
          creado_en?: string
          creado_por?: string | null
          cuenta_id: string
          fecha: string
          folio?: number
          id?: string
          nota_origen_id?: string | null
          nota_voz_url?: string | null
          organizacion_id: string
          que_paso?: string | null
          tipo: string
        }
        Update: {
          actualizado_en?: string
          archivado?: boolean
          creado_en?: string
          creado_por?: string | null
          cuenta_id?: string
          fecha?: string
          folio?: number
          id?: string
          nota_origen_id?: string | null
          nota_voz_url?: string | null
          organizacion_id?: string
          que_paso?: string | null
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "interacciones_cuenta_id_fkey"
            columns: ["cuenta_id"]
            isOneToOne: false
            referencedRelation: "cuentas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "interacciones_nota_origen_id_fkey"
            columns: ["nota_origen_id"]
            isOneToOne: false
            referencedRelation: "notas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "interacciones_organizacion_id_fkey"
            columns: ["organizacion_id"]
            isOneToOne: false
            referencedRelation: "organizaciones"
            referencedColumns: ["id"]
          },
        ]
      }
      invitaciones: {
        Row: {
          actualizado_en: string
          archivado: boolean
          correo: string
          creado_en: string
          creado_por: string | null
          estado: string
          id: string
          nombre: string
          organizacion_id: string
          roles: string[]
        }
        ComputedFields: never
        Insert: {
          actualizado_en?: string
          archivado?: boolean
          correo: string
          creado_en?: string
          creado_por?: string | null
          estado?: string
          id?: string
          nombre: string
          organizacion_id: string
          roles: string[]
        }
        Update: {
          actualizado_en?: string
          archivado?: boolean
          correo?: string
          creado_en?: string
          creado_por?: string | null
          estado?: string
          id?: string
          nombre?: string
          organizacion_id?: string
          roles?: string[]
        }
        Relationships: [
          {
            foreignKeyName: "invitaciones_organizacion_id_fkey"
            columns: ["organizacion_id"]
            isOneToOne: false
            referencedRelation: "organizaciones"
            referencedColumns: ["id"]
          },
        ]
      }
      lineas_producto: {
        Row: {
          actualizado_en: string
          archivado: boolean
          creado_en: string
          creado_por: string | null
          id: string
          nombre: string
          organizacion_id: string
        }
        ComputedFields: never
        Insert: {
          actualizado_en?: string
          archivado?: boolean
          creado_en?: string
          creado_por?: string | null
          id?: string
          nombre: string
          organizacion_id: string
        }
        Update: {
          actualizado_en?: string
          archivado?: boolean
          creado_en?: string
          creado_por?: string | null
          id?: string
          nombre?: string
          organizacion_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "lineas_producto_organizacion_id_fkey"
            columns: ["organizacion_id"]
            isOneToOne: false
            referencedRelation: "organizaciones"
            referencedColumns: ["id"]
          },
        ]
      }
      nota_cuentas: {
        Row: {
          actualizado_en: string
          archivado: boolean
          creado_en: string
          creado_por: string | null
          cuenta_id: string
          id: string
          nota_id: string
          organizacion_id: string
        }
        ComputedFields: never
        Insert: {
          actualizado_en?: string
          archivado?: boolean
          creado_en?: string
          creado_por?: string | null
          cuenta_id: string
          id?: string
          nota_id: string
          organizacion_id: string
        }
        Update: {
          actualizado_en?: string
          archivado?: boolean
          creado_en?: string
          creado_por?: string | null
          cuenta_id?: string
          id?: string
          nota_id?: string
          organizacion_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "nota_cuentas_cuenta_id_fkey"
            columns: ["cuenta_id"]
            isOneToOne: false
            referencedRelation: "cuentas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nota_cuentas_nota_id_fkey"
            columns: ["nota_id"]
            isOneToOne: false
            referencedRelation: "notas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nota_cuentas_organizacion_id_fkey"
            columns: ["organizacion_id"]
            isOneToOne: false
            referencedRelation: "organizaciones"
            referencedColumns: ["id"]
          },
        ]
      }
      nota_industrias: {
        Row: {
          actualizado_en: string
          archivado: boolean
          creado_en: string
          creado_por: string | null
          id: string
          industria_id: string
          nota_id: string
          organizacion_id: string
        }
        ComputedFields: never
        Insert: {
          actualizado_en?: string
          archivado?: boolean
          creado_en?: string
          creado_por?: string | null
          id?: string
          industria_id: string
          nota_id: string
          organizacion_id: string
        }
        Update: {
          actualizado_en?: string
          archivado?: boolean
          creado_en?: string
          creado_por?: string | null
          id?: string
          industria_id?: string
          nota_id?: string
          organizacion_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "nota_industrias_industria_id_fkey"
            columns: ["industria_id"]
            isOneToOne: false
            referencedRelation: "industrias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nota_industrias_nota_id_fkey"
            columns: ["nota_id"]
            isOneToOne: false
            referencedRelation: "notas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nota_industrias_organizacion_id_fkey"
            columns: ["organizacion_id"]
            isOneToOne: false
            referencedRelation: "organizaciones"
            referencedColumns: ["id"]
          },
        ]
      }
      nota_personas: {
        Row: {
          actualizado_en: string
          archivado: boolean
          creado_en: string
          creado_por: string | null
          id: string
          nota_id: string
          organizacion_id: string
          persona_id: string
        }
        ComputedFields: never
        Insert: {
          actualizado_en?: string
          archivado?: boolean
          creado_en?: string
          creado_por?: string | null
          id?: string
          nota_id: string
          organizacion_id: string
          persona_id: string
        }
        Update: {
          actualizado_en?: string
          archivado?: boolean
          creado_en?: string
          creado_por?: string | null
          id?: string
          nota_id?: string
          organizacion_id?: string
          persona_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "nota_personas_nota_id_fkey"
            columns: ["nota_id"]
            isOneToOne: false
            referencedRelation: "notas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nota_personas_organizacion_id_fkey"
            columns: ["organizacion_id"]
            isOneToOne: false
            referencedRelation: "organizaciones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nota_personas_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
        ]
      }
      notas: {
        Row: {
          actualizado_en: string
          archivado: boolean
          contenido: string | null
          creado_en: string
          creado_por: string | null
          enlace: string | null
          estado: string
          estado_riesgo: string | null
          fecha_ultima_validacion: string | null
          fuente: string | null
          id: string
          organizacion_id: string
          tipo: string
          titulo: string
        }
        ComputedFields: never
        Insert: {
          actualizado_en?: string
          archivado?: boolean
          contenido?: string | null
          creado_en?: string
          creado_por?: string | null
          enlace?: string | null
          estado?: string
          estado_riesgo?: string | null
          fecha_ultima_validacion?: string | null
          fuente?: string | null
          id?: string
          organizacion_id: string
          tipo: string
          titulo: string
        }
        Update: {
          actualizado_en?: string
          archivado?: boolean
          contenido?: string | null
          creado_en?: string
          creado_por?: string | null
          enlace?: string | null
          estado?: string
          estado_riesgo?: string | null
          fecha_ultima_validacion?: string | null
          fuente?: string | null
          id?: string
          organizacion_id?: string
          tipo?: string
          titulo?: string
        }
        Relationships: [
          {
            foreignKeyName: "notas_organizacion_id_fkey"
            columns: ["organizacion_id"]
            isOneToOne: false
            referencedRelation: "organizaciones"
            referencedColumns: ["id"]
          },
        ]
      }
      organizaciones: {
        Row: {
          actualizado_en: string
          archivado: boolean
          creado_en: string
          creado_por: string | null
          estado: string
          fecha_fin_prueba: string | null
          id: string
          nombre: string
          organizacion_id: string | null
          sector: string | null
          subdominio: string | null
        }
        ComputedFields: never
        Insert: {
          actualizado_en?: string
          archivado?: boolean
          creado_en?: string
          creado_por?: string | null
          estado?: string
          fecha_fin_prueba?: string | null
          id?: string
          nombre: string
          organizacion_id?: string | null
          sector?: string | null
          subdominio?: string | null
        }
        Update: {
          actualizado_en?: string
          archivado?: boolean
          creado_en?: string
          creado_por?: string | null
          estado?: string
          fecha_fin_prueba?: string | null
          id?: string
          nombre?: string
          organizacion_id?: string | null
          sector?: string | null
          subdominio?: string | null
        }
        Relationships: []
      }
      personas: {
        Row: {
          actualizado_en: string
          archivado: boolean
          area: string | null
          correo_laboral: string | null
          creado_en: string
          creado_por: string | null
          cuenta_id: string
          dia_nacimiento: number | null
          estado: string
          fecha_ultimo_contacto: string | null
          foto_url: string | null
          ganancia_profesional: string | null
          id: string
          influencia: string | null
          institucion_estudios: string | null
          linkedin_url: string | null
          mes_nacimiento: number | null
          nombre: string
          organizacion_id: string
          postura: string | null
          preferencias_trato: string | null
          puesto: string | null
          reporta_a_id: string | null
          resultado_que_busca: string | null
          rol_compra: string | null
          telefono_laboral: string | null
        }
        ComputedFields: never
        Insert: {
          actualizado_en?: string
          archivado?: boolean
          area?: string | null
          correo_laboral?: string | null
          creado_en?: string
          creado_por?: string | null
          cuenta_id: string
          dia_nacimiento?: number | null
          estado?: string
          fecha_ultimo_contacto?: string | null
          foto_url?: string | null
          ganancia_profesional?: string | null
          id?: string
          influencia?: string | null
          institucion_estudios?: string | null
          linkedin_url?: string | null
          mes_nacimiento?: number | null
          nombre: string
          organizacion_id: string
          postura?: string | null
          preferencias_trato?: string | null
          puesto?: string | null
          reporta_a_id?: string | null
          resultado_que_busca?: string | null
          rol_compra?: string | null
          telefono_laboral?: string | null
        }
        Update: {
          actualizado_en?: string
          archivado?: boolean
          area?: string | null
          correo_laboral?: string | null
          creado_en?: string
          creado_por?: string | null
          cuenta_id?: string
          dia_nacimiento?: number | null
          estado?: string
          fecha_ultimo_contacto?: string | null
          foto_url?: string | null
          ganancia_profesional?: string | null
          id?: string
          influencia?: string | null
          institucion_estudios?: string | null
          linkedin_url?: string | null
          mes_nacimiento?: number | null
          nombre?: string
          organizacion_id?: string
          postura?: string | null
          preferencias_trato?: string | null
          puesto?: string | null
          reporta_a_id?: string | null
          resultado_que_busca?: string | null
          rol_compra?: string | null
          telefono_laboral?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "personas_cuenta_id_fkey"
            columns: ["cuenta_id"]
            isOneToOne: false
            referencedRelation: "cuentas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "personas_organizacion_id_fkey"
            columns: ["organizacion_id"]
            isOneToOne: false
            referencedRelation: "organizaciones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "personas_reporta_a_id_fkey"
            columns: ["reporta_a_id"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
        ]
      }
      preguntas: {
        Row: {
          actualizado_en: string
          archivado: boolean
          creado_en: string
          creado_por: string | null
          cuenta_id: string | null
          id: string
          orden: number
          organizacion_id: string
          origen: string
          texto: string
        }
        ComputedFields: never
        Insert: {
          actualizado_en?: string
          archivado?: boolean
          creado_en?: string
          creado_por?: string | null
          cuenta_id?: string | null
          id?: string
          orden: number
          organizacion_id: string
          origen: string
          texto: string
        }
        Update: {
          actualizado_en?: string
          archivado?: boolean
          creado_en?: string
          creado_por?: string | null
          cuenta_id?: string | null
          id?: string
          orden?: number
          organizacion_id?: string
          origen?: string
          texto?: string
        }
        Relationships: [
          {
            foreignKeyName: "preguntas_cuenta_id_fkey"
            columns: ["cuenta_id"]
            isOneToOne: false
            referencedRelation: "cuentas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "preguntas_organizacion_id_fkey"
            columns: ["organizacion_id"]
            isOneToOne: false
            referencedRelation: "organizaciones"
            referencedColumns: ["id"]
          },
        ]
      }
      preparaciones_visita: {
        Row: {
          contenido: string
          cuenta_id: string
          guardado_en: string
          id: string
          organizacion_id: string
          perfil_id: string
          usuario_nombre: string
        }
        ComputedFields: never
        Insert: {
          contenido: string
          cuenta_id: string
          guardado_en?: string
          id: string
          organizacion_id: string
          perfil_id: string
          usuario_nombre: string
        }
        Update: {
          contenido?: string
          cuenta_id?: string
          guardado_en?: string
          id?: string
          organizacion_id?: string
          perfil_id?: string
          usuario_nombre?: string
        }
        Relationships: [
          {
            foreignKeyName: "preparaciones_visita_cuenta_id_fkey"
            columns: ["cuenta_id"]
            isOneToOne: false
            referencedRelation: "cuentas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "preparaciones_visita_id_fkey"
            columns: ["id"]
            isOneToOne: true
            referencedRelation: "ia_solicitudes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "preparaciones_visita_organizacion_id_fkey"
            columns: ["organizacion_id"]
            isOneToOne: false
            referencedRelation: "organizaciones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "preparaciones_visita_perfil_id_fkey"
            columns: ["perfil_id"]
            isOneToOne: false
            referencedRelation: "perfiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "preparaciones_visita_perfil_id_fkey"
            columns: ["perfil_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          activo: boolean
          actualizado_en: string
          archivado: boolean
          correo: string
          creado_en: string
          creado_por: string | null
          id: string
          nombre: string
          organizacion_id: string
          password_definida: boolean
          recibe_resumen_diario: boolean
        }
        ComputedFields: never
        Insert: {
          activo?: boolean
          actualizado_en?: string
          archivado?: boolean
          correo: string
          creado_en?: string
          creado_por?: string | null
          id: string
          nombre: string
          organizacion_id: string
          password_definida?: boolean
          recibe_resumen_diario?: boolean
        }
        Update: {
          activo?: boolean
          actualizado_en?: string
          archivado?: boolean
          correo?: string
          creado_en?: string
          creado_por?: string | null
          id?: string
          nombre?: string
          organizacion_id?: string
          password_definida?: boolean
          recibe_resumen_diario?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "profiles_organizacion_id_fkey"
            columns: ["organizacion_id"]
            isOneToOne: false
            referencedRelation: "organizaciones"
            referencedColumns: ["id"]
          },
        ]
      }
      razones: {
        Row: {
          actualizado_en: string
          aplica_a: string
          archivado: boolean
          creado_en: string
          creado_por: string | null
          id: string
          nombre: string
          organizacion_id: string
        }
        ComputedFields: never
        Insert: {
          actualizado_en?: string
          aplica_a?: string
          archivado?: boolean
          creado_en?: string
          creado_por?: string | null
          id?: string
          nombre: string
          organizacion_id: string
        }
        Update: {
          actualizado_en?: string
          aplica_a?: string
          archivado?: boolean
          creado_en?: string
          creado_por?: string | null
          id?: string
          nombre?: string
          organizacion_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "razones_organizacion_id_fkey"
            columns: ["organizacion_id"]
            isOneToOne: false
            referencedRelation: "organizaciones"
            referencedColumns: ["id"]
          },
        ]
      }
      relaciones_cuenta: {
        Row: {
          actualizado_en: string
          archivado: boolean
          clave: string | null
          creado_en: string
          creado_por: string | null
          id: string
          nombre: string
          organizacion_id: string
        }
        ComputedFields: never
        Insert: {
          actualizado_en?: string
          archivado?: boolean
          clave?: string | null
          creado_en?: string
          creado_por?: string | null
          id?: string
          nombre: string
          organizacion_id: string
        }
        Update: {
          actualizado_en?: string
          archivado?: boolean
          clave?: string | null
          creado_en?: string
          creado_por?: string | null
          id?: string
          nombre?: string
          organizacion_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "relaciones_cuenta_organizacion_id_fkey"
            columns: ["organizacion_id"]
            isOneToOne: false
            referencedRelation: "organizaciones"
            referencedColumns: ["id"]
          },
        ]
      }
      relaciones_internas: {
        Row: {
          actualizado_en: string
          archivado: boolean
          creado_en: string
          creado_por: string | null
          fuerza: number | null
          id: string
          nombre: string | null
          organizacion_id: string
          perfil_id: string | null
          persona_id: string
        }
        ComputedFields: never
        Insert: {
          actualizado_en?: string
          archivado?: boolean
          creado_en?: string
          creado_por?: string | null
          fuerza?: number | null
          id?: string
          nombre?: string | null
          organizacion_id: string
          perfil_id?: string | null
          persona_id: string
        }
        Update: {
          actualizado_en?: string
          archivado?: boolean
          creado_en?: string
          creado_por?: string | null
          fuerza?: number | null
          id?: string
          nombre?: string | null
          organizacion_id?: string
          perfil_id?: string | null
          persona_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "relaciones_internas_organizacion_id_fkey"
            columns: ["organizacion_id"]
            isOneToOne: false
            referencedRelation: "organizaciones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "relaciones_internas_perfil_id_fkey"
            columns: ["perfil_id"]
            isOneToOne: false
            referencedRelation: "perfiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "relaciones_internas_perfil_id_fkey"
            columns: ["perfil_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "relaciones_internas_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
        ]
      }
      respuestas: {
        Row: {
          actualizado_en: string
          archivado: boolean
          autor_id: string
          contenido: string
          creado_en: string
          creado_por: string | null
          cuenta_id: string
          fecha: string
          id: string
          organizacion_id: string
          persona_id: string | null
          pregunta_id: string
        }
        ComputedFields: never
        Insert: {
          actualizado_en?: string
          archivado?: boolean
          autor_id: string
          contenido: string
          creado_en?: string
          creado_por?: string | null
          cuenta_id: string
          fecha?: string
          id?: string
          organizacion_id: string
          persona_id?: string | null
          pregunta_id: string
        }
        Update: {
          actualizado_en?: string
          archivado?: boolean
          autor_id?: string
          contenido?: string
          creado_en?: string
          creado_por?: string | null
          cuenta_id?: string
          fecha?: string
          id?: string
          organizacion_id?: string
          persona_id?: string | null
          pregunta_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "respuestas_autor_id_fkey"
            columns: ["autor_id"]
            isOneToOne: false
            referencedRelation: "perfiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "respuestas_autor_id_fkey"
            columns: ["autor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "respuestas_cuenta_id_fkey"
            columns: ["cuenta_id"]
            isOneToOne: false
            referencedRelation: "cuentas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "respuestas_organizacion_id_fkey"
            columns: ["organizacion_id"]
            isOneToOne: false
            referencedRelation: "organizaciones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "respuestas_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "respuestas_pregunta_id_fkey"
            columns: ["pregunta_id"]
            isOneToOne: false
            referencedRelation: "preguntas"
            referencedColumns: ["id"]
          },
        ]
      }
      superadministradores: {
        Row: {
          creado_en: string
          perfil_id: string
        }
        ComputedFields: never
        Insert: {
          creado_en?: string
          perfil_id: string
        }
        Update: {
          creado_en?: string
          perfil_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "superadministradores_perfil_id_fkey"
            columns: ["perfil_id"]
            isOneToOne: true
            referencedRelation: "perfiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "superadministradores_perfil_id_fkey"
            columns: ["perfil_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      tenant_edicion_locks: {
        Row: {
          creado_en: string
          operacion: string
          organizacion_id: string
        }
        ComputedFields: never
        Insert: {
          creado_en?: string
          operacion: string
          organizacion_id: string
        }
        Update: {
          creado_en?: string
          operacion?: string
          organizacion_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tenant_edicion_locks_organizacion_id_fkey"
            columns: ["organizacion_id"]
            isOneToOne: true
            referencedRelation: "organizaciones"
            referencedColumns: ["id"]
          },
        ]
      }
      tenant_limpiezas: {
        Row: {
          creado_en: string
          organizacion_id: string
          perfiles: string[]
        }
        ComputedFields: never
        Insert: {
          creado_en?: string
          organizacion_id: string
          perfiles?: string[]
        }
        Update: {
          creado_en?: string
          organizacion_id?: string
          perfiles?: string[]
        }
        Relationships: [
          {
            foreignKeyName: "tenant_limpiezas_organizacion_id_fkey"
            columns: ["organizacion_id"]
            isOneToOne: true
            referencedRelation: "organizaciones"
            referencedColumns: ["id"]
          },
        ]
      }
      transacciones: {
        Row: {
          actualizado_en: string
          archivado: boolean
          creado_en: string
          creado_por: string | null
          cuenta_id: string
          descripcion: string | null
          estado: string
          fecha: string
          id: string
          linea_producto_id: string | null
          monto: number
          organizacion_id: string
          por_que_creemos: string | null
          que_mas_pudo_pasar: string | null
          razon_id: string | null
          tipo: string
        }
        ComputedFields: never
        Insert: {
          actualizado_en?: string
          archivado?: boolean
          creado_en?: string
          creado_por?: string | null
          cuenta_id: string
          descripcion?: string | null
          estado: string
          fecha: string
          id?: string
          linea_producto_id?: string | null
          monto: number
          organizacion_id: string
          por_que_creemos?: string | null
          que_mas_pudo_pasar?: string | null
          razon_id?: string | null
          tipo: string
        }
        Update: {
          actualizado_en?: string
          archivado?: boolean
          creado_en?: string
          creado_por?: string | null
          cuenta_id?: string
          descripcion?: string | null
          estado?: string
          fecha?: string
          id?: string
          linea_producto_id?: string | null
          monto?: number
          organizacion_id?: string
          por_que_creemos?: string | null
          que_mas_pudo_pasar?: string | null
          razon_id?: string | null
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "transacciones_cuenta_id_fkey"
            columns: ["cuenta_id"]
            isOneToOne: false
            referencedRelation: "cuentas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transacciones_linea_producto_id_fkey"
            columns: ["linea_producto_id"]
            isOneToOne: false
            referencedRelation: "lineas_producto"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transacciones_organizacion_id_fkey"
            columns: ["organizacion_id"]
            isOneToOne: false
            referencedRelation: "organizaciones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transacciones_razon_id_fkey"
            columns: ["razon_id"]
            isOneToOne: false
            referencedRelation: "razones"
            referencedColumns: ["id"]
          },
        ]
      }
      usos_nota: {
        Row: {
          accion: string | null
          actualizado_en: string
          archivado: boolean
          creado_en: string
          creado_por: string | null
          fecha: string
          id: string
          nota_id: string
          organizacion_id: string
          perfil_id: string
          persona_id: string | null
        }
        ComputedFields: never
        Insert: {
          accion?: string | null
          actualizado_en?: string
          archivado?: boolean
          creado_en?: string
          creado_por?: string | null
          fecha?: string
          id?: string
          nota_id: string
          organizacion_id: string
          perfil_id: string
          persona_id?: string | null
        }
        Update: {
          accion?: string | null
          actualizado_en?: string
          archivado?: boolean
          creado_en?: string
          creado_por?: string | null
          fecha?: string
          id?: string
          nota_id?: string
          organizacion_id?: string
          perfil_id?: string
          persona_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "usos_nota_nota_id_fkey"
            columns: ["nota_id"]
            isOneToOne: false
            referencedRelation: "notas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "usos_nota_organizacion_id_fkey"
            columns: ["organizacion_id"]
            isOneToOne: false
            referencedRelation: "organizaciones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "usos_nota_perfil_id_fkey"
            columns: ["perfil_id"]
            isOneToOne: false
            referencedRelation: "perfiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "usos_nota_perfil_id_fkey"
            columns: ["perfil_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "usos_nota_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
        ]
      }
      usuario_relaciones_visibles: {
        Row: {
          creado_en: string
          creado_por: string | null
          id: string
          organizacion_id: string
          perfil_id: string
          relacion_id: string
        }
        ComputedFields: never
        Insert: {
          creado_en?: string
          creado_por?: string | null
          id?: string
          organizacion_id: string
          perfil_id: string
          relacion_id: string
        }
        Update: {
          creado_en?: string
          creado_por?: string | null
          id?: string
          organizacion_id?: string
          perfil_id?: string
          relacion_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "usuario_relaciones_visibles_organizacion_id_fkey"
            columns: ["organizacion_id"]
            isOneToOne: false
            referencedRelation: "organizaciones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "usuario_relaciones_visibles_perfil_id_fkey"
            columns: ["perfil_id"]
            isOneToOne: false
            referencedRelation: "perfiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "usuario_relaciones_visibles_perfil_id_fkey"
            columns: ["perfil_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "usuario_relaciones_visibles_relacion_id_fkey"
            columns: ["relacion_id"]
            isOneToOne: false
            referencedRelation: "relaciones_cuenta"
            referencedColumns: ["id"]
          },
        ]
      }
      usuario_roles: {
        Row: {
          actualizado_en: string
          archivado: boolean
          creado_en: string
          creado_por: string | null
          id: string
          organizacion_id: string
          perfil_id: string
          rol: string
        }
        ComputedFields: never
        Insert: {
          actualizado_en?: string
          archivado?: boolean
          creado_en?: string
          creado_por?: string | null
          id?: string
          organizacion_id: string
          perfil_id: string
          rol: string
        }
        Update: {
          actualizado_en?: string
          archivado?: boolean
          creado_en?: string
          creado_por?: string | null
          id?: string
          organizacion_id?: string
          perfil_id?: string
          rol?: string
        }
        Relationships: [
          {
            foreignKeyName: "usuario_roles_organizacion_id_fkey"
            columns: ["organizacion_id"]
            isOneToOne: false
            referencedRelation: "organizaciones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "usuario_roles_perfil_id_fkey"
            columns: ["perfil_id"]
            isOneToOne: false
            referencedRelation: "perfiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "usuario_roles_perfil_id_fkey"
            columns: ["perfil_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      vistas_razones: {
        Row: {
          clave: string
          creado_en: string
          id: string
          organizacion_id: string
          perfil_id: string
        }
        ComputedFields: never
        Insert: {
          clave: string
          creado_en?: string
          id?: string
          organizacion_id: string
          perfil_id: string
        }
        Update: {
          clave?: string
          creado_en?: string
          id?: string
          organizacion_id?: string
          perfil_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "vistas_razones_organizacion_id_fkey"
            columns: ["organizacion_id"]
            isOneToOne: false
            referencedRelation: "organizaciones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vistas_razones_perfil_id_fkey"
            columns: ["perfil_id"]
            isOneToOne: false
            referencedRelation: "perfiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vistas_razones_perfil_id_fkey"
            columns: ["perfil_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      zonas: {
        Row: {
          actualizado_en: string
          archivado: boolean
          creado_en: string
          creado_por: string | null
          id: string
          nombre: string
          organizacion_id: string
        }
        ComputedFields: never
        Insert: {
          actualizado_en?: string
          archivado?: boolean
          creado_en?: string
          creado_por?: string | null
          id?: string
          nombre: string
          organizacion_id: string
        }
        Update: {
          actualizado_en?: string
          archivado?: boolean
          creado_en?: string
          creado_por?: string | null
          id?: string
          nombre?: string
          organizacion_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "zonas_organizacion_id_fkey"
            columns: ["organizacion_id"]
            isOneToOne: false
            referencedRelation: "organizaciones"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      perfiles: {
        Row: {
          activo: boolean | null
          actualizado_en: string | null
          archivado: boolean | null
          correo: string | null
          creado_en: string | null
          creado_por: string | null
          id: string | null
          nombre: string | null
          organizacion_id: string | null
          password_definida: boolean | null
          recibe_resumen_diario: boolean | null
        }
        ComputedFields: never
        Insert: {
          activo?: boolean | null
          actualizado_en?: string | null
          archivado?: boolean | null
          correo?: string | null
          creado_en?: string | null
          creado_por?: string | null
          id?: string | null
          nombre?: string | null
          organizacion_id?: string | null
          password_definida?: boolean | null
          recibe_resumen_diario?: boolean | null
        }
        Update: {
          activo?: boolean | null
          actualizado_en?: string | null
          archivado?: boolean | null
          correo?: string | null
          creado_en?: string | null
          creado_por?: string | null
          id?: string | null
          nombre?: string | null
          organizacion_id?: string | null
          password_definida?: boolean | null
          recibe_resumen_diario?: boolean | null
        }
        Relationships: [
          {
            foreignKeyName: "profiles_organizacion_id_fkey"
            columns: ["organizacion_id"]
            isOneToOne: false
            referencedRelation: "organizaciones"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      actualizar_salud_inicial: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      actualizar_tenant: {
        Args: {
          _estado: string
          _fecha_fin_prueba: string
          _id: string
          _nombre: string
          _sector: string
        }
        Returns: undefined
      }
      actualizar_vencidos: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      administrador_importacion: {
        Args: Record<PropertyKey, never>
        Returns: {
          correo: string
          id: string
        }[]
      }
      bloquear_edicion_tenant: {
        Args: { _operacion: string; _org: string }
        Returns: undefined
      }
      calcular_salud: {
        Args: { _dias: number; _id: string; _respaldo: string }
        Returns: Record<string, unknown>
      }
      configurar_ia: {
        Args: {
          _activa: boolean
          _cuota: number
          _org: string
          _visita: boolean
          _voz: boolean
        }
        Returns: undefined
      }
      confirmar_password: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      consultar_control_ia: { Args: { _org?: string }; Returns: Json }
      crear_nota: { Args: { _datos: Json }; Returns: string }
      crear_tenant:
        | {
            Args: {
              _fecha_fin_prueba: string
              _nombre: string
              _responsable_correo: string
              _responsable_nombre: string
              _sector: string
            }
            Returns: {
              invitacion_id: string
              organizacion_id: string
            }[]
          }
        | {
            Args: {
              _fecha_fin_prueba: string
              _nombre: string
              _responsable_correo: string
              _responsable_nombre: string
              _sector: string
              _subdominio: string
            }
            Returns: {
              invitacion_id: string
              organizacion_id: string
            }[]
          }
      cuenta_de_registro: {
        Args: { _registro: Json; _tabla: string }
        Returns: string
      }
      cumplir_compromiso: { Args: { _id: string }; Returns: undefined }
      cumplir_compromiso_con_evidencia: {
        Args: { _evidencia: string; _id: string }
        Returns: undefined
      }
      editar_nota: { Args: { _datos: Json }; Returns: string }
      eliminar_invitacion_pendiente: {
        Args: { _invitacion: string }
        Returns: undefined
      }
      eliminar_usuario: { Args: { _perfil: string }; Returns: undefined }
      es_superadmin: { Args: Record<PropertyKey, never>; Returns: boolean }
      es_titular: { Args: { _cuenta_id: string }; Returns: boolean }
      estado_ia: { Args: Record<PropertyKey, never>; Returns: Json }
      evaluar_ia: {
        Args: { _evaluacion: string; _id: string }
        Returns: undefined
      }
      finalizar_limpieza_tenant: { Args: { _org: string }; Returns: undefined }
      gestionar_usuario:
        | {
            Args: {
              _activo: boolean
              _perfil_id: string
              _reasignaciones?: Json
              _roles: string[]
            }
            Returns: undefined
          }
        | {
            Args: {
              _activo: boolean
              _perfil_id: string
              _reasignaciones: Json
              _relaciones: string[]
              _roles: string[]
            }
            Returns: undefined
          }
      guardar_catalogo_admin: {
        Args: {
          _aplica?: string
          _archivado: boolean
          _catalogo: string
          _id: string
          _industria?: string
          _nombre: string
          _orden?: number
        }
        Returns: string
      }
      guardar_preparacion_visita: {
        Args: { _contenido: string; _cuenta: string; _solicitud: string }
        Returns: string
      }
      guardar_tenant_responsable:
        | {
            Args: {
              _correo_anterior: string
              _estado: string
              _fin: string
              _invitacion: string
              _nombre: string
              _org: string
              _perfil: string
              _responsable_correo: string
              _responsable_nombre: string
              _sector: string
            }
            Returns: undefined
          }
        | {
            Args: {
              _correo_anterior: string
              _estado: string
              _fin: string
              _invitacion: string
              _nombre: string
              _org: string
              _perfil: string
              _responsable_correo: string
              _responsable_nombre: string
              _sector: string
              _subdominio: string
            }
            Returns: undefined
          }
      hoy_mx: { Args: Record<PropertyKey, never>; Returns: string }
      importar_cuenta: {
        Args: {
          _datos: Json
          _grupo: string
          _industria: string
          _titular_vacio: boolean
        }
        Returns: string
      }
      liberar_edicion_tenant: {
        Args: { _operacion: string; _org: string }
        Returns: undefined
      }
      limpiar_tenant: {
        Args: { _confirmacion: string; _org: string }
        Returns: Json
      }
      listar_catalogos_admin: {
        Args: Record<PropertyKey, never>
        Returns: {
          aplica_a: string
          archivado: boolean
          catalogo: string
          id: string
          industria_id: string
          nombre: string
          orden: number
        }[]
      }
      listar_tenants: {
        Args: Record<PropertyKey, never>
        Returns: {
          creado_en: string
          cuentas: number
          estado: string
          fecha_fin_prueba: string
          id: string
          invitacion_estado: string
          invitacion_id: string
          invitaciones_pendientes: number
          nombre: string
          responsable_correo: string
          responsable_nombre: string
          sector: string
          usuarios: number
        }[]
      }
      listar_tenants_accesos: {
        Args: Record<PropertyKey, never>
        Returns: {
          creado_en: string
          cuentas: number
          estado: string
          fecha_fin_prueba: string
          id: string
          invitacion_estado: string
          invitacion_id: string
          invitaciones_pendientes: number
          nombre: string
          responsable_correo: string
          responsable_nombre: string
          sector: string
          subdominio: string
          usuarios: number
        }[]
      }
      marcar_invitacion_tenant: {
        Args: { _estado: string; _invitacion_id: string }
        Returns: undefined
      }
      mi_organizacion: { Args: Record<PropertyKey, never>; Returns: string }
      notas_de_cuenta: { Args: { _id: string }; Returns: string[] }
      puede_editar_cuenta: { Args: { _cuenta_id: string }; Returns: boolean }
      puede_editar_nota: { Args: { _nota: string }; Returns: boolean }
      puede_escribir: {
        Args: { _inserta: boolean; _registro: Json; _tabla: string }
        Returns: boolean
      }
      puede_operar_cuenta: { Args: { _cuenta_id: string }; Returns: boolean }
      puede_ver_adjunto: {
        Args: { _id: string; _tipo: string }
        Returns: boolean
      }
      puede_ver_archivo: { Args: { _ruta: string }; Returns: boolean }
      puede_ver_cuenta: { Args: { _cuenta: string }; Returns: boolean }
      puede_ver_interaccion: {
        Args: { _interaccion: string }
        Returns: boolean
      }
      puede_ver_nota: { Args: { _nota: string }; Returns: boolean }
      puede_ver_persona: { Args: { _persona: string }; Returns: boolean }
      puede_ver_relacion: {
        Args: { _org: string; _relacion: string }
        Returns: boolean
      }
      recalcular_salud: { Args: { _cuenta: string }; Returns: undefined }
      recalcular_salud_todas: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      registrar_apertura: {
        Args: { _evento: string; _id: string; _tipo: string }
        Returns: undefined
      }
      registrar_interaccion: { Args: { _datos: Json }; Returns: string }
      reservar_ia: {
        Args: { _cuenta: string; _funcion: string; _id: string }
        Returns: string
      }
      responsable_tenant: {
        Args: { _org: string }
        Returns: {
          correo: string
          invitacion_id: string
          nombre: string
          perfil_id: string
        }[]
      }
      tiene_rol: { Args: { _rol: string }; Returns: boolean }
      trasladar_usuario_tenant: {
        Args: { _destino: string; _perfil: string }
        Returns: undefined
      }
      usar_nota: {
        Args: { _accion: string; _nota: string; _persona: string }
        Returns: undefined
      }
      validar_nota: { Args: { _nota: string }; Returns: undefined }
      visibilidad_restringida: { Args: { _org: string }; Returns: boolean }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
