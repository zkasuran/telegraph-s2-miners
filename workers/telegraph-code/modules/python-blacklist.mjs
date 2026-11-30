// SPDX-License-Identifier: Apache-2.0
// Diagnostic data: Bandit 1.8.6, Copyright 2016 Hewlett-Packard Development Company, L.P.
// 2026-11-06 zkasuran: extracted B303/B304/B305/B311 data; bounded caller-syntax use.
// Full upstream licence/notices retained in python-observations.mjs and out/LICENSE.
// No inference, installed-package validation, exploitability labels or taint analysis.
// 2026-11-08 g30: published B323 certificate-context API caution, independently checked.
// 2026-11-08 g31: published B302 marshal deserialization caution; no trust inference.
// 2026-11-10 g40: complete the published B301 wrapper API list; keep bounded scope.
// 2026-11-14 g58: add six literal XML API warning families; no runtime-risk inference.
import {XML_RULES} from './python-xml-rules.mjs';
// 2026-11-14 g59: published Django escaping and cleartext transport API cautions.
import {WEB_TRANSPORT_RULES} from './python-web-transport-rules.mjs';
export const PUBLISHED_RULES = {
  B301: {id:'CWE-502',severity:'MEDIUM',title:'Pickle and modules that wrap it can be unsafe when used to deserialize untrusted data, possible security issue.',
    calls:['pickle.loads','pickle.load','pickle.Unpickler','dill.loads','dill.load','dill.Unpickler',
      'shelve.open','shelve.DbfilenameShelf','jsonpickle.decode','jsonpickle.unpickler.decode',
      'jsonpickle.unpickler.Unpickler','pandas.read_pickle'],
    source:'https://github.com/PyCQA/bandit/blob/1.8.6/bandit/blacklists/calls.py',
    guidance:'https://docs.python.org/3/library/pickle.html'},
  B302: {id:'CWE-502',severity:'MEDIUM',title:'Deserialization with the marshal module is possibly dangerous.',
    calls:['marshal.load','marshal.loads'],
    source:'https://github.com/PyCQA/bandit/blob/1.8.6/bandit/blacklists/calls.py',
    guidance:'https://docs.python.org/3/library/marshal.html'},
  B323: {id:'CWE-295',severity:'MEDIUM',title:'By default, Python will create a secure, verified ssl context for use in such classes as HTTPSConnection. However, it still allows using an insecure context via the _create_unverified_context that  reverts to the previous behavior that does not validate certificates or perform hostname checks.',
    calls:['ssl._create_unverified_context'],
    source:'https://github.com/PyCQA/bandit/blob/1.8.6/bandit/blacklists/calls.py',
    guidance:'https://docs.python.org/3/library/ssl.html'},
  B303: {id:'CWE-327',severity:'MEDIUM',title:'Use of insecure MD2, MD4, MD5, or SHA1 hash function.',
    calls:['Crypto.Hash.MD2.new','Crypto.Hash.MD4.new','Crypto.Hash.MD5.new','Crypto.Hash.SHA.new',
      'Cryptodome.Hash.MD2.new','Cryptodome.Hash.MD4.new','Cryptodome.Hash.MD5.new','Cryptodome.Hash.SHA.new',
      'cryptography.hazmat.primitives.hashes.MD5','cryptography.hazmat.primitives.hashes.SHA1'],
    source:'https://github.com/PyCQA/bandit/blob/1.8.6/bandit/blacklists/calls.py',
    guidance:'https://www.pycryptodome.org/src/hash/md5'},
  B304: {id:'CWE-327',severity:'HIGH',title:'Use of insecure cipher {name}. Replace with a known secure cipher such as AES.',
    calls:['Crypto.Cipher.ARC2.new','Crypto.Cipher.ARC4.new','Crypto.Cipher.Blowfish.new','Crypto.Cipher.DES.new','Crypto.Cipher.XOR.new',
      'Cryptodome.Cipher.ARC2.new','Cryptodome.Cipher.ARC4.new','Cryptodome.Cipher.Blowfish.new','Cryptodome.Cipher.DES.new','Cryptodome.Cipher.XOR.new',
      'cryptography.hazmat.primitives.ciphers.algorithms.ARC4','cryptography.hazmat.primitives.ciphers.algorithms.Blowfish',
      'cryptography.hazmat.primitives.ciphers.algorithms.CAST5','cryptography.hazmat.primitives.ciphers.algorithms.IDEA',
      'cryptography.hazmat.primitives.ciphers.algorithms.SEED','cryptography.hazmat.primitives.ciphers.algorithms.TripleDES'],
    source:'https://github.com/PyCQA/bandit/blob/1.8.6/bandit/blacklists/calls.py',
    guidance:'https://cryptography.io/en/latest/hazmat/primitives/symmetric-encryption/'},
  B305: {id:'CWE-327',severity:'MEDIUM',title:'Use of insecure cipher mode {name}.',
    calls:['cryptography.hazmat.primitives.ciphers.modes.ECB'],
    source:'https://github.com/PyCQA/bandit/blob/1.8.6/bandit/blacklists/calls.py',
    guidance:'https://cryptography.io/en/latest/hazmat/primitives/symmetric-encryption/#cryptography.hazmat.primitives.ciphers.modes.ECB'},
  B311: {id:'CWE-330',severity:'LOW',title:'Standard pseudo-random generators are not suitable for security/cryptographic purposes.',
    calls:['random.Random','random.random','random.randrange','random.randint','random.choice','random.choices',
      'random.uniform','random.triangular','random.randbytes','random.sample','random.randrange','random.getrandbits'],
    source:'https://github.com/PyCQA/bandit/blob/1.8.6/bandit/blacklists/calls.py',
    guidance:'https://docs.python.org/3/library/random.html'}
};
Object.assign(PUBLISHED_RULES,XML_RULES);
Object.assign(PUBLISHED_RULES,WEB_TRANSPORT_RULES);
const CALL_RULES=new Map();
for(const [rule,data] of Object.entries(PUBLISHED_RULES))for(const call of data.calls)CALL_RULES.set(call,rule);
export function publishedRuleFor(name){return CALL_RULES.get(name)||null;}
