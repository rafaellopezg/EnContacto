"""Integration checks against Contacto's real Data API. Uses private test identities outside source control."""
import os,json,secrets,unittest
from pathlib import Path
import requests

class ContactoSecurity(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  cls.base=os.environ['SUPABASE_URL'];cls.key=os.environ['SUPABASE_PUBLISHABLE_KEY'];cls.admin_key=os.environ['SUPABASE_SERVICE_ROLE_KEY']
  cls.users=json.loads(Path(os.environ.get('CONTACTO_TEST_IDENTITIES','/tmp/browser/contacto/identities.json')).read_text())
  cls.headers=[]
  for u in cls.users:
   r=requests.post(cls.base+'/auth/v1/token?grant_type=password',headers={'apikey':cls.key},json={'email':u['email'],'password':u['password']});r.raise_for_status()
   cls.headers.append({'apikey':cls.key,'Authorization':'Bearer '+r.json()['access_token'],'Content-Type':'application/json','Prefer':'return=representation'})
  cls.priv={'apikey':cls.admin_key,'Content-Type':'application/json','Prefer':'return=representation'}
  if not cls.admin_key.startswith('sb_'): cls.priv['Authorization']='Bearer '+cls.admin_key
  cls.a='10000000-0000-0000-0000-000000000001';cls.b='10000000-0000-0000-0000-000000000002'
 def test_01_public_signup_denied(self):
  r=requests.post(self.base+'/auth/v1/signup',headers={'apikey':self.key},json={'email':'sin-invitacion@example.com','password':secrets.token_urlsafe(24)})
  self.assertGreaterEqual(r.status_code,400)
 def test_03_all_tables_and_files_isolated(self):
  tables=['organizaciones','profiles','usuario_roles','invitaciones','industrias','giros','zonas','grupos','estados_mx','lineas_producto','razones','coberturas','cuentas','personas','relaciones_internas','notas','interacciones','interaccion_personas','compromisos','transacciones','nota_industrias','nota_cuentas','nota_personas','usos_nota','preguntas','respuestas','adjuntos']
  for t in tables:
   for index,org in [(0,self.b),(6,self.a)]:
    with self.subTest(table=t,user=index):
     r=requests.get(self.base+'/rest/v1/'+t,headers=self.headers[index],params={'organizacion_id':'eq.'+org,'select':'id'});self.assertEqual(r.status_code,200);self.assertEqual(r.json(),[])
  for index,org in [(0,self.a),(6,self.b)]:
   r=requests.post(self.base+'/storage/v1/object/adjuntos/'+org+'/security-proof.txt',headers={**self.headers[index],'Content-Type':'text/plain'},data=b'Archivo ficticio de validacion');self.assertIn(r.status_code,[200,400,409])
  for index,org in [(0,self.b),(6,self.a)]:
   r=requests.get(self.base+'/storage/v1/object/authenticated/adjuntos/'+org+'/security-proof.txt',headers=self.headers[index]);self.assertGreaterEqual(r.status_code,400)
 def test_04_executive_unassigned_account_denied(self):
  id='30000000-0000-0000-0000-000000000007'
  r=requests.post(self.base+'/rest/v1/rpc/puede_editar_cuenta',headers=self.headers[3],json={'_cuenta_id':id});self.assertEqual(r.json(),False)
  r=requests.patch(self.base+'/rest/v1/cuentas?id=eq.'+id,headers=self.headers[3],json={'potencial':'CAMBIO NO AUTORIZADO'});self.assertTrue(r.status_code>=400 or r.json()==[])
  read=requests.get(self.base+'/rest/v1/cuentas?id=eq.'+id+'&select=potencial',headers=self.headers[3]);self.assertNotEqual(read.json()[0]['potencial'],'CAMBIO NO AUTORIZADO')
 def test_05_deactivation_requires_every_account_reassignment(self):
  r=requests.post(self.base+'/rest/v1/rpc/gestionar_usuario',headers=self.headers[0],json={'_perfil_id':self.users[3]['id'],'_roles':['ejecutivo'],'_activo':False,'_reasignaciones':{}});self.assertGreaterEqual(r.status_code,400);self.assertIn('Reasigna',r.text)
  r=requests.get(self.base+'/rest/v1/profiles?id=eq.'+self.users[3]['id']+'&select=activo',headers=self.headers[0]);self.assertEqual(r.json()[0]['activo'],True)
 def test_06_no_role_can_delete(self):
  for index in range(6):
   r=requests.delete(self.base+'/rest/v1/cuentas?id=eq.30000000-0000-0000-0000-000000000001',headers=self.headers[index]);self.assertGreaterEqual(r.status_code,400)
 def test_profile_cannot_escalate(self):
  r=requests.patch(self.base+'/rest/v1/profiles?id=eq.'+self.users[3]['id'],headers=self.headers[3],json={'organizacion_id':self.b});self.assertGreaterEqual(r.status_code,400)
  r=requests.post(self.base+'/rest/v1/usuario_roles',headers=self.headers[3],json={'perfil_id':self.users[3]['id'],'organizacion_id':self.a,'rol':'administrador'});self.assertGreaterEqual(r.status_code,400)
 def test_executive_own_record_still_requires_assignment(self):
  id='30000000-0000-0000-0000-000000000001'
  r=requests.post(self.base+'/rest/v1/rpc/puede_editar_cuenta',headers=self.headers[3],json={'_cuenta_id':id});self.assertEqual(r.json(),True)
  r=requests.patch(self.base+'/rest/v1/cuentas?id=eq.'+id,headers=self.headers[3],json={'dias_sin_contacto':30});self.assertEqual(r.status_code,200);self.assertEqual(len(r.json()),1)

if __name__=='__main__':unittest.main(verbosity=2)
