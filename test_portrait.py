import unittest, json, io
from unittest.mock import patch
import portrait as service

class Test(unittest.TestCase):
    @patch.object(service,'WORKSPACE','demo')
    @patch.object(service,'KEY','dummy')
    @patch.object(service.urllib.request,'urlopen')
    def test_contract(self,call):
        data={'output':{'choices':[{'message':{'content':[{'image':'https://example.org/test.png'}]}}]}}
        call.side_effect=[io.BytesIO(json.dumps(data).encode()),io.BytesIO(b'\x89PNGtest')]
        self.assertEqual(service.edit('face','garment'),('image/png',b'\x89PNGtest'))
        req=call.call_args_list[0].args[0]
        self.assertEqual(req.get_header('Authorization'),'Bearer dummy')
        self.assertEqual(json.loads(req.data)['input']['messages'][0]['content'][:2],[{'image':'face'},{'image':'garment'}])
        self.assertEqual(call.call_count,2)
    @patch.object(service,'WORKSPACE','demo/malformed')
    @patch.object(service,'KEY','dummy')
    def test_invalid(self):
        self.assertFalse(service.ready())

if __name__=='__main__':unittest.main()
