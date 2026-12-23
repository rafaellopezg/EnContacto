import * as React from 'react'
import { Body, Button, Container, Head, Heading, Html, Preview, Section, Text } from '@react-email/components'
import type { TemplateEntry } from './registry'

interface Props {
  total?: number
  empresa?: string
  registradoPor?: string
  fecha?: string
  nombres?: string[]
  restantes?: number
  origen?: 'manual' | 'importacion'
}

const CuentasAgregadasEmail = ({
  total = 1,
  empresa = 'Empresa no disponible',
  registradoPor = 'Usuario no disponible',
  fecha = 'Fecha no disponible',
  nombres = ['Cuenta nueva'],
  restantes = 0,
  origen = 'manual',
}: Props) => {
  const individual = total === 1
  const titulo = individual ? 'Se agregó una cuenta' : `Se agregaron ${total} cuentas`
  return (
    <Html lang="es-MX" dir="ltr">
      <Head />
      <Preview>{titulo} en En Contacto</Preview>
      <Body style={main}>
        <Container style={container}>
          <Text style={brand}>En Contacto</Text>
          <Heading style={heading}>{titulo}</Heading>
          <Text style={text}>
            {origen === 'importacion'
              ? 'La importación de cuentas terminó con nuevos registros.'
              : 'Se registró una nueva cuenta desde el alta individual.'}
          </Text>
          <Section style={summary}>
            <Text style={label}>Empresa</Text>
            <Text style={value}>{empresa}</Text>
            <Text style={label}>Registró</Text>
            <Text style={value}>{registradoPor}</Text>
            <Text style={label}>Fecha</Text>
            <Text style={value}>{fecha}</Text>
          </Section>
          <Text style={label}>{individual ? 'Cuenta agregada' : 'Cuentas agregadas'}</Text>
          {nombres.map((nombre, indice) => (
            <Text key={`${indice}-${nombre}`} style={account}>• {nombre}</Text>
          ))}
          {restantes > 0 && <Text style={more}>Y {restantes} cuenta{restantes === 1 ? '' : 's'} más.</Text>}
          <Button style={button} href="https://en-contacto.com/cuentas">Abrir En Contacto</Button>
          <Text style={footer}>Somos Personas que atienden Personas.</Text>
        </Container>
      </Body>
    </Html>
  )
}

export const template = {
  component: CuentasAgregadasEmail,
  subject: (data: Record<string, any>) => data['total'] === 1
    ? 'En Contacto · Nueva cuenta agregada'
    : `En Contacto · ${Number(data['total'] ?? 0)} cuentas agregadas`,
  displayName: 'Aviso de cuentas agregadas',
  to: 'encontacto@strata.mx',
  previewData: {
    total: 2,
    empresa: 'Grupo Albor',
    registradoPor: 'Mariana Solís',
    fecha: '23 de diciembre de 2026',
    nombres: ['Logística del Norte', 'Comercializadora del Centro'],
    restantes: 0,
    origen: 'importacion',
  },
} satisfies TemplateEntry

const main = { backgroundColor: '#ffffff', fontFamily: 'Arial, sans-serif' }
const container = { padding: '24px', maxWidth: '600px' }
const brand = { color: '#FF6B00', fontSize: '16px', fontWeight: 'bold' as const, margin: '0 0 24px' }
const heading = { color: '#6E6E6E', fontSize: '24px', lineHeight: '1.3', margin: '0 0 16px' }
const text = { color: '#6E6E6E', fontSize: '14px', lineHeight: '1.6', margin: '0 0 20px' }
const summary = { backgroundColor: '#F7F7F7', borderRadius: '8px', padding: '16px', margin: '0 0 20px' }
const label = { color: '#6E6E6E', fontSize: '12px', fontWeight: 'bold' as const, margin: '10px 0 2px' }
const value = { color: '#333333', fontSize: '14px', margin: '0' }
const account = { color: '#333333', fontSize: '14px', lineHeight: '1.5', margin: '6px 0' }
const more = { color: '#6E6E6E', fontSize: '13px', margin: '10px 0 20px' }
const button = { backgroundColor: '#FF6B00', borderRadius: '8px', color: '#ffffff', display: 'block', fontSize: '14px', margin: '24px 0', padding: '12px 20px', textAlign: 'center' as const, textDecoration: 'none', width: '180px' }
const footer = { color: '#6E6E6E', fontSize: '12px', margin: '28px 0 0' }
