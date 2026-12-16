import * as React from 'react'

import {
  Body,
  Button,
  Container,
  Head,
  Heading,
  Html,
  Preview,
  Text,
} from '@react-email/components'

interface RecoveryEmailProps {
  siteName: string
  confirmationUrl: string
}

export const RecoveryEmail = ({
  siteName,
  confirmationUrl,
}: RecoveryEmailProps) => (
  <Html lang="es-MX" dir="ltr">
    <Head>
      <style>{darkModeCss}</style>
    </Head>
    <Preview>Restablece tu contraseña de {siteName}</Preview>
    <Body style={main}>
      <Container style={container}>
        <Heading style={h1}>Restablece tu contraseña</Heading>
        <Text style={text}>
          Recibimos una solicitud para restablecer tu contraseña de {siteName}. Presiona
          el siguiente botón para elegir una nueva contraseña.
        </Text>
        <Button className="dm-btn" style={button} href={confirmationUrl}>
          Restablecer contraseña
        </Button>
        <Text style={footer}>
          Si no solicitaste restablecer tu contraseña, puedes ignorar este
          correo. Tu contraseña no cambiará.
        </Text>
      </Container>
    </Body>
  </Html>
)

export default RecoveryEmail

const main = { backgroundColor: '#ffffff', fontFamily: 'Arial, sans-serif' }
const container = { padding: '20px 25px' }
const h1 = {
  fontSize: '22px',
  fontWeight: 'bold' as const,
  color: '#6E6E6E',
  margin: '0 0 20px',
}
const text = {
  fontSize: '14px',
  color: '#6E6E6E',
  lineHeight: '1.5',
  margin: '0 0 25px',
}
const button = {
  backgroundColor: '#FF6B00',
  color: '#ffffff',
  fontSize: '14px',
  border: '1px solid #FF6B00',
  borderRadius: '8px',
  padding: '12px 20px',
  textDecoration: 'none',
}
const footer = { fontSize: '12px', color: '#6E6E6E', margin: '30px 0 0' }
// Rendered as a text child, which React may HTML-escape: keep this CSS free of >, &, and quotes.
const darkModeCss = `
  @media (prefers-color-scheme: dark) {
    .dm-btn { background-color: #FF6B00 !important; color: #ffffff !important; }
  }
  [data-ogsc] .dm-btn { background-color: #FF6B00 !important; color: #ffffff !important; }
  [data-ogsb] .dm-btn { background-color: #FF6B00 !important; color: #ffffff !important; }
`
